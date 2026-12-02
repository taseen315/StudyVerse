import { useEffect, useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Switch } from '@astryxdesign/core/Switch';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { List, ListItem } from '@astryxdesign/core/List';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Divider } from '@astryxdesign/core/Divider';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import {
  Play,
  Pause,
  Coffee,
  Check,
  BellOff,
  Users,
  Sparkles,
  Maximize2,
  Minimize2,
  ShieldCheck,
} from 'lucide-react';
import { t } from '../../client/i18n.ts';
import { apiRequest } from '../../client/api.ts';
import {
  checkNotificationBlockPermission,
  computeElapsedSeconds,
  disableFocusNotificationShield,
  enableFocusNotificationShield,
  formatClock,
  isCapacitorAndroid,
  loadNativeTimerSnapshot,
  requestAndroidNotificationPolicyAccess,
  saveNativeTimerSnapshot,
  toggleFullscreenFocusLock,
  type NativeTimerState,
} from '../../client/nativeTimerBridge.ts';
import type {
  Language,
  LivePresenceAggregate,
  StudentProfile,
  StudyMode,
  StudySessionRecord,
  SubjectItem,
} from '../../shared/types.ts';

interface StudyViewProps {
  lang: Language;
  isMobile: boolean;
  profile: StudentProfile;
  subjects: SubjectItem[];
  activeSession: StudySessionRecord | null;
  todayMinutes: number;
  presence: LivePresenceAggregate;
  prefillTask: { title: string; minutes: number; subjectId: string | null } | null;
  onClearPrefill: () => void;
  onSessionChange: () => Promise<void>;
  onRefreshNudges: () => Promise<void>;
}

const MODE_DEFAULT_MINUTES: Record<StudyMode, number> = {
  pomodoro_25_5: 25,
  cycle_55_5: 55,
  deep_focus: 50,
  free_study: 60,
  custom: 40,
};

export function StudyView({
  lang,
  isMobile,
  profile,
  subjects,
  activeSession,
  todayMinutes,
  presence,
  prefillTask,
  onClearPrefill,
  onSessionChange,
  onRefreshNudges,
}: StudyViewProps) {
  const strings = t(lang);
  const showToast = useToast();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(subjects[0]?.id || 'sub_gen');
  const [topicNote, setTopicNote] = useState<string>('');
  const [studyMode, setStudyMode] = useState<StudyMode>('pomodoro_25_5');
  const [plannedMinutes, setPlannedMinutes] = useState<number>(25);
  const [focusModeEnabled, setFocusModeEnabled] = useState<boolean>(profile.focusDndPreferred);
  const [dndPermissionModalOpen, setDndPermissionModalOpen] = useState(false);
  const [dndGranted, setDndGranted] = useState<boolean>(!isCapacitorAndroid());
  const [isFullscreenLocked, setIsFullscreenLocked] = useState<boolean>(() => Boolean(document.fullscreenElement));
  const [busy, setBusy] = useState(false);
  const [pauseCount, setPauseCount] = useState(0);
  const [showGentleNudge, setShowGentleNudge] = useState(false);
  const [completedSummary, setCompletedSummary] = useState<StudySessionRecord | null>(null);

  const [timerState, setTimerState] = useState<NativeTimerState | null>(() => loadNativeTimerSnapshot());
  const [displaySeconds, setDisplaySeconds] = useState<number>(0);

  useEffect(() => {
    if (prefillTask && !activeSession) {
      setTopicNote(prefillTask.title);
      setPlannedMinutes(Math.min(180, Math.max(5, prefillTask.minutes)));
      setStudyMode('custom');
      if (prefillTask.subjectId) setSelectedSubjectId(prefillTask.subjectId);
      onClearPrefill();
    }
  }, [prefillTask, activeSession, onClearPrefill]);

  useEffect(() => {
    void checkNotificationBlockPermission().then((res) => {
      setDndGranted(res.granted);
    });
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreenLocked(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!activeSession) {
      setTimerState(null);
      saveNativeTimerSnapshot(null);
      setDisplaySeconds(0);
      return;
    }

    const existing = loadNativeTimerSnapshot();
    if (existing && existing.sessionId === activeSession.id) {
      setTimerState(existing);
      setDisplaySeconds(computeElapsedSeconds(existing));
      return;
    }

    const initial: NativeTimerState = {
      sessionId: activeSession.id,
      status: activeSession.status === 'paused' ? 'paused' : activeSession.status === 'break' ? 'break' : 'active',
      accumulatedActiveSeconds: activeSession.clientElapsedSeconds || 0,
      lastResumeEpochMs: activeSession.status === 'active' ? Date.now() : null,
      plannedDurationSeconds: activeSession.plannedDurationSeconds,
      dndState: activeSession.dndActive ? 'active' : activeSession.focusModeUsed ? 'browser_preview' : 'off',
    };
    setTimerState(initial);
    saveNativeTimerSnapshot(initial);
    setDisplaySeconds(computeElapsedSeconds(initial));
  }, [activeSession]);

  useEffect(() => {
    if (!timerState) return;
    setDisplaySeconds(computeElapsedSeconds(timerState));
    const interval = window.setInterval(() => {
      setDisplaySeconds(computeElapsedSeconds(timerState));
    }, 500);
    return () => window.clearInterval(interval);
  }, [timerState]);

  useEffect(() => {
    if (!activeSession) return;
    const hb = window.setInterval(() => {
      const elapsed = timerState ? computeElapsedSeconds(timerState) : 0;
      const status =
        activeSession.status === 'paused' ? 'paused' : activeSession.status === 'break' ? 'break' : 'studying';
      void apiRequest('/api/presence/heartbeat', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSession.id,
          status,
          subjectId: activeSession.subjectId,
          elapsedSeconds: elapsed,
        }),
      });
    }, 30_000);
    return () => window.clearInterval(hb);
  }, [activeSession, timerState]);

  function handleModeChange(nextMode: string) {
    const typed = nextMode as StudyMode;
    setStudyMode(typed);
    setPlannedMinutes(MODE_DEFAULT_MINUTES[typed]);
  }

  function handleFocusToggle(checked: boolean) {
    setFocusModeEnabled(checked);
    if (checked && isCapacitorAndroid() && !dndGranted) {
      setDndPermissionModalOpen(true);
    }
  }

  async function handleStartSession() {
    setBusy(true);
    setCompletedSummary(null);
    setPauseCount(0);
    setShowGentleNudge(false);
    try {
      const shieldResult = focusModeEnabled
        ? await enableFocusNotificationShield()
        : { dndState: 'off' as const, wakeLockActive: false };

      const res = await apiRequest<{ session: StudySessionRecord }>('/api/study/start', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: selectedSubjectId || null,
          topicNote: topicNote.trim() || null,
          studyMode,
          plannedDurationSeconds: plannedMinutes * 60,
          focusModeUsed: focusModeEnabled,
          dndActive: shieldResult.dndState === 'active',
        }),
      });

      const initial: NativeTimerState = {
        sessionId: res.session.id,
        status: 'active',
        accumulatedActiveSeconds: 0,
        lastResumeEpochMs: Date.now(),
        plannedDurationSeconds: res.session.plannedDurationSeconds,
        dndState: shieldResult.dndState,
      };
      setTimerState(initial);
      saveNativeTimerSnapshot(initial);
      setTopicNote('');
      await onSessionChange();
      showToast({
        type: 'info',
        body: focusModeEnabled
          ? lang === 'bn'
            ? 'ফোকাস শুরু ও নোটিফিকেশন ব্লক সক্রিয়।'
            : 'Focus started — notification shield active.'
          : lang === 'bn'
          ? 'ফোকাস সেশন শুরু হয়েছে।'
          : 'Focus session started.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Could not start focus session',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTransition(action: 'pause' | 'resume' | 'start_break' | 'end_break') {
    if (!activeSession || !timerState) return;
    setBusy(true);
    const currentElapsed = computeElapsedSeconds(timerState);
    try {
      let nextDndState: NativeTimerState['dndState'] = timerState.dndState;
      let dndActivePatch: boolean | undefined;

      if (action === 'pause' || action === 'start_break') {
        await disableFocusNotificationShield();
        nextDndState = 'off';
        dndActivePatch = false;
      } else if ((action === 'resume' || action === 'end_break') && activeSession.focusModeUsed) {
        const shieldRes = await enableFocusNotificationShield();
        nextDndState = shieldRes.dndState;
        dndActivePatch = shieldRes.dndState === 'active';
      }

      await apiRequest('/api/study/transition', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSession.id,
          action,
          clientElapsedSeconds: currentElapsed,
          dndActive: dndActivePatch,
          idempotencyKey: `${activeSession.id}_${action}_${Date.now()}`,
        }),
      });

      const nextNative: NativeTimerState = {
        ...timerState,
        status: action === 'pause' ? 'paused' : action === 'start_break' ? 'break' : 'active',
        accumulatedActiveSeconds: currentElapsed,
        lastResumeEpochMs: action === 'resume' || action === 'end_break' ? Date.now() : null,
        dndState: nextDndState,
      };
      setTimerState(nextNative);
      saveNativeTimerSnapshot(nextNative);

      if (action === 'pause') {
        const nextPauses = pauseCount + 1;
        setPauseCount(nextPauses);
        if (nextPauses >= 2) {
          setShowGentleNudge(true);
          void apiRequest('/api/ai/nudges/evaluate', {
            method: 'POST',
            body: JSON.stringify({
              eventType: 'repeated_pauses',
              pauseCount: nextPauses,
              elapsedMinutes: Math.round(currentElapsed / 60),
              subjectName: lang === 'bn' ? activeSession.subjectNameBn : activeSession.subjectNameEn,
              sessionId: activeSession.id,
            }),
          })
            .then(() => onRefreshNudges())
            .catch(() => {
              // Silent background rule check
            });
        }
      } else {
        setShowGentleNudge(false);
      }

      await onSessionChange();
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Session update failed',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteSession() {
    if (!activeSession || !timerState) return;
    setBusy(true);
    const finalElapsed = Math.max(60, computeElapsedSeconds(timerState));
    try {
      await disableFocusNotificationShield();
      const res = await apiRequest<{ session: StudySessionRecord }>('/api/study/complete', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: activeSession.id,
          clientElapsedSeconds: finalElapsed,
          idempotencyKey: `complete_${activeSession.id}`,
        }),
      });
      setTimerState(null);
      saveNativeTimerSnapshot(null);
      setCompletedSummary(res.session);
      await onSessionChange();
      showToast({
        type: 'info',
        body:
          lang === 'bn'
            ? `সেশন সংরক্ষিত (${Math.round(res.session.verifiedDurationSeconds / 60)} মিনিট)।`
            : `Session saved (${Math.round(res.session.verifiedDurationSeconds / 60)} min). Notifications restored.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Failed to finish session',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleFullscreenToggle() {
    const locked = await toggleFullscreenFocusLock(!isFullscreenLocked);
    setIsFullscreenLocked(locked);
  }

  const plannedSecs = activeSession ? activeSession.plannedDurationSeconds : plannedMinutes * 60;
  const remainingSecs = Math.max(0, plannedSecs - displaySeconds);
  const myLiveTotalToday = todayMinutes + (activeSession ? Math.round(displaySeconds / 60) : 0);

  const peerRows = [
    {
      userId: profile.id,
      displayName: `${profile.displayName} (${lang === 'bn' ? 'তুমি' : 'You'})`,
      isMe: true,
      presenceStatus: activeSession
        ? activeSession.status === 'paused'
          ? ('paused' as const)
          : activeSession.status === 'break'
          ? ('break' as const)
          : ('studying' as const)
        : ('offline' as const),
      todayMinutes: myLiveTotalToday,
      liveElapsedMinutes: activeSession ? Math.max(1, Math.round(displaySeconds / 60)) : null,
    },
    ...presence.activePeers
      .filter((p) => p.userId !== profile.id)
      .map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        isMe: false,
        presenceStatus: p.presenceStatus,
        todayMinutes: p.todayMinutes,
        liveElapsedMinutes: p.liveElapsedMinutes,
      })),
  ].sort((a, b) => (b.todayMinutes ?? -1) - (a.todayMinutes ?? -1));

  const maxMinutesScale = Math.max(
    profile.dailyGoalMinutes,
    ...peerRows.map((r) => r.todayMinutes ?? 0),
    60
  );

  const shieldActiveNow = Boolean(activeSession?.status === 'active' && activeSession.focusModeUsed);

  return (
    <VStack gap={isMobile ? 4 : 6}>
      <HStack justify="between" align="center" wrap="wrap" gap={2}>
        <VStack gap={1}>
          <Heading level={2}>{strings.study.title}</Heading>
          <Text type="supporting" size="sm">
            {lang === 'bn'
              ? 'ফোকাস শুরু করলে সব নোটিফিকেশন ও নয়েজ ব্লক থাকবে।'
              : 'Distractions and phone alerts stay silenced while Focus is active.'}
          </Text>
        </VStack>
        <Button
          variant="ghost"
          size="sm"
          icon={<Icon icon={ShieldCheck} size="sm" />}
          label={lang === 'bn' ? 'DND সেটিংস' : 'DND Setup'}
          onClick={() => setDndPermissionModalOpen(true)}
        />
      </HStack>

      {shieldActiveNow && (
        <Banner
          status="success"
          title={strings.study.shieldBannerTitle}
          description={
            activeSession?.dndActive
              ? strings.study.shieldBannerDescAndroid
              : strings.study.shieldBannerDescWeb
          }
          endContent={
            <Button
              variant="secondary"
              size="sm"
              icon={<Icon icon={isFullscreenLocked ? Minimize2 : Maximize2} size="sm" />}
              label={isFullscreenLocked ? strings.study.fullscreenExit : strings.study.fullscreenEnter}
              onClick={() => void handleFullscreenToggle()}
            />
          }
        />
      )}

      {completedSummary && (
        <Banner
          status="success"
          title={lang === 'bn' ? 'সেশন সংরক্ষিত হয়েছে!' : 'Session logged!'}
          description={
            lang === 'bn'
              ? `${completedSummary.topicNote || 'ফোকাস সেশন'} — ${Math.round(completedSummary.verifiedDurationSeconds / 60)} মিনিট যোগ হয়েছে।`
              : `${completedSummary.topicNote || 'Focus'} — ${Math.round(completedSummary.verifiedDurationSeconds / 60)} min added.`
          }
          isDismissable
          onDismiss={() => setCompletedSummary(null)}
        />
      )}

      {showGentleNudge && activeSession && (
        <Card padding={4} variant="muted">
          <VStack gap={3}>
            <HStack gap={2} align="center">
              <Icon icon={Sparkles} size="sm" />
              <Text type="label" weight="semibold">
                {strings.study.gentleNudge}
              </Text>
            </HStack>
            <HStack gap={2} wrap="wrap">
              <Button
                variant="secondary"
                size="sm"
                label={strings.study.nudgeBreak}
                onClick={() => void handleTransition('start_break')}
              />
              <Button
                variant="primary"
                size="sm"
                label={strings.study.nudgeRestart10}
                onClick={() => void handleTransition('resume')}
              />
              <Button
                variant="ghost"
                size="sm"
                label={lang === 'bn' ? 'বাদ দাও' : 'Dismiss'}
                onClick={() => setShowGentleNudge(false)}
              />
            </HStack>
          </VStack>
        </Card>
      )}

      <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
        {/* Focus Timer + Automatic Notification Shield */}
        <Card padding={isMobile ? 4 : 6} elevation="low">
          {!activeSession ? (
            <VStack gap={4}>
              <Card padding={3} variant="muted">
                <HStack justify="between" align="center" gap={3}>
                  <VStack gap={0.5}>
                    <HStack gap={2} align="center">
                      <Icon icon={BellOff} size="sm" />
                      <Text type="label" weight="semibold" size="sm">
                        {strings.study.focusMode}
                      </Text>
                    </HStack>
                    <Text type="supporting" size="xsm">
                      {lang === 'bn'
                        ? 'চালু থাকলে ফোনের অন্য সব অ্যাপের নোটিফিকেশন স্বয়ংক্রিয়ভাবে বন্ধ থাকবে।'
                        : 'Silences all phone & app alerts automatically during focus.'}
                    </Text>
                  </VStack>
                  <Switch
                    label={strings.study.focusMode}
                    isLabelHidden
                    value={focusModeEnabled}
                    onChange={handleFocusToggle}
                  />
                </HStack>
              </Card>

              <VStack gap={2}>
                <Text type="label" size="sm">{strings.study.mode}</Text>
                <SegmentedControl
                  label={strings.study.mode}
                  value={studyMode}
                  onChange={handleModeChange}
                  size="sm"
                  layout="fill"
                >
                  <SegmentedControlItem value="pomodoro_25_5" label="25m" />
                  <SegmentedControlItem value="cycle_55_5" label="55m" />
                  <SegmentedControlItem value="deep_focus" label="50m" />
                  <SegmentedControlItem value="free_study" label="60m" />
                  <SegmentedControlItem value="custom" label={lang === 'bn' ? 'অন্য' : 'Custom'} />
                </SegmentedControl>
              </VStack>

              <NumberInput
                label={strings.study.duration}
                value={plannedMinutes}
                onChange={(v) => setPlannedMinutes(Math.min(180, Math.max(5, v ?? 25)))}
                min={5}
                max={180}
                step={5}
              />

              <VStack gap={3}>
                <TextInput
                  label={strings.study.topicLabel}
                  value={topicNote}
                  onChange={setTopicNote}
                  placeholder={strings.study.topicPlaceholder}
                />

                <Selector
                  label={strings.study.selectSubject}
                  value={selectedSubjectId}
                  onChange={(val) => setSelectedSubjectId(val || 'sub_gen')}
                  options={subjects.map((s) => ({
                    value: s.id,
                    label: lang === 'bn' ? s.nameBn : s.nameEn,
                  }))}
                />
              </VStack>

              <Divider />

              <Button
                variant="primary"
                size="lg"
                width="100%"
                isLoading={busy}
                icon={<Icon icon={Play} size="md" />}
                label={strings.study.startSession}
                onClick={() => void handleStartSession()}
              />
            </VStack>
          ) : (
            <VStack gap={4}>
              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <VStack gap={0.5}>
                  <Text type="supporting" size="sm">
                    {activeSession.topicNote || (lang === 'bn' ? activeSession.subjectNameBn : activeSession.subjectNameEn) || 'Focused Study'}
                  </Text>
                  <Text type="label" size="xsm">
                    {strings.study.cycleLabel} #{activeSession.cycleCount}
                  </Text>
                </VStack>
                <Badge
                  variant={
                    activeSession.status === 'active'
                      ? 'success'
                      : activeSession.status === 'break'
                      ? 'info'
                      : 'warning'
                  }
                  label={
                    activeSession.status === 'active'
                      ? lang === 'bn'
                        ? 'ফোকাস চলছে'
                        : 'Focusing'
                      : activeSession.status === 'break'
                      ? lang === 'bn'
                        ? 'বিশ্রাম'
                        : 'Break'
                      : lang === 'bn'
                      ? 'বিরতি'
                      : 'Paused'
                  }
                />
              </HStack>

              <Card padding={isMobile ? 4 : 6} variant="muted">
                <VStack gap={2} align="center">
                  <Text type="supporting" size="xsm">
                    {strings.study.elapsed}
                  </Text>
                  <Heading level={1} type="display-1">
                    <Text type="code" size={isMobile ? '3xl' : '4xl'} weight="bold" hasTabularNumbers>
                      {formatClock(displaySeconds)}
                    </Text>
                  </Heading>
                  <Text type="supporting" size="xsm" hasTabularNumbers>
                    {lang === 'bn' ? 'বাকি: ' : 'Left: '}
                    {formatClock(remainingSecs)} · {strings.study.planned}: {Math.round(plannedSecs / 60)}{' '}
                    {strings.home.minutesUnit}
                  </Text>
                </VStack>
              </Card>

              <ProgressBar
                label={strings.study.elapsed}
                isLabelHidden
                value={displaySeconds}
                max={Math.max(1, plannedSecs)}
                variant={activeSession.status === 'break' ? 'neutral' : 'accent'}
              />

              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <HStack gap={2} align="center">
                  <Icon icon={BellOff} size="sm" />
                  <Text type="supporting" size="xsm">
                    {activeSession.focusModeUsed
                      ? activeSession.status === 'active'
                        ? activeSession.dndActive
                          ? lang === 'bn'
                            ? 'সব নোটিফিকেশন ব্লকড (DND)'
                            : 'Phone Notifications Blocked (DND)'
                          : lang === 'bn'
                          ? 'ডিস্ট্র্যাকশন শিল্ড সক্রিয়'
                          : 'Distraction Shield Active'
                        : lang === 'bn'
                        ? 'বিরতির কারণে শিল্ড বন্ধ'
                        : 'Shield Paused'
                      : lang === 'bn'
                      ? 'ব্লকার বন্ধ'
                      : 'Blocker Off'}
                  </Text>
                </HStack>
                {activeSession.status === 'active' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Icon icon={isFullscreenLocked ? Minimize2 : Maximize2} size="sm" />}
                    label={isFullscreenLocked ? strings.study.fullscreenExit : strings.study.fullscreenEnter}
                    onClick={() => void handleFullscreenToggle()}
                  />
                )}
              </HStack>

              <HStack gap={2} wrap="wrap">
                {activeSession.status === 'active' && (
                  <>
                    <Button
                      variant="secondary"
                      isLoading={busy}
                      icon={<Icon icon={Pause} size="sm" />}
                      label={strings.study.pause}
                      onClick={() => void handleTransition('pause')}
                    />
                    <Button
                      variant="secondary"
                      isLoading={busy}
                      icon={<Icon icon={Coffee} size="sm" />}
                      label={strings.study.takeBreak}
                      onClick={() => void handleTransition('start_break')}
                    />
                  </>
                )}
                {activeSession.status === 'paused' && (
                  <Button
                    variant="primary"
                    isLoading={busy}
                    icon={<Icon icon={Play} size="sm" />}
                    label={strings.study.resume}
                    onClick={() => void handleTransition('resume')}
                  />
                )}
                {activeSession.status === 'break' && (
                  <Button
                    variant="primary"
                    isLoading={busy}
                    icon={<Icon icon={Play} size="sm" />}
                    label={strings.study.endBreak}
                    onClick={() => void handleTransition('end_break')}
                  />
                )}
                <Button
                  variant="primary"
                  isLoading={busy}
                  icon={<Icon icon={Check} size="sm" />}
                  label={strings.study.complete}
                  onClick={() => void handleCompleteSession()}
                />
              </HStack>
            </VStack>
          )}
        </Card>

        {/* Simple Focus Time Comparison */}
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <HStack gap={2} align="center">
                <Icon icon={Users} size="md" />
                <Heading level={4}>{strings.study.livePeers}</Heading>
              </HStack>
              <Badge variant="info" label={`${presence.totalStudying} ${lang === 'bn' ? 'জন' : 'live'}`} />
            </HStack>
            <Text type="supporting" size="sm">
              {lang === 'bn'
                ? 'কে কতক্ষণ মনোযোগ দিয়ে পড়ছে আর তুমি কতক্ষণ পড়েছ।'
                : 'Compare how long you and others have focused today.'}
            </Text>
            <Divider />
            <List edge="flush">
              {peerRows.slice(0, 8).map((row) => (
                <ListItem
                  key={row.userId}
                  itemKey={row.userId}
                  label={
                    <HStack justify="between" align="center" gap={2}>
                      <Text type="label" weight={row.isMe ? 'semibold' : undefined}>
                        {row.displayName}
                      </Text>
                      <Text type="label" hasTabularNumbers>
                        {row.todayMinutes !== null
                          ? `${row.todayMinutes} ${strings.home.minutesUnit}`
                          : lang === 'bn'
                          ? 'গোপন'
                          : 'Private'}
                      </Text>
                    </HStack>
                  }
                  description={
                    <VStack gap={1.5}>
                      {row.todayMinutes !== null && (
                        <ProgressBar
                          label={`${row.displayName} today`}
                          isLabelHidden
                          value={row.todayMinutes}
                          max={maxMinutesScale}
                          variant={row.isMe ? 'accent' : 'neutral'}
                        />
                      )}
                      <Text type="supporting" size="xsm" hasTabularNumbers>
                        {row.presenceStatus === 'studying'
                          ? row.liveElapsedMinutes
                            ? lang === 'bn'
                              ? `এখন পড়ছে · ${row.liveElapsedMinutes}মি`
                              : `Focusing now · ${row.liveElapsedMinutes}m`
                            : lang === 'bn'
                            ? 'এখন পড়ছে'
                            : 'Focusing now'
                          : row.presenceStatus === 'break'
                          ? lang === 'bn'
                            ? 'বিশ্রামে'
                            : 'Break'
                          : row.presenceStatus === 'paused'
                          ? lang === 'bn'
                            ? 'বিরতিতে'
                            : 'Paused'
                          : lang === 'bn'
                          ? 'আজকের সেশন'
                          : 'Today'}
                      </Text>
                    </VStack>
                  }
                  startContent={<Avatar name={row.displayName} size="sm" />}
                />
              ))}
            </List>
          </VStack>
        </Card>
      </Grid>

      {/* Phone & App Notification Blocker Dialog */}
      <Dialog
        isOpen={dndPermissionModalOpen}
        onOpenChange={setDndPermissionModalOpen}
        purpose="info"
        padding={isMobile ? 4 : 5}
      >
        <VStack gap={4}>
          <DialogHeader title={strings.study.dndPermTitle} onOpenChange={setDndPermissionModalOpen} />
          <Text type="body" size="sm">{strings.study.dndPermDesc}</Text>
          <Banner
            status={isCapacitorAndroid() ? (dndGranted ? 'success' : 'warning') : 'info'}
            title={
              isCapacitorAndroid()
                ? dndGranted
                  ? lang === 'bn'
                    ? 'Android সিস্টেম DND চালু আছে'
                    : 'Android System DND Granted'
                  : lang === 'bn'
                  ? 'Android DND অনুমতি প্রয়োজন'
                  : 'Grant DND Access on Android'
                : lang === 'bn'
                ? 'ওয়েব ও Android অ্যাপ পার্থক্য'
                : 'Web Browser vs Android System Blocking'
            }
            description={
              isCapacitorAndroid()
                ? dndGranted
                  ? lang === 'bn'
                    ? 'ফোকাস শুরু হলেই স্বয়ংক্রিয়ভাবে সব নোটিফিকেশন বন্ধ হবে।'
                    : 'All phone and app notifications silence automatically during focus.'
                  : lang === 'bn'
                  ? 'অন্যান্য অ্যাপের নোটিফিকেশন ব্লক করতে DND সেটিংস অনুমতি দিন।'
                  : 'Tap below to allow Android Do Not Disturb access.'
                : lang === 'bn'
                ? 'ওয়েব ব্রাউজারে অ্যাপের ভেতরের অ্যালার্ট ও স্ক্রিন ডিস্ট্র্যাকশন বন্ধ থাকে; অন্য মোবাইল অ্যাপ ব্লক করতে Android অ্যাপে StudyFocusBlockerPlugin কাজ করে।'
                : 'On Web, in-app alerts are silenced with Wake Lock & Fullscreen Lock. Full phone-wide app blocking runs via StudyFocusBlockerPlugin on Android.'
            }
          />
          <HStack justify="end" gap={2} wrap="wrap">
            {isCapacitorAndroid() && !dndGranted && (
              <Button
                variant="primary"
                label={lang === 'bn' ? 'Android DND সেটিংস' : 'Grant Android DND'}
                onClick={() => {
                  void requestAndroidNotificationPolicyAccess().then((granted) => {
                    setDndGranted(granted);
                  });
                }}
              />
            )}
            <Button
              variant="secondary"
              label={lang === 'bn' ? 'ঠিক আছে' : 'Done'}
              onClick={() => setDndPermissionModalOpen(false)}
            />
          </HStack>
        </VStack>
      </Dialog>
    </VStack>
  );
}
