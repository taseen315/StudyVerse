/**
 * StudyVerse Native Timer, DND & Notification Shield Bridge
 *
 * - On Capacitor Android: invokes the native `StudyFocusBlocker` Kotlin plugin to enable
 *   Android system Do Not Disturb (INTERRUPTION_FILTER_NONE) when a focus session starts,
 *   blocking all phone and third-party app notifications until paused or completed.
 * - On Web Browser: acquires Screen Wake Lock (when supported), manages optional Fullscreen
 *   Focus Lock to eliminate visual distractions, and tracks monotonic elapsed time across refreshes.
 */

export interface NativeTimerState {
  sessionId: string;
  status: 'active' | 'paused' | 'break';
  accumulatedActiveSeconds: number;
  lastResumeEpochMs: number | null;
  plannedDurationSeconds: number;
  dndState: 'active' | 'permission_denied' | 'browser_preview' | 'off';
}

interface CapacitorFocusPlugin {
  checkDndPermission?: () => Promise<{ granted: boolean }>;
  requestDndPermission?: () => Promise<{ granted: boolean }>;
  enableDndShield?: () => Promise<{ active: boolean; previousFilter?: number }>;
  disableDndShield?: () => Promise<{ active: boolean }>;
}

const TIMER_RECOVERY_KEY = 'studyverse_timer_recovery_v1';

let activeWakeLock: { release?: () => Promise<void> } | null = null;

function getCapacitorFocusPlugin(): CapacitorFocusPlugin | null {
  const w = window as unknown as {
    Capacitor?: {
      Plugins?: {
        StudyFocusBlocker?: CapacitorFocusPlugin;
      };
    };
  };
  return w.Capacitor?.Plugins?.StudyFocusBlocker ?? null;
}

export function isCapacitorAndroid(): boolean {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } };
  return Boolean(w.Capacitor?.isNativePlatform?.() && w.Capacitor?.getPlatform?.() === 'android');
}

export async function checkNotificationBlockPermission(): Promise<{ platform: 'android' | 'web'; granted: boolean }> {
  if (isCapacitorAndroid()) {
    const plugin = getCapacitorFocusPlugin();
    if (plugin?.checkDndPermission) {
      try {
        const res = await plugin.checkDndPermission();
        return { platform: 'android', granted: Boolean(res.granted) };
      } catch {
        return { platform: 'android', granted: false };
      }
    }
    return { platform: 'android', granted: false };
  }
  return { platform: 'web', granted: true };
}

export async function requestAndroidNotificationPolicyAccess(): Promise<boolean> {
  const plugin = getCapacitorFocusPlugin();
  if (isCapacitorAndroid() && plugin?.requestDndPermission) {
    try {
      const res = await plugin.requestDndPermission();
      return Boolean(res.granted);
    } catch {
      return false;
    }
  }
  return true;
}

export async function enableFocusNotificationShield(): Promise<{
  dndState: NativeTimerState['dndState'];
  wakeLockActive: boolean;
}> {
  let wakeLockActive = false;

  try {
    const nav = navigator as unknown as {
      wakeLock?: { request?: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    };
    if (nav.wakeLock?.request && !activeWakeLock) {
      activeWakeLock = await nav.wakeLock.request('screen');
      wakeLockActive = true;
    }
  } catch {
    wakeLockActive = false;
  }

  if (isCapacitorAndroid()) {
    const plugin = getCapacitorFocusPlugin();
    if (plugin?.enableDndShield) {
      try {
        const res = await plugin.enableDndShield();
        return {
          dndState: res.active ? 'active' : 'permission_denied',
          wakeLockActive,
        };
      } catch {
        return { dndState: 'permission_denied', wakeLockActive };
      }
    }
    return { dndState: 'permission_denied', wakeLockActive };
  }

  return { dndState: 'browser_preview', wakeLockActive };
}

export async function disableFocusNotificationShield(): Promise<void> {
  if (activeWakeLock?.release) {
    try {
      await activeWakeLock.release();
    } catch {
      // Ignore release errors
    }
    activeWakeLock = null;
  }

  if (document.fullscreenElement && document.exitFullscreen) {
    try {
      await document.exitFullscreen();
    } catch {
      // Ignore exit fullscreen error
    }
  }

  if (isCapacitorAndroid()) {
    const plugin = getCapacitorFocusPlugin();
    if (plugin?.disableDndShield) {
      try {
        await plugin.disableDndShield();
      } catch {
        // Ignore plugin cleanup errors
      }
    }
  }
}

export async function toggleFullscreenFocusLock(enter: boolean): Promise<boolean> {
  try {
    if (enter) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        return true;
      }
      return Boolean(document.fullscreenElement);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
      return false;
    }
  } catch {
    return false;
  }
}

export function computeElapsedSeconds(state: NativeTimerState): number {
  if (state.status !== 'active' || !state.lastResumeEpochMs) {
    return state.accumulatedActiveSeconds;
  }
  const delta = Math.max(0, Math.floor((Date.now() - state.lastResumeEpochMs) / 1000));
  return state.accumulatedActiveSeconds + delta;
}

export function saveNativeTimerSnapshot(state: NativeTimerState | null): void {
  try {
    if (!state) {
      window.sessionStorage.removeItem(TIMER_RECOVERY_KEY);
      return;
    }
    window.sessionStorage.setItem(TIMER_RECOVERY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadNativeTimerSnapshot(): NativeTimerState | null {
  try {
    const raw = window.sessionStorage.getItem(TIMER_RECOVERY_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as NativeTimerState;
  } catch {
    return null;
  }
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}
