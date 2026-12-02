# StudyVerse — Calm Focus & Personal Study Progress

StudyVerse is a calm, universal study focus and personal progress platform built with **React 19**, **Vite 8**, the official **Meta Astryx Design System (`@astryxdesign/core` v0.7.17)**, **Express 4**, **`ws` WebSockets**, **Node built-in SQLite (`node:sqlite`)**, and **`@google/genai`**.

It is designed around one clear principle: **help learners stay focused on their studies and track their own study time calmly, without turning learning into a competition or comparing against anyone else.**

---

## Key Features

### Learner Workspace (`/`)
- **Personal Home Overview:** Daily focus goal bar, today's & this week's logged minutes, all-time total, personal consistency streak, recent sessions, focus plan checklist, and gentle AI Focus Coach Q&A (`gemini-4-hydrogen`).
- **Focus Timer (`Focus`):** 25/5 Pomodoro, 55/5 Deep Cycle, Deep 50m, Open 60m, and Custom timers with optional lightweight focus category + free-form topic label, monotonic `sessionStorage` timer recovery (`src/client/nativeTimerBridge.ts`), DND permission notice, and a quiet, non-competitive Study Room (zero timers compared, zero scores).
- **Focus & Study Toolkit (`Toolkit`):** 12 concise evidence-based study methods (Active Recall, Spaced Repetition, Feynman, Blurting, Cornell Notes, etc.) and lightweight personal spaced-repetition flashcards.
- **Personal Progress & Settings (`Progress & Profile`):** Track your own past 7 days and time spent per focus area, manage your study plan, customize Light/Dark theme & English/Bangla language, export your data (JSON), and control privacy.

### Web Admin Control Centre (`#/admin`)
- **First-Run Passcode Claim & RBAC:** Supports `super_admin`, `admin`, `moderator`, and read-only `analyst` roles.
- **Aggregate Monitoring & Notices:** Live WebSocket monitor, DAU/WAU/MAU trends, manual notices, reports queue, and immutable audit logs (private notes & flashcards stay inaccessible).

---

## Quick Start (Windows / Linux / macOS)

1. Install **Node.js `>= 22.13.0`** (required for built-in `node:sqlite` and Astryx).
2. Run `npm install`.
3. Copy `.env.example` to `.env` and configure `GEMINI_API_KEY` (optional for non-AI features) and optional `ADMIN_PASSCODE` / `SESSION_SECRET`.
4. Run `npm run dev` and open `http://localhost:3000/` (or `http://localhost:3000/#/admin`).
5. Typecheck & build: `npm run lint && npm run build && npm start`.


## Android APK (Cloud Build)
See `CLOUD_APK_BUILD_BN.md`. GitHub Actions builds a debug APK without requiring local Android Studio.
