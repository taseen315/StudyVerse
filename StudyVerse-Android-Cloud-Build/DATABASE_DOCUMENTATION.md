# StudyVerse — Database Documentation

## 1. Current Engine (`node:sqlite`)
Persistence runs locally via **Node.js built-in SQLite (`node:sqlite` `DatabaseSync`)** at `./data/studyverse.db`, initialized idempotently in `src/server/db.ts` (`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`). There are no Supabase `.sql` migrations or RLS policies in this repository; ownership scoping (`WHERE user_id = ?`) and privacy rules are enforced server-side in `server.ts`.

## 2. Schema Tables (20 Tables)
1. `users` — Account credentials (`scryptSync` + 16-byte random salt).
2. `profiles` — Display name, optional `focus_label`, `preferred_language` (`en`/`bn`), `profile_visibility`, `daily_goal_minutes`, sharing & AI toggles.
3. `subjects` — 6 lightweight focus areas (`General Study`, `Math & Logic`, `Science`, `Reading & Writing`, `Languages`, `Tech & Coding`).
4. `study_sessions` — Personal sessions (`subject_id`, free-form `topic_note`, `study_mode`, `status`, `verified_duration_seconds`, `focus_mode_used`, `cycle_count`).
5. `session_events` — Event trail with `idempotency_key` (`UNIQUE`).
6. `user_presence` — Ephemeral quiet-room status (`presence_status`, optional `subject_id`, 120s TTL — **does not expose elapsed time to peers**).
7. `study_methods` — 12 concise evidence-based study methods in EN/BN.
8. `flashcard_decks`, `flashcards`, `flashcard_reviews` — Lightweight spaced-repetition flashcards.
9. `study_tasks` — Personal study planner items.
10. `ai_nudge_events` — Calm AI Focus Coach nudges with 5/day frequency cap.
11. `notices`, `notice_deliveries` — Admin notices & delivery state.
12. `user_reports`, `session_integrity_checks`, `admin_credentials`, `admin_audit_logs`, `account_requests` — Safety reports, integrity review queue, claimed admin credential, immutable audit trail, and JSON export/deletion request log.

## 3. Initial Seed (`seedInitialData()`)
Seeds 6 broad focus categories, 12 study methods, demo learner `alex_focus` (`Alex Morgan`, `daily_goal_minutes = 120`, 7 days of personal study sessions totaling `375` min), starter flashcards, 2 sample tasks, 1 welcome notice, and 1 initial audit log entry.
