# StudyVerse — Environment Setup Guide (Windows & Linux)

This guide explains how to reproduce and run StudyVerse cleanly from `StudyVerse-Blackbox-Complete.zip` in another environment such as **Google Antigravity on Windows**.

---

## 1. System Prerequisites

| Requirement | Minimum / Recommended | Why It Is Needed |
| :--- | :--- | :--- |
| **Node.js** | **>= 22.13.0** (v22 LTS or v24+) | **Mandatory.** `src/server/db.ts` uses Node's built-in `node:sqlite` (`DatabaseSync`), and `@astryxdesign/core` v0.7.17 requires Node `>= 22.13.0`. Older Node versions (18 / 20) will fail at startup. |
| **Package Manager** | `npm` (bundled with Node 22) or `bun` | Lockfile included is `bun.lock`; `npm install` also resolves cleanly from `package.json`. |
| **Operating System** | Windows 10/11, Linux, or macOS | Development server runs cross-platform via `tsx server.ts`. |

Verify your Node version first:
```powershell
node -v
# Must print v22.13.0 or higher
```

---

## 2. Extract & Install Dependencies

1. Unzip `StudyVerse-Blackbox-Complete.zip` into a workspace folder (avoid paths with spaces if using Android/Gradle later).
2. Install packages from the project root:
   ```powershell
   npm install
   # OR if using Bun:
   # bun install
   ```

---

## 3. Environment Variables Configuration

Create `.env` from `.env.example`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Configure `.env` values as needed:
- `GEMINI_API_KEY` — Required only if using the AI Study Coach Q&A (`/api/ai/coach/ask`) or Gemini Nudge Generator (`/api/ai/nudges/evaluate`). Core StudyVerse features work without it.
- `ADMIN_PASSCODE` — Optional. Leave empty to claim an initial passcode directly on `#/admin` on first launch, or set a passcode to lock claiming.
- `SESSION_SECRET` — Optional HMAC secret so login tokens persist across server restarts.
- `APP_URL` — `http://localhost:3000`.
- `NODE_ENV` — `development` (or `production` when running `npm start`).

---

## 4. Running the Application

### Development Mode (Express + WebSockets + Vite Middleware on Port 3000)
```powershell
npm run dev
```
Wait for: `StudyVerse full-stack server running on http://0.0.0.0:3000`
- **Student Portal:** `http://localhost:3000/`
- **Admin Control Centre:** `http://localhost:3000/#/admin`

*(SQLite database `./data/studyverse.db` is created and seeded automatically on first boot.)*

### Production Build & Run
```powershell
npm run lint
npm run build
$env:NODE_ENV="production"; npm start   # PowerShell
# Or on Bash/Linux: NODE_ENV=production npm start
```

---

## 5. Meta Astryx Theme & Diagnostics Commands

The compiled theme artifacts (`src/theme/studyverse.css`, `studyverse.js`, `.d.ts`) are already included in the repository. If you edit `src/theme/studyverseTheme.ts`, rebuild them with:
```powershell
npx @astryxdesign/cli theme build src/theme/studyverseTheme.ts
```

Run Astryx diagnostics after building `dist/`:
```powershell
npx @astryxdesign/cli doctor --built .
```

---

## 6. Windows-Specific Notes

- **Clean script:** `package.json` defines `"clean": "rm -rf dist server.js"`, which works in Git Bash/WSL/Linux/macOS. In native Windows PowerShell, clean `dist/` via:
  ```powershell
  Remove-Item -Recurse -Force dist -ErrorAction SilentlyContinue
  ```
- **Port 3000:** `server.ts` binds explicitly to port `3000`. Ensure no other local Vite/Next/Node service is already occupying port `3000`.
