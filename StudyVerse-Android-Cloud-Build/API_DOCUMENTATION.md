# StudyVerse — API & WebSocket Documentation

All REST API endpoints are served by `server.ts` on port `3000`. Unknown `/api/*` paths return HTTP `404` JSON.

- **Auth Header:** `Authorization: Bearer <token>` (HMAC-SHA256 signed in `src/server/auth.ts`, stored in memory in `src/client/api.ts`).

## Learner Auth & Profile
- `POST /api/auth/student/demo` — Signs in demo learner `alex_focus` (`Alex Morgan`).
- `POST /api/auth/student/register` — `{ username, displayName, password (6+), focusLabel?, preferredLanguage? }`
- `POST /api/auth/student/login` — `{ username, password }`
- `GET /api/profile` & `PATCH /api/profile` (Student)
- `GET /api/profile/export` & `POST /api/profile/delete-request` (Student)

## Focus Categories, Toolkit & Tasks
- `GET /api/curriculum` (Student) — Returns 6 lightweight focus areas (`{ subjects }`).
- `GET /api/methods` (Public) — Returns 12 focus & study methods (`{ methods }`).
- `GET /api/flashcards`, `POST /api/flashcards`, `POST /api/flashcards/review` (Student).
- `GET /api/tasks`, `POST /api/tasks`, `PATCH /api/tasks/:id` (Student).

## Focus Timer, Quiet Presence & Personal Analytics
- `GET /api/study/active` & `GET /api/study/history` (Student).
- `POST /api/study/start` — `{ subjectId?, topicNote?, studyMode, plannedDurationSeconds, focusModeUsed?, dndActive? }`.
- `POST /api/study/transition` — `{ sessionId, action ('pause'|'resume'|'start_break'|'end_break'|'interrupt'), clientElapsedSeconds, idempotencyKey? }`.
- `POST /api/study/complete` — Server-verified duration check with idempotency protection.
- `POST /api/presence/heartbeat` (Student) & `GET /api/presence/aggregate` (Public, non-competitive presence without elapsed scores).
- `GET /api/analytics/summary` (Student) — Returns `{ todayMinutes, weekMinutes, totalMinutes, todaySessions, streakDays, dueFlashcards, weeklySeries, subjectBreakdown }`.

## Notices, Reports & AI Focus Coach
- `GET /api/notices`, `POST /api/notices/:id/ack`, `POST /api/reports` (Student).
- `GET /api/ai/nudges`, `POST /api/ai/nudges/evaluate`, `POST /api/ai/nudges/:id/dismiss`, `POST /api/ai/nudges/:id/report`, `POST /api/ai/coach/ask` (Student).

## Admin Control Centre (`#/admin`)
- `GET /api/admin/auth/status`, `POST /api/admin/auth/claim`, `POST /api/admin/auth/login`.
- `GET /api/admin/dashboard`, `GET /api/admin/live-sessions`, `GET /api/admin/students`, `GET /api/admin/students/:id`.
- `GET /api/admin/notices`, `POST /api/admin/notices` (`super_admin` required for `targetScope: 'all'`).
- `POST /api/admin/integrity/:sessionId/flag`, `GET /api/admin/reports`, `POST /api/admin/reports/:id/resolve`, `GET /api/admin/audit-logs`.

## WebSocket (`/ws`)
- Events: `presence:update`, `admin:live_sessions`, `notice:new`, and `ping` -> `pong`.
