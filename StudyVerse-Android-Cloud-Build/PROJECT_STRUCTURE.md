# StudyVerse — Project Structure

```text
StudyVerse/
├── .env.example                       # Environment variable template (no secrets)
├── .gitignore                         # Ignores node_modules/, dist/, .env*, logs
├── AGENTS.md                          # Official Meta Astryx CLI agent rules
├── GEMINI.md                          # Imports @./AGENTS.md
├── DESIGN_SYSTEM_IMPLEMENTATION.md    # Meta Astryx theme, token, and component audit
├── README.md                          # Project overview and quick-start guide
├── PROJECT_STRUCTURE.md               # This file
├── DATABASE_DOCUMENTATION.md          # SQLite (node:sqlite) schema & privacy reference
├── API_DOCUMENTATION.md               # REST & WebSocket API specification
├── ANDROID_BUILD_GUIDE.md             # Capacitor / Kotlin integration status & build guide
├── ENVIRONMENT_SETUP.md               # Reproducible Windows & Linux setup instructions
├── KNOWN_ISSUES.md                    # Unfinished targets, runtime constraints & warnings
├── HANDOFF_REPORT.md                  # Handoff report & verified check log
├── bun.lock                           # Dependency lockfile
├── index.html                         # HTML entry point with Google Fonts & meta tags
├── metadata.json                      # Application manifest
├── package.json                       # Dependencies and dev/build/lint/start scripts
├── server.ts                          # Unified Express + WebSocket + Vite/dist server (port 3000)
├── tsconfig.json                      # TypeScript compiler configuration
├── vite.config.ts                     # Vite 8 + React + Tailwind v4 + asset copy plugin
├── public/
│   └── assets/
│       └── aistudio/
│           └── StudyVerse-Master-Plan-v2_346a241b.md   # Historical product reference
└── src/
    ├── App.tsx                        # Root SPA frame, auth gate, WebSocket & 4-tab workspace
    ├── index.css                      # Cascade layer ordering, Astryx CSS, Tailwind v4, theme import
    ├── main.tsx                       # React 19 entry point
    ├── client/
    │   ├── api.ts                     # Fetch helper & in-memory Bearer token store
    │   ├── i18n.ts                    # Universal English (default) & Bangla UI copy
    │   └── nativeTimerBridge.ts       # Monotonic timer clock & Capacitor Android bridge contract
    ├── components/
    │   ├── Charts.tsx                 # Token-bound SVG bar chart & ProgressBar category bars
    │   ├── admin/
    │   │   └── AdminPortal.tsx        # Admin Control Centre (#/admin)
    │   └── student/
    │       ├── HomeView.tsx           # Personal focus overview, 7-day chart & AI Focus Coach
    │       ├── LearnView.tsx          # 12 study techniques & spaced-repetition flashcards
    │       ├── ProfileView.tsx        # Personal time analytics, study plan, goals & privacy
    │       └── StudyView.tsx          # Distraction-free focus timer & quiet study room
    ├── server/
    │   ├── aiCoach.ts                 # Layer-1 deterministic rules + Layer-2 Gemini (gemini-4-hydrogen)
    │   ├── auth.ts                    # HMAC-SHA256 Bearer token signing and verification
    │   └── db.ts                      # node:sqlite DatabaseSync schema, scrypt hashing & seed data
    ├── shared/
    │   └── types.ts                   # Shared TypeScript interfaces
    └── theme/
        ├── studyverseTheme.ts         # Meta Astryx defineTheme source (Red Wine palette)
        ├── studyverse.css             # CLI-compiled Astryx CSS variables
        ├── studyverse.js              # CLI-compiled runtime theme object
        ├── studyverse.d.ts            # TypeScript declarations
        ├── studyverse.css.d.ts        # CSS module declaration
        └── studyverse.variants.d.ts   # Component variant declarations
```
