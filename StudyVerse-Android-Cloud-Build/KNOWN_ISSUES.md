# StudyVerse — Known Issues, Limitations & Unfinished Targets

This file records every known limitation, platform gap, tooling warning, and unfinished target from the master specification (`public/assets/aistudio/StudyVerse-Master-Plan-v2_346a241b.md`) so the receiving team in Google Antigravity has complete transparency.

---

## 1. Unfinished / Deferred Architecture Targets (From Master Plan & Handoff Checklist)

| Area | Current State in Package | Remaining Work for Production |
| :--- | :--- | :--- |
| **Capacitor & Kotlin Android App** | Only `src/client/nativeTimerBridge.ts` (JS bridge interface + browser `sessionStorage` timer recovery) exists. No `android/` directory, `capacitor.config.ts`, or `.kt` files exist yet. | Initialize `@capacitor/android`, configure `VITE_API_BASE_URL` for non-localhost mobile origin, and implement `StudyTimerForegroundService.kt` + `FocusDndPlugin.kt` (see `ANDROID_BUILD_GUIDE.md`). |
| **Supabase Database & RLS** | Persistence uses local **Node built-in SQLite (`node:sqlite`)** in `src/server/db.ts`. No `.sql` Supabase migration files or PostgreSQL RLS policies exist. | If deploying multi-instance or serverless, migrate the 24 SQLite tables to PostgreSQL/Supabase with RLS policies (see `DATABASE_DOCUMENTATION.md`). |
| **Separate Next.js Admin App** | The Admin Control Centre is implemented as `src/components/admin/AdminPortal.tsx` accessible at `#/admin` inside the unified Vite React 19 SPA on port 3000. | Optionally split into a standalone Next.js workspace if independent deployment/hosting is required. |
| **Automated Test Suite** | No unit, component, or E2E test framework (`vitest`, `jest`, `playwright`) is installed or configured in `package.json`. | Add `vitest` + Supertest/Playwright suites covering Study Engine state transitions, RBAC, and anti-cheat edge cases. |

---

## 2. Runtime & Environment Considerations

1. **Node.js `>= 22.13.0` Hard Requirement:**
   - `src/server/db.ts` relies on `import { DatabaseSync } from 'node:sqlite'`. Node 18 and Node 20 do not support `node:sqlite` and will crash at boot.
2. **Ephemeral Signing Secret When `SESSION_SECRET` Is Unset:**
   - In `src/server/auth.ts`, omitting `SESSION_SECRET` generates a random secret per process start, meaning logged-in tokens invalidate whenever the server restarts. Set `SESSION_SECRET` in `.env` for persistent dev/prod sessions.
3. **AI Study Coach Requires `GEMINI_API_KEY`:**
   - Without a valid `GEMINI_API_KEY` in `.env`, `/api/ai/nudges/evaluate` and `/api/ai/coach/ask` return HTTP `502` with `{ "error": "GEMINI_API_KEY is not configured in Settings > Secrets." }`. All non-AI features continue functioning normally.
4. **Windows `npm run clean` Compatibility:**
   - `package.json` uses `"clean": "rm -rf dist server.js"`, which works in Git Bash/Linux/macOS but fails in Windows CMD/PowerShell unless removed manually or replaced with `rimraf`.
5. **Lockfile Format (`bun.lock` only):**
   - Because the workspace container uses Bun alongside npm, `bun.lock` is included while `package-lock.json` is not present. Standard `npm install` on Windows works cleanly from `package.json`.
6. **Hardcoded Port `3000`:**
   - `server.ts` sets `const port = 3000;` directly inside `startServer()` (required by the AI Studio runtime environment). Update this if you need `Number(process.env.PORT) || 3000` later.

---

## 3. Tooling & Static Check Warnings

1. **`astryx doctor --built .` (`built-astryx-purity` warning — 2 findings, 0 failures):**
   - `src/components/Charts.tsx:32`: Uses a raw `<svg>` element for `StudyBarChart` because `@astryxdesign/charts` is currently canary-only in Meta Astryx v0.7.17 (bars use Astryx CSS tokens `var(--color-accent)` etc.).
   - `src/main.tsx:3`: Imports `./index.css` (required by Vite to load Tailwind v4 + Astryx cascade layers + `studyverse.css`).
2. **`astryx doctor` `core-props` Info Notice:**
   - `typescript@7.0.2` is installed in `devDependencies`; Astryx's optional `core-props` check requires TypeScript 5/6's `createProgram` API (`@typescript/typescript6`) and therefore reports `[info] Not checked`. Standard TypeScript typechecking (`npm run lint` -> `tsc --noEmit`) runs cleanly with 0 errors.
3. **Database Seeding Behavior:**
   - First boot creates `./data/studyverse.db` and seeds 6 SSC students (`stu_demo` and peers) with relative timestamps around first boot time (`new Date()`), ensuring realistic "Today" and 7-day analytics immediately on a fresh clone.
