# STUDYVERSE — MASTER PRODUCT & ENGINEERING PLAN
## Final Planning Draft · Version 2.0

**Product name:** StudyVerse  
**Platform:** Android-first  
**Initial audience:** Bangladesh SSC students only  
**Primary language:** বাংলা  
**Secondary language:** English  
**Design direction:** Professional Academic · Red Wine  
**Bangla typeface:** Tiro Bangla  
**English typeface:** Times New Roman (subject to app-embedding licence); licensed fallback required  
**UI system:** Astryx design system, subject to version pinning and compatibility testing  
**Proposed client:** React 19 + Capacitor + Kotlin native plugins  
**Backend:** Supabase (PostgreSQL, Auth, Realtime, Edge Functions)  
**Admin panel:** Next.js web application  
**Product principle:** Study better, not merely longer.

> **Document status:** Master product plan for implementation planning. It is not a claim that the app is already built, legally approved, or guaranteed to pass Google Play review. Technical APIs, store policies, educational curriculum, and Bangladesh legal requirements must be rechecked at implementation and release.

---

# 0. EXECUTIVE DECISIONS

| Area | Decision |
|---|---|
| Product name | **StudyVerse** |
| Initial market | Bangladesh |
| Initial academic scope | SSC students only |
| UI language | Bangla first; English optional |
| Font | Tiro Bangla + Times New Roman if redistribution is licensed |
| Visual design | Professional Academic, Red Wine palette |
| Android implementation | React 19 + Capacitor + Kotlin native modules |
| UI system | Astryx, pinned to a tested release |
| Backend | Supabase |
| Realtime | Supabase Broadcast / Presence; database changes for low-volume workflows |
| Admin panel | Separate Next.js web app |
| Study timer | Native Android service owns timer truth; web layer displays it |
| Focus controls | User-authorized Android Do Not Disturb integration |
| Learning features | SSC learning methods, revision, flashcards, short puzzles and practice |
| AI | Event-based Study Coach and moderation assistant; no covert surveillance |
| Admin monitoring | Live, role-controlled, read-only monitoring by default |
| Admin notices | Manual, targeted, logged and rate-limited |
| Voice | Not required for the initial release; if added later, audio-only, explicit and carefully moderated |
| Age approach | No artificial 18+ gate for ordinary learning/productivity features; child-appropriate defaults from day one |
| Release | Private alpha → closed beta → public Android release |

## 0.1 Product definition

StudyVerse is an academic productivity platform for Bangladeshi SSC students. It combines:

1. Focused study sessions and a reliable timer.
2. Distraction reduction through user-controlled Focus Mode.
3. Live study presence and fair academic leaderboards.
4. SSC-focused learning methods and revision tools.
5. Small educational puzzles and practice activities.
6. Personal progress analytics and goals.
7. A safe student community.
8. An AI Study Coach that gives timely, helpful nudges.
9. An administrative control centre with live operational visibility.

StudyVerse must not equate a student's worth, intelligence, or academic ability with the number of hours recorded by the app. Ranking is a motivational feature, not an academic result or a judgement of a student.

## 0.2 Product pillars

- **FOCUS:** Build a distraction-reduced study environment.
- **LEARN:** Use effective study and revision methods.
- **CONNECT:** See a safe, opt-in study community.
- **COMPETE:** Participate in fair, healthy challenges.
- **ANALYZE:** Understand personal progress.
- **IMPROVE:** Turn feedback into sustainable habits.

---

# 1. TARGET USERS AND SCOPE

## 1.1 Initial audience

The first release is exclusively designed around Bangladesh SSC students:

- Class 9 students preparing for SSC.
- Class 10 students preparing for SSC.
- Students following the relevant Bangladesh SSC curriculum and examination year.

The product should not initially market itself as a university, HSC, job-exam or general-purpose productivity platform. Its architecture should allow later expansion, but the first release should be focused and coherent.

## 1.2 Academic profile fields

Required:
- Display name or chosen username.
- Class: 9 or 10.
- SSC examination year.
- Curriculum/version.
- Preferred language.

Optional:
- Education board.
- Institution name.
- District or division (only if useful and voluntarily supplied).
- Profile image.

Do not require a student's precise location, phone contacts, school roll number, or public real name to use the core study features.

## 1.3 Age-appropriate product approach

StudyVerse is expected to be used by many people under 18. The app must therefore be safe by design from its first release.

There must not be a rule that ordinary study, timer, analytics, learning puzzles, flashcards, or personal goals only become available at age 18.

Instead:
- Use age-appropriate privacy defaults.
- Collect the minimum information required.
- Keep profiles private or pseudonymous by default where practical.
- Make friend discovery and activity sharing opt-in.
- Do not allow unrestricted stranger-to-student direct messaging.
- Do not expose exact location or personal contact details.
- Use reporting, blocking and moderation tools.
- Provide clear explanations for permissions.
- Apply parental-consent or adult-action requirements only where applicable law or platform policy requires them.
- Do not encourage users to misstate their age.
- Do not use age as a pretext for withholding core educational functionality.

Before release, obtain a current legal review of Bangladesh privacy, child protection, consent, data retention and cross-border processing requirements. Google Play target-audience and Families requirements must also be assessed accurately.

---

# 2. PRODUCT FEATURE MAP

## 2.1 Priority definitions

- **P0 — Launch-critical:** Required for the first public-ready release.
- **P1 — Next release:** High-value features after core stability.
- **P2 — Later expansion:** Features that require more evidence, content, budget or moderation capacity.

| Module | Priority | Description |
|---|---|---|
| Authentication and profile | P0 | Secure student account |
| SSC academic setup | P0 | Class, exam year, subject selection |
| Study timer and sessions | P0 | Reliable session tracking |
| Focus Mode | P0 | User-controlled DND and focus workflow |
| Study goals and planner | P0 | Daily/weekly targets and task planning |
| Learning methods library | P0 | Evidence-informed study techniques |
| Flashcards and revision | P0 | Active recall and spaced repetition |
| Mini puzzles | P1 | Short educational brain activities |
| Live study presence | P0 | Who is studying now |
| Leaderboards | P0 | Fair, privacy-aware rankings |
| Personal analytics | P0 | Study history and progress |
| AI Study Coach | P1 | Contextual nudges and learning guidance |
| Admin Live Monitor | P0 | Operational overview and active sessions |
| Admin Notice Centre | P0 | Manual and automated notices |
| Friends and study circles | P1 | Controlled social study |
| SSC syllabus tracker | P1 | Curriculum progress |
| Mistake Notebook | P1 | Save and revisit mistakes |
| Exam countdown | P1 | Exam milestones |
| Voice study rooms | P2 | Only after safety and moderation review |
| Parent/guardian summary | P2 | Optional, consent-based summary |
| HSC/university expansion | Future | Separate product scope decision |

---

# 3. STUDY EXPERIENCE

## 3.1 Main study journey

1. Student opens StudyVerse.
2. Dashboard shows today's progress and a simple “Start Studying” action.
3. Student chooses a subject.
4. Student optionally chooses a chapter or topic.
5. Student selects a study method or timer cycle.
6. Student chooses a target duration or an open-ended session.
7. Student reviews Focus Mode settings.
8. Student starts the session.
9. Native timer begins and a persistent notification shows the active session.
10. StudyVerse updates live presence.
11. Student can pause, take a planned break, resume or finish.
12. On completion, the app shows a short session summary.
13. Verified time is added to analytics and eligible ranking calculations.
14. AI may offer one concise reflection or next-step suggestion.

## 3.2 Study timer modes

| Mode | Default behaviour |
|---|---|
| Free Study | Count study time without a fixed end |
| StudyVerse Cycle | 55 minutes study + 5 minutes break |
| Pomodoro | 25/5, 50/10, 55/5 and custom cycles |
| Deep Focus | Study timer plus user-authorized DND |
| Revision | Timer linked to a revision task |
| Practice | Timer linked to MCQ, written practice or a mock test |
| Custom | Student-defined duration |

**Default cycle:** 55 minutes study + 5 minutes break.

Rules:
- The student can change the cycle.
- Break time is not counted as study time.
- A break does not destroy the overall session.
- After the break, ask whether the student wants another round.
- Automatic next-round start is optional and off by default.
- After several rounds, suggest a longer rest. Initial recommendation: after 3 rounds, suggest 15–20 minutes; the student can choose another duration.
- Never shame a student for pausing or ending a session.
- Never reward skipping sleep or studying for extreme durations.

## 3.3 Timer reliability requirements

The timer must not depend on a React component remaining mounted.

Required implementation:
- A Kotlin native timer/session component is the source of truth while a session is active.
- Use monotonic elapsed-time measurement for duration calculations.
- Persist session state locally.
- Store server timestamps for audit and synchronization.
- Handle app backgrounding, WebView reload and process recreation.
- Recover after app restart where possible.
- Reconcile local events with the backend after network recovery.
- Prevent duplicate session completion.
- Show a clear persistent Android notification while an active foreground service is running.
- Respect current Android foreground-service type and launch restrictions.
- Do not assume a service can always be restarted automatically after reboot; test and follow the Android version's restrictions.

The exact foreground-service declaration must be selected only after checking the current Android rules and Google Play policy. Do not choose a service type merely to bypass platform restrictions.

## 3.4 Session states

- `created`
- `active`
- `paused`
- `break`
- `completed`
- `interrupted`
- `expired`
- `pending_sync`
- `flagged_for_review`

Every state transition should create a session event with a timestamp and source.

## 3.5 Session integrity

Signals that may be used:
- Session start, pause, resume and completion events.
- Native timer state.
- App process/session recovery events.
- Heartbeat expiry.
- Device/server time discrepancy.
- Overlapping sessions.
- Repeated duplicate submissions.
- Explicit user-reported interruption.

Do not secretly inspect other applications, read their notification contents, capture screens, or use Accessibility services to spy on the student's phone.

A missing heartbeat is a connectivity or presence signal, not proof that the student stopped studying. Preserve the session record and ask the user to reconcile it where needed.

---

# 4. FOCUS MODE AND DISTRACTION MANAGEMENT

## 4.1 Focus Mode

Features:
- One-tap start.
- Optional Android Do Not Disturb integration.
- Clear permission explanation.
- Start/end schedule.
- Planned break handling.
- Emergency exceptions where supported by Android settings.
- Manual exit at any time.
- Restore the previous user-selected state when the session ends, where the API and system behaviour permit.
- Show whether DND is actually active; do not falsely claim notifications are blocked if permission was denied.

## 4.2 Permission policy

- Ask for DND access only when the student enables the feature.
- Explain what it does and what it cannot do.
- Continue to offer the study timer if DND access is denied.
- Do not ask for notification-listener access to inspect other apps.
- Do not collect app-usage histories.
- Do not promise to block every notification on every Android device.

## 4.3 Focus interruption nudges

Possible triggers:
- Student manually pauses repeatedly.
- Session has no recent heartbeat.
- Student returns after a long app interruption.
- Student repeatedly changes planned session duration.
- DND permission becomes unavailable.
- Student marks that they are distracted.

The app can respond with gentle choices:
- “একটু বিরতি নেবে?”
- “আবার ১০ মিনিট মনোযোগ দিয়ে শুরু করবে?”
- “কী কারণে মনোযোগ ভাঙল? চাইলে একটি কারণ বেছে নাও।”

Do not label a student lazy, dishonest, addicted or undisciplined.

---

# 5. LEARNING METHODS AND SSC STUDY TOOLS

This is a major differentiator. StudyVerse should teach students **how to study**, not merely count their study time.

## 5.1 Learning Methods Library

Every method should have:
- Bangla explanation.
- Short English name.
- When to use it.
- Step-by-step instructions.
- A small example.
- A “Try it now” activity.
- A short reflection prompt.
- Source/research note for the educational claim.

Initial methods:

### A. Active Recall
Close the book and retrieve what was learned from memory. Use short prompts, oral explanation or written recall.

### B. Spaced Repetition
Revisit material at planned intervals rather than repeating it all in one sitting.

### C. Practice Testing
Use self-tests, MCQs and written questions to identify what is understood and what needs work.

### D. Interleaving
Mix related question types or subjects in a planned way instead of doing only one identical problem type for too long.

### E. Elaborative Interrogation
Ask “Why?”, “How?” and “What makes this true?” and connect the answer to prior knowledge.

### F. Feynman Technique
Explain a concept in simple language, identify gaps, then revise and explain again.

### G. Blurting
Write everything remembered about a topic without looking at the book, then compare with the source.

### H. Cornell Notes
Organize notes into cues, main notes and a summary.

### I. SQ3R
Survey, Question, Read, Recite and Review.

### J. Mind Mapping
Connect concepts visually and show relationships.

### K. Worked Examples
Study a solved example, explain each step, then solve a similar problem independently.

### L. Error-Based Revision
Record mistakes, identify the reason and schedule a retry.

The app must distinguish between a study method and a timer mode. A student can use Active Recall inside a 55/5 cycle, for example.

## 5.2 Spaced Repetition Engine

Core workflow:
1. Student creates or imports a flashcard.
2. Student reviews the prompt.
3. Student attempts recall before revealing the answer.
4. Student self-rates recall difficulty.
5. Scheduler sets the next review date.
6. Review history is stored.

Suggested rating options:
- Again
- Hard
- Good
- Easy

The scheduling algorithm must be versioned and testable. Begin with a simple, documented interval scheduler; consider a more advanced algorithm only after collecting sufficient usage evidence. Do not present a scheduling estimate as a guarantee of memory retention.

## 5.3 Flashcards

Features:
- Front/back card.
- Bangla and English text.
- Subject/chapter tags.
- User-created decks.
- Private by default.
- Optional shareable decks with moderation.
- Review queue.
- Due-today count.
- Offline review.
- Import/export in a documented format.

Only original, user-created, licensed or public-domain learning material may be distributed. Do not reproduce copyrighted textbook chapters or commercial question banks without permission.

## 5.4 Mistake Notebook

Each entry:
- Subject.
- Chapter/topic.
- Question or short description.
- Student's attempted answer (optional).
- Corrected explanation.
- Mistake type: concept, calculation, memory, reading, careless error.
- Confidence rating.
- Next review date.
- Resolved/unresolved status.

The goal is learning from errors, not publicly ranking students by mistakes.

## 5.5 Mini Puzzles and Brain Activities

Short, low-pressure activities lasting approximately 1–5 minutes:
- Pattern recognition.
- Number sequences.
- Basic arithmetic reasoning.
- Logic grids.
- Word and vocabulary puzzles.
- Scientific concept matching.
- Memory cards.
- Diagram-label matching.
- Formula matching.
- Quick classification.
- Short reading comprehension.

Requirements:
- SSC-appropriate difficulty.
- Bangla-first instructions.
- No gambling, paid chance mechanics or manipulative reward loops.
- No public humiliation for wrong answers.
- Optional hints.
- Explanation after the answer.
- Difficulty progression.
- Accessible text and colour contrast.
- Offline puzzle pack where practical.
- Original or properly licensed question content.

Puzzle scores should not dominate the study merit leaderboard. Keep learning practice and study-time ranking as separate systems.

## 5.6 SSC Subject and Syllabus Structure

The content model should support:
- Subject.
- Chapter.
- Topic.
- Learning objective.
- Question.
- Explanation.
- Difficulty.
- Curriculum version.
- Examination year.
- Education board where relevant.

Do not hard-code a syllabus permanently into the app. Store a versioned curriculum so changes to NCTB or examination requirements can be updated without rewriting the application.

Before publishing SSC content, verify it against the relevant official curriculum, textbook and examination materials for that cohort. Record the source and review date for every official-content mapping.

## 5.7 Study Planner

- Daily tasks.
- Weekly plan.
- Subject allocation.
- Chapter-level goals.
- Revision reminders.
- Exam countdown.
- Missed-task rescheduling.
- Calendar view.
- Completion history.

The planner should help students make realistic plans. It should not automatically fill every free hour or encourage sacrificing sleep.

---

# 6. LIVE STUDY COMMUNITY

## 6.1 Live presence

Student-facing states:
- Studying
- Paused
- On Break
- Completed
- Offline

Show only the information the student has chosen to share:
- Display name or pseudonym.
- Optional avatar.
- Current subject, if shared.
- Elapsed study time, if shared.
- Study status.

Avoid exposing exact location, phone number, school roll number, personal email or private schedule.

## 6.2 Live counters

- Total active StudyVerse study sessions.
- Active students in Bangladesh.
- Optional division-level totals where privacy thresholds are met.
- Friends currently studying.
- Active public study rooms, if enabled later.

For small geographic groups, suppress counts or combine them into a larger region so a single student cannot be identified.

## 6.3 Presence heartbeat

- Suggested heartbeat interval: 30–60 seconds.
- Realtime presence should be ephemeral.
- Expired presence should not erase a valid study session.
- Reconnection should restore the correct state.
- Use server-side expiry and reconciliation.
- Do not send a network request every second.

## 6.4 Social safety

Initial social scope:
- Friend requests with opt-in.
- Block and report.
- Limited study circles.
- No anonymous stranger chat.
- No public freeform messaging at launch.
- No public display of sensitive student data.

Voice rooms are deferred to a later release. If introduced:
- Explicit opt-in microphone access.
- Visible microphone state.
- Audio-only server permissions.
- No hidden listening.
- No default recording.
- Room host moderation.
- Report and block tools.
- Age-appropriate access rules.
- Legal and store-policy review before release.

---

# 7. MERIT, LEADERBOARD AND HEALTHY COMPETITION

## 7.1 Ranking categories

- National.
- Division (only when enough users exist).
- District (only when enough users exist).
- Institution (verified membership only).
- Friends.
- Weekly.
- Monthly.
- All-time.

Class and exam-year filters should be available so students compare within a meaningful academic cohort.

## 7.2 Initial merit formula

Proposed configurable score:

| Component | Weight |
|---|---:|
| Verified study duration | 35% |
| Goal consistency | 25% |
| Weekly study regularity | 20% |
| Learning/revision activities | 10% |
| Healthy challenge participation | 10% |
| **Total** | **100%** |

Rules:
- Set a reasonable daily eligible-time cap for ranking.
- Never reward missed sleep or extreme study duration.
- Do not let puzzle speed imply academic intelligence.
- Do not let paid features affect rank.
- Publish the score explanation.
- Use server-side calculations.
- Provide an appeal path for flagged sessions.
- Keep ranking separate from school examination results.
- Offer a private mode that removes the student from public leaderboards.

The exact daily cap and weights must be tested with students and adjusted from evidence.

## 7.3 Anti-cheat

- One active session per account by default.
- Reject overlapping sessions.
- Validate session state transitions.
- Use server timestamps and monotonic client duration evidence.
- Detect duplicate submissions.
- Detect implausible duration.
- Record integrity flags.
- Review suspicious patterns.
- Do not automatically punish from one signal.
- Provide a clear appeal and correction workflow.

---

# 8. AI STUDY COACH AND NOTICE ENGINE

## 8.1 Purpose

The AI component should help students recover focus, plan revision and understand their progress. It is not a covert surveillance system, a disciplinary authority or a substitute for a teacher.

## 8.2 AI architecture

Use a two-layer system:

**Layer 1 — Deterministic event/rules engine**
- Detects explicit study-session events.
- Evaluates configured thresholds.
- Identifies missed goals, long pauses, repeated interruption events or voice-room speaking-time patterns (only if a future voice feature is enabled).
- Creates a structured event for review.

**Layer 2 — AI message generator**
- Converts an approved event into a short, supportive Bangla or English notice.
- Suggests a practical next action.
- Uses only the minimum context needed.
- Does not infer personality, mental health, honesty or academic ability.

The rules engine, not a generative model, should decide whether a threshold was crossed. AI should not independently impose penalties.

## 8.3 Permitted signals

- Session started/paused/resumed/completed.
- Timer target and planned end time.
- App's own foreground/background lifecycle events.
- Focus Mode enabled/disabled state, if permission exists.
- Heartbeat expiry.
- Student-selected distraction reason.
- Goal completion.
- Revision due status.
- Voluntary voice-room metadata in a future audio-only feature (e.g. active-speaker duration), where transparently disclosed.

## 8.4 Prohibited monitoring

StudyVerse must not:
- Secretly listen to a student's microphone.
- Record voice in the background.
- Transcribe private conversations for discipline.
- Read notification contents from other apps.
- Inspect private messages.
- Secretly monitor other apps or websites.
- Use Accessibility APIs to spy on user activity.
- Capture screenshots without a clear user-initiated purpose and disclosure.
- Claim to know that a student is distracted when the signal is uncertain.

If the student leaves the app, the system may know that the StudyVerse app moved to the background, but it must not claim to know what the student did elsewhere.

## 8.5 Example AI notices

| Trigger | Supportive notice |
|---|---|
| Student pauses repeatedly | “মনোযোগ ধরে রাখা কঠিন হচ্ছে? ২ মিনিট বিরতি নিয়ে আবার শুরু করতে পারো।” |
| Session is interrupted | “তোমার সেশনটি থেমে গেছে। চাইলে আগের জায়গা থেকে চালিয়ে যাও।” |
| Planned end is near | “তোমার নির্ধারিত সময় প্রায় শেষ। শেষ ৫ মিনিটে আজকের পড়া ঝালিয়ে নাও।” |
| Revision is due | “আজ এই অধ্যায়টি একবার Active Recall দিয়ে ঝালিয়ে নেওয়ার সময়।” |
| Goal completed | “আজকের লক্ষ্য পূরণ হয়েছে। এবার বিশ্রামও গুরুত্বপূর্ণ।” |
| Long uninterrupted session | “একটু চোখ ও শরীরকে বিশ্রাম দিতে পারো।” |

AI notices should be:
- Short.
- Non-judgmental.
- Rate-limited.
- Dismissible.
- Configurable.
- Available in Bangla.
- Clearly labelled as AI-generated where appropriate.

## 8.6 “Too much talking” in a future voice room

This is not part of the initial SSC launch.

If voice rooms are introduced later, the app may use transparent speaking-time metadata to identify that a participant has spoken for a long share of a study period. It must not secretly record or analyse the content of the conversation.

Example:
- “স্টাডি রুমে আলোচনার সময় বেশি হয়ে যাচ্ছে। চাইলে আবার Silent Study Mode-এ ফিরতে পারো।”

Do not automatically punish or mute a student solely because they speak frequently. Room hosts may apply visible room rules.

## 8.7 AI notice controls

- Student can disable non-essential AI nudges.
- Critical account/security notices remain separate.
- Frequency cap per session and per day.
- No repeated nagging after dismissal.
- Store trigger reason and generated notice.
- Allow users to report an inappropriate AI message.
- Admin can inspect the event metadata and notice history under role permissions.
- AI messages cannot suspend accounts or alter scores.

---

# 9. ADMIN PANEL — STUDYVERSE CONTROL CENTRE

## 9.1 Purpose

The Admin Panel is a separate web application. It gives authorised staff a live operational view of StudyVerse, student activity, platform health, reports and notices.

**Important distinction:** The default Admin Live Monitor is read-only. Monitoring access does not automatically grant account-editing, private-data access or disciplinary powers.

## 9.2 Admin roles

| Role | Default permissions |
|---|---|
| Super Admin | Role configuration, security settings and emergency administration |
| Admin | User support, notices, platform operations |
| Moderator | Reports, community safety and moderation workflows |
| Analyst / Live Observer | Read-only aggregate metrics and permitted live session metadata |
| Content Editor | SSC learning content and puzzle review |
| Support Agent | Limited user support view; no private study details unless needed |

Use least-privilege role-based access control. Admins should not share accounts.

## 9.3 Admin dashboard overview

Top-level cards:
- Total registered accounts.
- Daily active users (DAU).
- Weekly active users (WAU).
- Monthly active users (MAU).
- Currently online users.
- Currently studying users.
- Currently paused users.
- Completed sessions today.
- Total verified study time today.
- New registrations today.
- Returning students.
- Students at risk of becoming inactive (based on transparent engagement definition).
- Open reports.
- Pending content reviews.
- Service health and error rate.

## 9.4 Live Active Study Monitor

A live table with filters and a detail drawer.

| Field | Meaning |
|---|---|
| Student display name | Pseudonym or chosen display name |
| User ID | Internal identifier |
| Class | SSC Class 9 / 10 |
| Exam year | SSC cohort |
| Status | Studying / Paused / Break / Offline |
| Subject | Only if user shares it |
| Session started at | Server-recorded start time |
| Elapsed study time | Verified/estimated elapsed time, clearly labelled |
| Planned duration | Duration chosen by student |
| Planned finish | Expected finish time |
| Last heartbeat | Last live presence update |
| Focus Mode | On / Off / Permission unavailable |
| Integrity state | Normal / Needs review; never an automatic accusation |

Admin actions in this view:
- Open permitted session metadata.
- View session event timeline.
- Send a notice (if role allows).
- Create a support case.
- Flag for integrity review (with reason).
- No silent timer editing.
- No secret microphone access.
- No arbitrary score editing.

The live table must make it clear whether a student is genuinely active, temporarily disconnected or simply has an unexpired session record.

## 9.5 User lifecycle and retention analytics

Admin needs to distinguish:
- New registration.
- First app open.
- Profile setup completed.
- First study session.
- Active today.
- Active in last 7 days.
- Active in last 30 days.
- Dormant.
- Churned/inactive by a defined threshold.

Suggested operational definitions (configurable):
- **New:** registered within the last 7 days.
- **Activated:** completed profile setup and at least one valid study session.
- **Returning:** had activity on more than one distinct day.
- **Dormant:** no meaningful app activity for 7 days.
- **Inactive:** no meaningful app activity for 30 days.

These are analytics labels, not moral judgements. Avoid exposing a public “weak student” or “lazy student” label.

Admin views:
- Registration cohort chart.
- First-session conversion.
- Day-1, Day-7 and Day-30 retention.
- One-time users.
- Returning users.
- Last activity timestamp.
- Feature adoption.
- Study-session frequency.
- Notice delivery and dismissal rates.

## 9.6 User detail page

Tabs:
1. Overview.
2. Study sessions.
3. Goals and progress.
4. Notice history.
5. Account and privacy status.
6. Reports/support cases.
7. Audit history (restricted).

The default view should show only operationally necessary data. Private flashcard contents, personal notes and mistake-notebook text should not be visible to ordinary admins.

## 9.7 Admin Notice Centre

Admins must be able to send a manual notice even when they cannot change the student's timer or ranking.

Notice targeting:
- One user.
- Selected users.
- Class 9 or Class 10 cohort.
- SSC exam-year cohort.
- A study group.
- All users (Super Admin only, with confirmation).
- Users matching a non-sensitive operational condition.

Notice types:
- General announcement.
- Study reminder.
- Maintenance notice.
- Learning resource announcement.
- Community guideline notice.
- Support message.
- Safety notice.

Required fields:
- Title.
- Message.
- Language.
- Target audience.
- Delivery channel.
- Schedule/send now.
- Expiry.
- Priority.
- Author.
- Approval status (where required).

Safety controls:
- Preview before sending.
- Confirmation for large audiences.
- Rate limits.
- Quiet hours for non-urgent notices.
- No public shaming.
- No coercive or threatening messages.
- Audit every send/edit/cancel action.
- Track delivery, open and dismissal status where permitted.
- Provide a report/feedback route.

## 9.8 AI + Admin notice workflow

1. Study event occurs.
2. Rules engine evaluates it.
3. If a threshold is met, an event record is created.
4. AI drafts a supportive notice using approved templates and minimal context.
5. Policy checks validate the message.
6. Low-risk notices may be sent automatically within configured limits.
7. Sensitive or unusual cases go to a human review queue.
8. Admin can send an additional manual notice.
9. Student receives a clear notice and can dismiss or report it.
10. Event, message and admin action are logged.

AI must not independently suspend users, change leaderboard scores, or make high-impact disciplinary decisions.

## 9.9 Admin Live Monitoring — privacy boundaries

The admin may see:
- Who is currently using StudyVerse, subject to presence/privacy settings.
- Who has an active StudyVerse study session.
- Session start time.
- Chosen target duration.
- Planned finish time.
- Current session state.
- Last heartbeat.
- Aggregated usage and retention trends.

The admin may not see:
- Other apps used by the student.
- Contents of private notifications.
- Private messages outside StudyVerse.
- Microphone audio outside an explicitly joined, visible room.
- Precise GPS location.
- Private notes or flashcard answers by default.
- Passwords, OTPs or authentication secrets.

All live monitoring must be disclosed in the Privacy Policy and in an in-app explanation.

## 9.10 Admin security

- Mandatory 2FA for privileged roles.
- Separate admin authentication.
- Short-lived sessions.
- Role-based permissions.
- Server-side permission checks.
- Optional IP/device restrictions for privileged accounts.
- Audit log for all sensitive actions.
- No service-role key in browser code.
- Break-glass access requires reason and creates a high-priority audit record.
- Periodic review of staff accounts.
- Immediate revocation when a staff member leaves.

---

# 10. USER PANEL / STUDENT APP

## 10.1 Main navigation

Five bottom tabs:
1. Home
2. Learn
3. Study
4. Ranking
5. Profile

Community can appear as a section inside Home or Learn initially; avoid overcrowding the bottom navigation.

## 10.2 Home dashboard

- Greeting.
- Today's study time.
- Daily goal progress.
- Start Study button.
- Current streak.
- Next revision due.
- Mini learning tip.
- Active students count.
- Personal rank preview.
- Recent sessions.
- Today's planned tasks.

## 10.3 Learn tab

- Study methods library.
- SSC subjects.
- Chapter/topic list.
- Flashcards.
- Revision queue.
- Mistake Notebook.
- Mini puzzles.
- Practice activities.
- Learning history.

## 10.4 Study tab

- Subject picker.
- Chapter/topic picker.
- Study mode.
- Cycle settings.
- Timer.
- Focus Mode toggle.
- Break screen.
- Session summary.

## 10.5 Ranking tab

- National leaderboard.
- Class/exam-year filter.
- Weekly/monthly filter.
- Friends ranking (opt-in).
- Personal rank history.
- Transparent score breakdown.
- Private ranking setting.

## 10.6 Profile tab

- Display name.
- Academic profile.
- Personal analytics.
- Goals.
- Achievements.
- Study history.
- Language and theme.
- Privacy settings.
- Notification preferences.
- Account export/delete.

---

# 11. BACKEND ARCHITECTURE

## 11.1 Recommended stack

| Layer | Technology |
|---|---|
| Student Android UI | React 19 |
| Design system | Astryx, version pinned |
| Android bridge | Capacitor |
| Native functions | Kotlin plugins |
| Admin panel | Next.js |
| Database | PostgreSQL via Supabase |
| Authentication | Supabase Auth |
| Realtime | Supabase Broadcast + Presence |
| Business logic | Edge Functions + database functions |
| Push | Firebase Cloud Messaging |
| Local storage | SQLite / IndexedDB as appropriate |
| State management | A maintained React state solution selected at implementation |
| Error monitoring | Privacy-reviewed crash/error service |
| Analytics | First-party event model with data minimisation |

## 11.2 Architecture overview

```text
                   STUDYVERSE PLATFORM
                            |
          +-----------------+-----------------+
          |                                   |
     STUDENT ANDROID                       ADMIN WEB
 React 19 + Astryx + Capacitor               Next.js
          |                                   |
          +-----------------+-----------------+
                            |
                      API / AUTH LAYER
                            |
                 SUPABASE BACKEND SERVICES
                            |
       +--------------------+----------------------+
       |                    |                      |
   PostgreSQL             Auth                  Realtime
       |                    |                Broadcast/Presence
       +--------------------+----------------------+
                            |
                    SERVER-SIDE FUNCTIONS
                            |
      +-----------+----------+----------+-----------+
      |           |          |          |           |
   Study       Ranking    Analytics   Notices      AI
   Engine      Engine      Engine     Engine    Orchestrator
      |           |          |          |           |
      +-----------+----------+----------+-----------+
                            |
                         FCM Push
                            |
                         STUDENTS
```

## 11.3 Architectural principles

- Server is authoritative for verified sessions and ranking.
- Client is not trusted to submit its own score.
- Native Android module owns reliable background timing.
- Realtime channels are private and permission-checked.
- Presence data is ephemeral.
- Database records are durable.
- AI runs only on explicit, permitted events.
- Admin actions are audited.
- All sensitive operations are server-authorized.
- Offline operation is supported for timer recovery and learning content where possible.

## 11.4 Realtime design

Use:
- Presence for online/active indicators.
- Broadcast for scalable dashboard updates and custom events.
- Postgres Changes for simple, low-volume workflows where appropriate.
- Private channels with authorization.
- Server-side fan-out for aggregated counters.

Do not send every student's raw heartbeat to every dashboard subscriber. Aggregate and publish only the fields required by each authorized view.

## 11.5 Background and scheduled jobs

Use the appropriate Android and backend mechanism:
- Native foreground service only for a valid, user-visible ongoing task.
- WorkManager for deferrable background sync.
- Alarm APIs only for user-facing time-sensitive reminders where justified.
- Server scheduled functions for ranking snapshots, expiry and notification batches.
- Push notifications for remote announcements.

Do not use exact alarms or foreground services merely to keep the app alive continuously.

---

# 12. DATABASE SCHEMA — MASTER TABLE PLAN

**Database:** PostgreSQL  
**Primary IDs:** UUID  
**Stored timestamps:** UTC  
**Display timezone:** Asia/Dhaka  
**Security:** Row Level Security (RLS) and server-side authorization

## 12.1 Identity and academic structure

### `profiles`
- `id` UUID PK, references auth user.
- `username` unique.
- `display_name`.
- `avatar_path`.
- `class_level` (9 or 10).
- `ssc_exam_year`.
- `curriculum_version_id`.
- `board_id` nullable.
- `institution_id` nullable.
- `preferred_language`.
- `profile_visibility`.
- `created_at`, `updated_at`.

### `user_private_settings`
- `user_id` PK/FK.
- `notification_preferences` JSONB.
- `focus_preferences` JSONB.
- `privacy_preferences` JSONB.
- `ai_nudge_preferences` JSONB.
- `updated_at`.

### `curriculum_versions`
- `id`.
- `name`.
- `exam_year`.
- `effective_from`.
- `effective_to`.
- `source_reference`.
- `review_status`.

### `subjects`
- `id`.
- `curriculum_version_id`.
- `name_bn`.
- `name_en`.
- `class_level`.
- `sort_order`.

### `chapters`
- `id`.
- `subject_id`.
- `title_bn`.
- `title_en`.
- `sort_order`.

### `topics`
- `id`.
- `chapter_id`.
- `title_bn`.
- `title_en`.
- `learning_objective`.
- `sort_order`.

### `boards`, `divisions`, `districts`, `institutions`
Use separate reference tables only for fields needed by the initial release. Keep geographic data coarse and optional.

## 12.2 Study engine

### `study_sessions`
- `id` UUID PK.
- `user_id` FK.
- `subject_id` nullable FK.
- `chapter_id` nullable FK.
- `study_mode`.
- `status`.
- `started_at`.
- `planned_duration_seconds`.
- `planned_end_at`.
- `ended_at` nullable.
- `verified_duration_seconds`.
- `client_elapsed_seconds` nullable.
- `verification_status`.
- `last_event_at`.
- `created_at`.

### `session_events`
- `id`.
- `session_id`.
- `user_id`.
- `event_type`.
- `event_at`.
- `source` (native/client/server).
- `event_payload` JSONB with strict allowlist.
- `idempotency_key`.

### `session_integrity_checks`
- `id`.
- `session_id`.
- `check_type`.
- `result`.
- `risk_level`.
- `reason_code`.
- `review_status`.
- `reviewed_by` nullable.
- `created_at`.

### `study_cycles`
- `id`.
- `session_id`.
- `cycle_number`.
- `study_started_at`.
- `study_ended_at`.
- `break_started_at`.
- `break_ended_at`.
- `study_seconds`.
- `break_seconds`.
- `cycle_status`.

### `user_presence`
- `user_id` PK.
- `session_id` nullable.
- `presence_status`.
- `share_subject` boolean.
- `share_elapsed_time` boolean.
- `last_heartbeat_at`.
- `expires_at`.
- `updated_at`.

Presence should be ephemeral and must not become a hidden permanent activity log.

## 12.3 Goals and analytics

### `study_goals`
- `id`.
- `user_id`.
- `goal_type`.
- `target_seconds`.
- `period_start`.
- `period_end`.
- `subject_id` nullable.
- `status`.
- `created_at`.

### `daily_study_stats`
- `id`.
- `user_id`.
- `study_date`.
- `verified_study_seconds`.
- `session_count`.
- `goal_progress`.
- `revision_count`.
- `updated_at`.
- Unique `(user_id, study_date)`.

### `user_activity_days`
- `user_id`.
- `activity_date`.
- `meaningful_activity_type`.
- Unique `(user_id, activity_date)`.

Use this for retention analytics, not for invasive device surveillance.

## 12.4 Learning and revision

### `study_methods`
- `id`.
- `slug`.
- `title_bn`.
- `title_en`.
- `description_bn`.
- `instructions`.
- `when_to_use`.
- `evidence_reference`.
- `content_version`.
- `is_published`.

### `flashcard_decks`
- `id`.
- `owner_id`.
- `title`.
- `subject_id`.
- `visibility`.
- `moderation_status`.
- `created_at`.

### `flashcards`
- `id`.
- `deck_id`.
- `front_content`.
- `back_content`.
- `source_license`.
- `created_at`.

### `flashcard_reviews`
- `id`.
- `user_id`.
- `flashcard_id`.
- `rating`.
- `reviewed_at`.
- `next_review_at`.
- `scheduler_version`.

### `mistake_entries`
- `id`.
- `user_id`.
- `subject_id`.
- `topic_id`.
- `question_text`.
- `student_attempt`.
- `correction`.
- `mistake_type`.
- `confidence`.
- `next_review_at`.
- `status`.
- `created_at`.

### `puzzle_items`
- `id`.
- `subject_id` nullable.
- `puzzle_type`.
- `difficulty`.
- `prompt_bn`.
- `prompt_en`.
- `answer_data`.
- `explanation_bn`.
- `content_source`.
- `review_status`.
- `is_active`.

### `puzzle_attempts`
- `id`.
- `user_id`.
- `puzzle_id`.
- `attempted_at`.
- `result`.
- `time_taken_seconds`.
- `hint_used`.

### `study_tasks`
- `id`.
- `user_id`.
- `subject_id`.
- `topic_id`.
- `title`.
- `due_at`.
- `status`.
- `completed_at`.

### `syllabus_progress`
- `id`.
- `user_id`.
- `topic_id`.
- `progress_status`.
- `confidence`.
- `updated_at`.

## 12.5 Community and ranking

### `friend_requests`
- `id`.
- `requester_id`.
- `receiver_id`.
- `status`.
- `created_at`.
- `updated_at`.

### `user_blocks`
- `blocker_id`.
- `blocked_id`.
- `created_at`.

### `study_groups`
- `id`.
- `name`.
- `owner_id`.
- `visibility`.
- `member_limit`.
- `created_at`.

### `group_members`
- `id`.
- `group_id`.
- `user_id`.
- `role`.
- `joined_at`.

### `ranking_periods`
- `id`.
- `period_type`.
- `period_start`.
- `period_end`.
- `status`.

### `leaderboard_scores`
- `id`.
- `user_id`.
- `ranking_scope`.
- `period_id`.
- `study_score`.
- `goal_score`.
- `consistency_score`.
- `learning_score`.
- `challenge_score`.
- `total_score`.
- `rank_position`.
- `calculated_at`.

### `ranking_snapshots`
- `id`.
- `period_id`.
- `scope_key`.
- `snapshot_data`.
- `created_at`.

## 12.6 AI and notices

### `study_events`
- `id`.
- `user_id`.
- `session_id` nullable.
- `event_type`.
- `event_data` JSONB (allowlisted fields only).
- `created_at`.

### `ai_nudge_rules`
- `id`.
- `rule_key`.
- `description`.
- `threshold_config`.
- `severity`.
- `is_enabled`.
- `updated_by`.
- `updated_at`.

### `ai_nudge_events`
- `id`.
- `user_id`.
- `source_event_id`.
- `rule_key`.
- `risk_level`.
- `decision`.
- `created_at`.

### `notices`
- `id`.
- `title`.
- `body`.
- `language`.
- `notice_type`.
- `priority`.
- `target_definition` JSONB.
- `created_by`.
- `approval_status`.
- `scheduled_at`.
- `expires_at`.
- `created_at`.

### `notice_deliveries`
- `id`.
- `notice_id`.
- `user_id`.
- `delivery_status`.
- `delivered_at`.
- `opened_at`.
- `dismissed_at`.

### `notice_templates`
- `id`.
- `template_key`.
- `language`.
- `title_template`.
- `body_template`.
- `is_active`.

## 12.7 Administration and safety

### `admin_roles`
- `id`.
- `role_name`.
- `permissions`.

### `admin_memberships`
- `admin_user_id`.
- `role_id`.
- `granted_by`.
- `granted_at`.
- `expires_at`.

### `admin_audit_logs`
- `id`.
- `actor_id`.
- `action`.
- `target_type`.
- `target_id`.
- `reason`.
- `metadata`.
- `created_at`.

### `user_reports`
- `id`.
- `reporter_id`.
- `reported_user_id` nullable.
- `reported_content_id` nullable.
- `reason`.
- `description`.
- `status`.
- `reviewed_by`.
- `created_at`.

### `moderation_actions`
- `id`.
- `target_user_id`.
- `action_type`.
- `reason`.
- `created_by`.
- `expires_at`.
- `created_at`.

### `support_cases`
- `id`.
- `user_id`.
- `category`.
- `status`.
- `assigned_to`.
- `created_at`.
- `resolved_at`.

### `device_tokens`
- `id`.
- `user_id`.
- `fcm_token`.
- `platform`.
- `last_seen_at`.

### `account_deletion_requests`
- `id`.
- `user_id`.
- `requested_at`.
- `status`.
- `completed_at`.

### `data_access_requests`
- `id`.
- `user_id`.
- `request_type`.
- `status`.
- `created_at`.
- `completed_at`.

## 12.8 Essential database constraints and indexes

- Unique username.
- One active session per user (enforced transactionally).
- Unique daily statistics per user/date.
- Unique friend pair.
- Unique group membership.
- Unique flashcard review idempotency where applicable.
- Foreign keys for all relational references.
- Index session queries by `(user_id, started_at)`.
- Index active sessions by `(status, last_event_at)`.
- Index presence expiry.
- Index leaderboard by `(period_id, ranking_scope, total_score DESC)`.
- Index notice delivery by `(user_id, delivered_at)`.
- Index admin audit logs by `(actor_id, created_at)`.
- Use pagination for admin tables.
- Never store passwords, OTP values or service-role keys in application tables.

## 12.9 RLS and permission model

- Student can read/update only permitted own profile fields.
- Student can read own private settings and learning records.
- Student cannot directly edit verified study duration or leaderboard scores.
- Student can read only permitted public profile fields.
- Friend activity requires mutual/appropriate privacy permission.
- Admin browser role is not trusted by itself; every privileged operation is checked server-side.
- Analyst can read only approved aggregate/live metadata.
- Admin notice creation requires explicit permission.
- Large audience broadcasts require elevated role and confirmation.
- Super Admin role changes require audit logging and ideally a second-person approval.
- Service-role credentials remain server-side only.

---

# 13. API AND SERVER FUNCTION MAP

Use Edge Functions or secure server endpoints for privileged operations.

## 13.1 Authentication/profile

- `profile.create`
- `profile.update`
- `profile.get_public`
- `profile.request_export`
- `profile.request_deletion`

## 13.2 Study sessions

- `study.start`
- `study.pause`
- `study.resume`
- `study.start_break`
- `study.end_break`
- `study.complete`
- `study.reconcile`
- `study.history`

Every mutation must validate ownership, session state, idempotency and server-side rules.

## 13.3 Presence

- `presence.heartbeat`
- `presence.set_visibility`
- `presence.expire`
- `presence.get_aggregate`

## 13.4 Learning

- `learning.methods`
- `learning.flashcards_due`
- `learning.review_flashcard`
- `learning.save_mistake`
- `learning.puzzles`
- `learning.submit_puzzle`
- `learning.syllabus_progress`

## 13.5 Ranking and analytics

- `ranking.get`
- `ranking.get_history`
- `ranking.recalculate_period`
- `analytics.daily`
- `analytics.weekly`
- `analytics.monthly`

Recalculation endpoints must be restricted to server jobs/admin roles.

## 13.6 Admin

- `admin.dashboard_summary`
- `admin.live_sessions`
- `admin.user_detail`
- `admin.user_activity_summary`
- `admin.notice.preview`
- `admin.notice.create`
- `admin.notice.send`
- `admin.notice.cancel`
- `admin.report.review`
- `admin.integrity.review`
- `admin.audit.search`

Every admin endpoint must enforce permission on the server and write an audit record.

---

# 14. DESIGN SYSTEM AND UI SPECIFICATION

## 14.1 Visual identity

**Name:** StudyVerse  
**Style:** Professional Academic  
**Theme:** Red Wine with warm neutral surfaces  
**Mood:** Calm, focused, scholarly, modern, trustworthy.

Suggested palette:

| Role | Light theme | Dark theme |
|---|---|---|
| Primary | `#6B1D33` | `#C4566B` |
| Primary deep | `#4A1224` | `#8E2A45` |
| Accent | `#C4566B` | `#E08A9A` |
| Achievement gold | `#C9A66B` | `#D9B97F` |
| Background | `#FBF6F7` | `#1E0C13` |
| Surface | `#FFFFFF` | `#2B1620` |
| Text | `#2A1A20` | `#F5E9EC` |
| Success | Accessible green | Accessible green |
| Warning | Accessible amber | Accessible amber |
| Error | Accessible red | Accessible red |

Do not use the Red Wine colour for every component. Keep charts, status and error colours semantically distinct.

## 14.2 Typography

- Bangla: Tiro Bangla.
- English: Times New Roman if the exact font file is licensed for app redistribution.
- If Times New Roman redistribution is not licensed, use a legally redistributable serif fallback and retain the requested typographic character.
- Use a sans-serif fallback for dense UI controls if readability testing shows it performs better.
- Test Bangla conjuncts, punctuation, numerals and mixed-language text on low-end Android devices.
- Check font loading, APK size and offline availability.

## 14.3 Design principles

- Bangla-first labels.
- Clear academic hierarchy.
- Large, legible timer.
- Minimal unnecessary animation.
- High contrast.
- Large touch targets.
- Low-end Android performance.
- Light and dark modes.
- Empty/loading/error states for every data-driven screen.
- Accessible labels and screen-reader support.
- No deceptive countdowns or pressure-based engagement.

## 14.4 Astryx use

The uploaded plan selected Astryx. Retain it as the preferred UI system, but treat it as a dependency requiring technical validation.

Before committing:
1. Confirm current package ownership and official repository.
2. Pin exact compatible versions of core, theme, CLI and React.
3. Run a small Android Capacitor prototype.
4. Check bundle size and WebView performance.
5. Verify all needed components exist.
6. Build a small set of reusable native-friendly components.
7. Keep a fallback plan using maintained React components and CSS if the dependency becomes unstable.

Do not write the whole app around unverified component APIs.

---

# 15. SECURITY, PRIVACY AND SAFEGUARDING

## 15.1 Data minimisation

Collect only data needed for:
- Account access.
- SSC academic setup.
- Study session tracking.
- Learning tools.
- Opt-in social features.
- User support and safety.

Do not collect precise location, contacts, notification contents, unrelated app inventory or microphone data for ordinary timer functionality.

## 15.2 Transparency

Provide:
- Plain-language Privacy Policy in Bangla and English.
- Permission explanations at the moment of use.
- Data collection and retention descriptions.
- Notice about admin live-session metadata.
- AI notice explanation.
- Account deletion and data export process.
- Contact route for privacy questions.

## 15.3 Data retention

Create a retention schedule for:
- Live presence.
- Study sessions.
- Audit logs.
- Notice delivery records.
- Support cases.
- Reports.
- Deleted accounts.
- Backups.

Keep live presence short-lived. Retain durable study history only as long as justified by the product purpose and applicable law. Do not retain raw voice recordings by default.

## 15.4 Legal and store review

Before public release:
- Review current Bangladesh personal-data protection law and applicable rules.
- Review child/minor consent and safeguarding obligations.
- Review cross-border data processing and hosting arrangements.
- Review Google Play target-audience declaration.
- Complete Data Safety and content-rating forms accurately.
- Review microphone permissions if voice is ever introduced.
- Review AI and user-generated-content policy requirements.
- Publish account deletion route and privacy policy.
- Obtain local legal advice; this document is not legal advice.

---

# 16. NOTIFICATION SYSTEM

## 16.1 Notification channels

- Study session status.
- Break reminders.
- Study goals.
- Revision due.
- AI Study Coach.
- Admin announcements.
- Friend/group invitations (when enabled).
- Security/account notices.

## 16.2 Delivery rules

- Respect Android notification permission.
- Ask at a relevant point and explain the value.
- Allow category-level controls.
- Do not send repeated reminders after dismissal.
- Respect quiet hours for non-critical messages.
- Use FCM for remote notifications.
- Use local notifications for local timer/break events when appropriate.
- Keep critical security notices distinct from motivational nudges.

---

# 17. ADMIN ANALYTICS AND PRODUCT METRICS

## 17.1 Core KPIs

- DAU, WAU, MAU.
- Registration-to-first-session conversion.
- First-day activation.
- Day-1, Day-7, Day-30 retention.
- Number of study sessions.
- Verified study minutes.
- Goal completion rate.
- Revision completion.
- Flashcard review adherence.
- Puzzle completion (secondary metric).
- AI notice dismissal/report rate.
- Notice delivery success.
- Crash-free sessions.
- API latency and error rate.
- Support response time.

Do not optimize for raw screen time, maximum hours studied, or notification clicks.

## 17.2 Cohort dashboard

Admin should be able to compare:
- Registration week.
- SSC class.
- Exam year.
- First-session week.
- Learning feature adoption.
- Return frequency.

Use aggregate cohort reporting wherever possible. Do not expose private learning content to analysts.

---

# 18. DEVELOPMENT ROADMAP

Estimated schedule for a focused small team. Actual timing depends on skill, team size, integration, testing and budget.

## Phase 0 — Technical proof of concept (1–2 weeks)

- Confirm React 19 + Capacitor compatibility.
- Verify Astryx dependency and pin versions.
- Build Kotlin timer service prototype.
- Test screen lock, background and WebView reload.
- Test DND permission flow.
- Test Supabase Auth and Realtime.
- Test basic Admin Live Monitor.
- Confirm low-end Android performance.

**Exit criteria:** Timer survives supported background scenarios and state recovery; no unresolved blocker in the chosen architecture.

## Phase 1 — Product foundation (1–2 weeks)

- Repository and environments.
- Design tokens.
- Bangla/English localization.
- Authentication.
- SSC profile setup.
- Privacy defaults.
- Database migrations.
- RLS tests.

## Phase 2 — Core Study Engine (2–3 weeks)

- Subject selection.
- Study timer.
- 55/5 cycle.
- Pause/resume.
- Session recovery.
- Session history.
- Goal setup.
- Daily dashboard.

## Phase 3 — Focus and learning tools (2–3 weeks)

- DND integration.
- Focus session.
- Study methods library.
- Flashcards.
- Spaced repetition.
- Mistake Notebook.
- Mini puzzle pilot.

## Phase 4 — Live community and ranking (2–3 weeks)

- Presence.
- Heartbeat.
- Active counter.
- Privacy-aware regional aggregates.
- Server-side ranking.
- Weekly/monthly snapshots.
- Anti-cheat review queue.

## Phase 5 — Admin Control Centre (2–3 weeks)

- Admin authentication and 2FA.
- RBAC.
- Live Monitor.
- User lifecycle analytics.
- User detail page.
- Manual Notice Centre.
- Audit logs.
- Reports and moderation.

## Phase 6 — AI Study Coach (1–2 weeks)

- Event/rules engine.
- Approved message templates.
- AI message generation.
- Notice rate limits.
- User controls.
- Admin event view.
- AI notice reporting.

## Phase 7 — Polish and release readiness (2–3 weeks)

- UI refinement.
- Performance.
- Offline recovery.
- Security testing.
- Privacy review.
- Store compliance.
- Closed beta.
- Bug fixing.
- Production deployment.

**Estimated total:** approximately 13–19 weeks for the scoped release, assuming a focused team and no major architecture changes. Voice rooms are excluded from this schedule.

---

# 19. TESTING AND ACCEPTANCE CRITERIA

## 19.1 Study timer

- Start, pause, resume and finish correctly.
- Timer remains accurate while the screen is locked in supported conditions.
- WebView reload does not reset the native timer.
- Duplicate completion cannot create duplicate study time.
- Network loss does not destroy a valid local session.
- Reconciliation does not create overlapping sessions.

## 19.2 Focus Mode

- Permission is explained.
- Denial does not block core study functionality.
- App accurately displays whether DND is active.
- User can exit Focus Mode manually.
- Previous settings are restored where possible.
- Different Android manufacturers are tested.

## 19.3 Learning tools

- Flashcards work offline where supported.
- Review scheduling is deterministic and testable.
- Puzzle answers and explanations are correct.
- Curriculum content has a recorded source and review status.
- No unlicensed copyrighted content is distributed.

## 19.4 Admin panel

- Read-only role cannot send notices.
- Admin cannot change verified study duration directly.
- Every privileged action is audited.
- Live Monitor updates without exposing unnecessary private information.
- User can be distinguished as active, disconnected or expired.
- Bulk notice requires confirmation.
- Admin cannot access microphone or private notes through the monitoring panel.

## 19.5 AI

- AI only receives allowlisted event data.
- AI cannot impose account penalties.
- Notices are rate-limited.
- User can dismiss or configure non-essential nudges.
- Inappropriate AI output can be reported.
- Admin sees the reason and event metadata for generated notices.

## 19.6 Performance and device coverage

Test:
- Low-end Android phones.
- Small screens.
- Android 13+ notification permission.
- Screen lock.
- Battery saver.
- Network loss and reconnect.
- Device reboot.
- Different manufacturers.
- Bangla font rendering.
- Long study sessions.
- Large leaderboard pagination.

---

# 20. RELEASE AND OPERATIONS

## 20.1 Release stages

1. Internal Alpha.
2. Small closed beta with invited SSC students.
3. Wider closed beta.
4. Public Google Play release after policy review.

## 20.2 Operational requirements

- Production and staging projects separated.
- Database backups.
- Migration rollback plan.
- Error monitoring.
- Incident response process.
- Admin account recovery.
- Key rotation.
- Support contact.
- Privacy request workflow.
- Content review process.
- Monthly dependency/security review.

## 20.3 Initial infrastructure scale

Start with a modest managed backend. Do not purchase infrastructure for hypothetical millions of users before measuring real demand.

Initial load-test target:
- 1,000 registered accounts.
- 100 concurrent active study sessions.

Then test progressively higher concurrency. Live presence, leaderboard queries, push notifications and AI generation should each have separate load and cost budgets.

---

# 21. RISKS AND MITIGATIONS

| Risk | Impact | Mitigation |
|---|---|---|
| Background timer unreliable | Critical | Native timer proof of concept before full UI |
| Android vendor battery restrictions | High | Device-specific test matrix and recovery |
| DND behaviour differs by device | Medium | Permission-aware UI and fallback |
| Astryx API changes | Medium | Pin version and keep fallback |
| Inaccurate SSC content | High | Versioned curriculum and review |
| Copyright infringement | High | Original/licensed content only |
| Ranking manipulation | High | Server verification and appeal |
| Excessive study pressure | High | Rest-aware scoring and gentle nudges |
| Admin misuse | High | Least privilege, read-only default, audit |
| AI incorrect notice | Medium | Rules-first trigger and report mechanism |
| Minor privacy risk | Critical | Data minimisation and safeguarding review |
| Realtime cost growth | Medium | Broadcast, aggregation and load testing |
| Notification fatigue | Medium | Rate limits and user controls |

---

# 22. FINAL BUILD ORDER

Do not start by building every feature at once.

The recommended order is:

1. Confirm StudyVerse brand, scope and academic year.
2. Validate Astryx + React + Capacitor + Kotlin timer.
3. Design all key student and admin screens.
4. Implement secure database and RLS.
5. Build authentication and SSC profile.
6. Build the native-backed Study Engine.
7. Add Focus Mode.
8. Add learning methods, flashcards and puzzles.
9. Add live presence and fair ranking.
10. Build the Admin Live Monitor.
11. Build manual notices and audit logs.
12. Add AI Study Coach.
13. Run security, privacy, device and content tests.
14. Launch a controlled beta.
15. Improve based on real student feedback.

---

# 23. OPEN DECISIONS BEFORE IMPLEMENTATION

These decisions should be recorded rather than silently guessed:

1. Which SSC examination year and curriculum version will the first content pack support?
2. Which Android minimum version/device range will be supported?
3. Is student registration email-based, phone OTP-based, or both?
4. Will institution names be free text or selected from a verified directory?
5. What is the initial daily ranking cap?
6. Which study methods and puzzle categories are included in P0?
7. Which AI model/provider and monthly budget are acceptable?
8. Which hosting region and data-transfer arrangement will be used?
9. What is the exact data-retention schedule?
10. Who will review SSC learning content?
11. Who can approve mass admin notices?
12. Is voice study deliberately postponed? (Recommended: yes.)
13. Has the Times New Roman app-embedding licence been confirmed?
14. Has the StudyVerse name passed trademark and store-name checks?

---

# 24. RESEARCH REFERENCES AND TECHNICAL SOURCES

The following sources informed this plan. Recheck current documentation before implementation because APIs and store policies can change.

## Android

- Foreground service types: https://developer.android.com/develop/background-work/services/fgs/service-types
- Foreground service type requirements: https://developer.android.com/about/versions/14/changes/fgs-types-required
- Android notification policy access: https://developer.android.com/reference/android/app/NotificationManager
- Android alarms and reminders: https://developer.android.com/develop/background-work/services/alarms
- Android notification permission / FCM: https://firebase.google.com/docs/cloud-messaging/android/get-started

## Supabase and Realtime

- Realtime subscriptions: https://supabase.com/docs/guides/realtime/subscribing-to-database-changes
- Realtime getting started: https://supabase.com/docs/guides/realtime/getting_started
- Supabase secure architecture: https://supabase.com/docs/guides/getting-started/the-supabase-way

## Google Play policies

- Families Policy: https://support.google.com/googleplay/android-developer/answer/9893335
- Target audience and app content: https://support.google.com/googleplay/android-developer/answer/9867159
- User Data policy: https://support.google.com/googleplay/android-developer/answer/10144311
- AI-generated content policy: https://support.google.com/googleplay/android-developer/answer/13985936

## Design and fonts

- Astryx npm package: https://www.npmjs.com/package/@astryxdesign/core
- Astryx source repository: https://github.com/meta/astryx
- Tiro Bangla font and licence: https://www.tiro.com/fonts/tiro-bangla
- Microsoft font embedding FAQ: https://learn.microsoft.com/en-us/typography/fonts/font-faq

## Bangladesh privacy law

A third-party-hosted copy of the Bangladesh Gazette for the Personal Data Protection Act, 2026 was located during research:
https://vdpo.org/laws/bangladesh/personal-data-protection-act-63-2026-official-bangla.pdf

This is a research lead, not a substitute for checking the authoritative Bangladesh Gazette, current rules, commencement provisions and legal advice. Obtain a local legal review before collecting student data or launching social features.

---

# 25. FINAL PRODUCT STATEMENT

**StudyVerse is a Bangladesh-first SSC learning and productivity platform.**

It helps students:
- Start and complete focused study sessions.
- Reduce distractions with user-controlled tools.
- Learn effective study techniques.
- Revise using active recall and spaced repetition.
- Practise through small puzzles and questions.
- Track their progress.
- Study alongside a wider student community.
- Participate in fair, healthy competition.
- Receive supportive AI guidance.
- Build consistent and sustainable study habits.

Its administration system gives authorised staff live operational visibility, retention analytics, safe moderation workflows and the ability to send transparent manual notices—without covertly monitoring students' private phone activity.

**STUDYVERSE — Study Together. Grow Together.**

*End of Master Plan · Version 2.0*
