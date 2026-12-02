# StudyVerse — Android & Capacitor Build Guide

## 1. Current Status of Android / Capacitor Integration

**Important Handoff Fact:** This packaged workspace does **not** yet contain an initialized `android/` Gradle wrapper or `capacitor.config.ts`, **however** it includes the ready-to-wire Kotlin notification-blocking Capacitor plugin **`android-native/StudyFocusBlockerPlugin.kt`** and **`android-native/AndroidManifest.snippet.xml`** alongside the WebView runtime bridge in `src/client/nativeTimerBridge.ts`.

What **is** already implemented:
- **`src/client/nativeTimerBridge.ts`**: Defines the runtime boundary between the React/Astryx UI and Android Capacitor:
  - `enableFocusNotificationShield()`, `disableFocusNotificationShield()`, `checkNotificationBlockPermission()`, and `requestAndroidNotificationPolicyAccess()` invoking `Capacitor.Plugins.StudyFocusBlocker` on Android and Screen Wake Lock + Fullscreen Focus Lock on Web browsers.
  - Monotonic elapsed-time calculation (`computeElapsedSeconds()`) + `sessionStorage` recovery snapshot (`saveNativeTimerSnapshot()`, `loadNativeTimerSnapshot()`).
- **`android-native/StudyFocusBlockerPlugin.kt`**: Kotlin `@CapacitorPlugin(name = "StudyFocusBlocker")` implementation that checks/requests `NotificationManager.isNotificationPolicyAccessGranted`, switches Android system Do Not Disturb to `INTERRUPTION_FILTER_NONE` when Focus starts (silencing calls, messages, and third-party app notifications), and restores the user's previous filter when paused, on break, or finished.
- **`android-native/AndroidManifest.snippet.xml`**: Exact `<uses-permission>` entries (`ACCESS_NOTIFICATION_POLICY`, `FOREGROUND_SERVICE`, `WAKE_LOCK`, `POST_NOTIFICATIONS`).

---

## 2. How to Add Capacitor & Build the Android APK in Google Antigravity (Windows)

Follow these steps once the web app is running locally (`npm run build` verified):

### Step 1: Install Capacitor Packages
```bash
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
```

### Step 2: Initialize Capacitor & Build Web Assets
```bash
npx cap init "StudyVerse" "com.studyverse.app" --web-dir dist
npm run build
npx cap add android
```

### Step 3: Wire `StudyFocusBlockerPlugin.kt` & Add Background Foreground Service
1. Copy `android-native/StudyFocusBlockerPlugin.kt` into `android/app/src/main/java/com/studyverse/app/plugins/StudyFocusBlockerPlugin.kt` and register `registerPlugin(StudyFocusBlockerPlugin.class)` inside `MainActivity`.
2. Merge the `<uses-permission>` entries from `android-native/AndroidManifest.snippet.xml` into `android/app/src/main/AndroidManifest.xml`.
3. Optionally add a companion `StudyTimerForegroundService.kt` using `SystemClock.elapsedRealtime()` for strict background timing across OS process kills.

### Step 4: Configure Backend URL for Mobile WebView
- Native Capacitor apps load static assets from `capacitor://localhost` / `https://localhost`, whereas `src/client/api.ts` currently uses relative `/api/...` paths and `src/App.tsx` connects WebSockets to `window.location.host`.
- Update `api.ts` and the WebSocket URL in `App.tsx` to read an optional `VITE_API_BASE_URL` env var pointing to your deployed StudyVerse Express server (over HTTPS/WSS) before running:
  ```bash
  npm run build
  npx cap sync android
  npx cap open android
  ```

### Step 5: Open in Android Studio & Build APK / AAB
- Requires **Android Studio (Ladybug+)**, **JDK 17+**, and **Android SDK 34/35**.
- Sync Gradle inside Android Studio and run on an emulator or physical Android device (Android 10+ recommended for Notification Policy & Foreground Service testing).
