import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { db, hashPassword, initDatabase, verifyPassword } from './src/server/db.ts';
import { extractBearer, signToken, verifyToken, type TokenPayload } from './src/server/auth.ts';
import { askStudyCoach, evaluateStudyRule, generateCoachNotice, type StudyRuleKey } from './src/server/aiCoach.ts';
import type {
  AdminDashboardSummary,
  AdminLiveSessionRow,
  AdminRole,
  LivePresenceAggregate,
  PresenceStatus,
} from './src/shared/types.ts';

initDatabase();

const app = express();
// Capacitor Android WebView calls the separately hosted API from an app origin.
// This API uses Bearer tokens rather than cookie credentials, so wildcard CORS is suitable.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '1mb' }));

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function requireStudent(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req.headers.authorization);
  const payload = verifyToken(token);
  if (!payload || payload.kind !== 'student') {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireAdmin(allowedRoles?: AdminRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearer(req.headers.authorization);
    const payload = verifyToken(token);
    if (!payload || payload.kind !== 'admin' || !payload.role) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    if (allowedRoles && !allowedRoles.includes(payload.role)) {
      res.status(403).json({ error: `Role "${payload.role}" does not have permission for this action.` });
      return;
    }
    req.auth = payload;
    next();
  };
}

function writeAuditLog(actorName: string, actorRole: string, action: string, targetType: string, targetId: string, reason: string): void {
  db.prepare(`
    INSERT INTO admin_audit_logs (id, actor_name, actor_role, action, target_type, target_id, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(`aud_${crypto.randomUUID().slice(0, 8)}`, actorName, actorRole, action, targetType, targetId, reason, new Date().toISOString());
}

function getProfileById(userId: string) {
  const row = db.prepare(`
    SELECT id, username, display_name, focus_label, preferred_language, profile_visibility,
           daily_goal_minutes, share_subject_in_presence, ai_nudges_enabled, focus_dnd_preferred, created_at
    FROM profiles WHERE id = ?
  `).get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    focusLabel: String(row.focus_label || 'Independent Study'),
    preferredLanguage: (row.preferred_language === 'bn' ? 'bn' : 'en') as 'en' | 'bn',
    profileVisibility: (row.profile_visibility === 'private' ? 'private' : 'cohort') as 'private' | 'cohort',
    dailyGoalMinutes: Number(row.daily_goal_minutes),
    shareSubjectInPresence: Boolean(row.share_subject_in_presence),
    aiNudgesEnabled: Boolean(row.ai_nudges_enabled),
    focusDndPreferred: Boolean(row.focus_dnd_preferred),
    createdAt: String(row.created_at),
  };
}

// Focus presence & duration comparison aggregate (purely focus time, never exam scores)
function computePresenceAggregate(): LivePresenceAggregate {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStr = nowIso.slice(0, 10);

  const rows = db.prepare(`
    SELECT up.user_id, up.session_id, up.presence_status, up.share_subject, up.last_heartbeat_at,
           p.display_name, p.profile_visibility,
           s.name_bn as subject_name_bn, s.name_en as subject_name_en,
           ss.started_at as live_started_at, ss.client_elapsed_seconds as live_client_secs, ss.status as live_status
    FROM user_presence up
    JOIN profiles p ON p.id = up.user_id
    LEFT JOIN subjects s ON s.id = up.subject_id
    LEFT JOIN study_sessions ss ON ss.id = up.session_id
    WHERE up.expires_at > ? AND up.presence_status != 'offline'
    ORDER BY up.last_heartbeat_at DESC
  `).all(nowIso) as Array<Record<string, unknown>>;

  let totalStudying = 0;
  let totalPaused = 0;
  let totalOnBreak = 0;

  const activePeers = rows.map((r) => {
    const userId = String(r.user_id);
    const status = String(r.presence_status) as PresenceStatus;
    if (status === 'studying') totalStudying++;
    else if (status === 'paused') totalPaused++;
    else if (status === 'break') totalOnBreak++;

    const isPrivate = String(r.profile_visibility) === 'private';
    const shareSubject = Boolean(r.share_subject) && !isPrivate;

    let liveElapsedMinutes: number | null = null;
    let todayMinutes: number | null = null;

    if (!isPrivate) {
      let liveSecs = Number(r.live_client_secs || 0);
      if (r.live_status === 'active' && r.live_started_at) {
        const wallDelta = Math.max(0, Math.round((now.getTime() - new Date(String(r.live_started_at)).getTime()) / 1000));
        liveSecs = Math.max(liveSecs, Math.min(wallDelta, 14400));
      }
      liveElapsedMinutes = r.session_id ? Math.max(1, Math.round(liveSecs / 60)) : null;

      const completedRow = db.prepare(`
        SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs
        FROM study_sessions
        WHERE user_id = ? AND status = 'completed' AND substr(started_at, 1, 10) = ?
      `).get(userId, todayStr) as { secs: number };

      todayMinutes = Math.round((Number(completedRow.secs) + liveSecs) / 60);
    }

    return {
      userId,
      displayName: isPrivate ? 'Quiet Learner' : String(r.display_name),
      presenceStatus: status,
      subjectNameBn: shareSubject && r.subject_name_bn ? String(r.subject_name_bn) : null,
      subjectNameEn: shareSubject && r.subject_name_en ? String(r.subject_name_en) : null,
      todayMinutes,
      liveElapsedMinutes,
      lastHeartbeatAt: String(r.last_heartbeat_at),
    };
  });

  activePeers.sort((a, b) => (b.todayMinutes ?? -1) - (a.todayMinutes ?? -1));

  return {
    totalOnline: rows.length,
    totalStudying,
    totalPaused,
    totalOnBreak,
    activePeers,
  };
}

function computeAdminLiveSessions(): AdminLiveSessionRow[] {
  const now = Date.now();
  const rows = db.prepare(`
    SELECT ss.id as session_id, ss.user_id, ss.study_mode, ss.status, ss.started_at,
           ss.planned_duration_seconds, ss.planned_end_at, ss.client_elapsed_seconds,
           ss.verified_duration_seconds, ss.verification_status, ss.focus_mode_used, ss.dnd_active, ss.last_event_at,
           p.display_name, p.username, p.focus_label,
           s.name_en as subject_name,
           up.presence_status, up.last_heartbeat_at, up.expires_at
    FROM study_sessions ss
    JOIN profiles p ON p.id = ss.user_id
    LEFT JOIN subjects s ON s.id = ss.subject_id
    LEFT JOIN user_presence up ON up.user_id = ss.user_id
    WHERE ss.status IN ('active', 'paused', 'break', 'flagged_for_review')
    ORDER BY ss.started_at DESC
  `).all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const lastHb = String(r.last_heartbeat_at || r.last_event_at);
    const hbAgeMs = now - new Date(lastHb).getTime();
    const expiresAt = r.expires_at ? new Date(String(r.expires_at)).getTime() : 0;

    let connectionState: 'live' | 'disconnected' | 'expired' = 'live';
    if (expiresAt > 0 && now > expiresAt) {
      connectionState = 'expired';
    } else if (hbAgeMs > 90_000) {
      connectionState = 'disconnected';
    }

    const status = String(r.status);
    let presenceStatus: PresenceStatus = 'studying';
    if (status === 'paused') presenceStatus = 'paused';
    else if (status === 'break') presenceStatus = 'break';
    else if (r.presence_status) presenceStatus = String(r.presence_status) as PresenceStatus;

    return {
      sessionId: String(r.session_id),
      userId: String(r.user_id),
      displayName: String(r.display_name),
      username: String(r.username),
      focusLabel: String(r.focus_label || 'Independent Study'),
      presenceStatus,
      connectionState,
      subjectName: r.subject_name ? String(r.subject_name) : null,
      startedAt: String(r.started_at),
      elapsedSeconds: Number(r.client_elapsed_seconds || r.verified_duration_seconds || 0),
      plannedDurationSeconds: Number(r.planned_duration_seconds),
      plannedEndAt: String(r.planned_end_at),
      lastHeartbeatAt: lastHb,
      focusModeUsed: Boolean(r.focus_mode_used),
      dndActive: Boolean(r.dnd_active),
      integrityState: r.verification_status === 'flagged_for_review' ? 'needs_review' : 'normal',
    };
  });
}

function computeAdminDashboardSummary(): AdminDashboardSummary {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const weekAgoIso = new Date(now.getTime() - 7 * 86400_000).toISOString();
  const monthAgoIso = new Date(now.getTime() - 30 * 86400_000).toISOString();

  const totalRegistered = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const dau = (db.prepare('SELECT COUNT(DISTINCT user_id) as c FROM study_sessions WHERE substr(started_at, 1, 10) = ?').get(todayStr) as { c: number }).c;
  const wau = (db.prepare('SELECT COUNT(DISTINCT user_id) as c FROM study_sessions WHERE started_at >= ?').get(weekAgoIso) as { c: number }).c;
  const mau = (db.prepare('SELECT COUNT(DISTINCT user_id) as c FROM study_sessions WHERE started_at >= ?').get(monthAgoIso) as { c: number }).c;

  const presence = computePresenceAggregate();
  const completedTodayRow = db.prepare(`
    SELECT COUNT(*) as c, COALESCE(SUM(verified_duration_seconds), 0) as secs
    FROM study_sessions WHERE status = 'completed' AND substr(started_at, 1, 10) = ?
  `).get(todayStr) as { c: number; secs: number };

  const newToday = (db.prepare('SELECT COUNT(*) as c FROM users WHERE substr(created_at, 1, 10) = ?').get(todayStr) as { c: number }).c;
  const returningLearners = (db.prepare(`
    SELECT COUNT(*) as c FROM (
      SELECT user_id FROM study_sessions GROUP BY user_id HAVING COUNT(DISTINCT substr(started_at, 1, 10)) >= 2
    )
  `).get() as { c: number }).c;

  const openReports = (db.prepare("SELECT COUNT(*) as c FROM user_reports WHERE status = 'open'").get() as { c: number }).c;
  const flaggedSessions = (db.prepare("SELECT COUNT(*) as c FROM study_sessions WHERE verification_status = 'flagged_for_review'").get() as { c: number }).c;

  const activated = (db.prepare('SELECT COUNT(DISTINCT user_id) as c FROM study_sessions').get() as { c: number }).c;
  const dormant = Math.max(0, totalRegistered - wau);
  const inactive = Math.max(0, totalRegistered - mau);

  const dailyTrend: AdminDashboardSummary['dailyTrend'] = [];
  for (let i = 6; i >= 0; i--) {
    const dStr = new Date(now.getTime() - i * 86400_000).toISOString().slice(0, 10);
    const row = db.prepare(`
      SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs, COUNT(*) as cnt, COUNT(DISTINCT user_id) as users
      FROM study_sessions WHERE substr(started_at, 1, 10) = ?
    `).get(dStr) as { secs: number; cnt: number; users: number };
    dailyTrend.push({
      date: dStr.slice(5),
      verifiedMinutes: Math.round(Number(row.secs) / 60),
      sessions: Number(row.cnt),
      activeLearners: Number(row.users),
    });
  }

  return {
    totalRegistered,
    dau,
    wau,
    mau,
    onlineNow: presence.totalOnline,
    studyingNow: presence.totalStudying,
    pausedNow: presence.totalPaused,
    completedToday: Number(completedTodayRow.c),
    verifiedMinutesToday: Math.round(Number(completedTodayRow.secs) / 60),
    newRegistrationsToday: newToday,
    returningLearners,
    dormantLearners: dormant,
    openReports,
    flaggedSessions,
    lifecycleBreakdown: {
      new: (db.prepare('SELECT COUNT(*) as c FROM users WHERE created_at >= ?').get(weekAgoIso) as { c: number }).c,
      activated,
      returning: returningLearners,
      dormant,
      inactive,
    },
    dailyTrend,
  };
}

// =========================================================================
// LEARNER AUTH & PROFILE ROUTES
// =========================================================================
app.post('/api/auth/student/register', (req, res) => {
  const { username, displayName, password, focusLabel, preferredLanguage } = req.body ?? {};
  if (!username || !displayName || !password || String(password).length < 6) {
    res.status(400).json({ error: 'Username, display name, and password (6+ chars) are required.' });
    return;
  }
  const cleanUsername = String(username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (cleanUsername.length < 3) {
    res.status(400).json({ error: 'Username must be at least 3 alphanumeric characters.' });
    return;
  }
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUsername);
  if (exists) {
    res.status(409).json({ error: 'Username is already taken.' });
    return;
  }
  const userId = `stu_${crypto.randomUUID().slice(0, 8)}`;
  const { hash, salt } = hashPassword(String(password));
  const nowIso = new Date().toISOString();

  db.prepare('INSERT INTO users (id, username, password_hash, password_salt, is_demo, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(
    userId,
    cleanUsername,
    hash,
    salt,
    nowIso
  );
  db.prepare(`
    INSERT INTO profiles (
      id, username, display_name, focus_label, preferred_language, daily_goal_minutes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 120, ?, ?)
  `).run(
    userId,
    cleanUsername,
    String(displayName).trim().slice(0, 60),
    focusLabel ? String(focusLabel).trim().slice(0, 60) : 'Independent Study',
    preferredLanguage === 'bn' ? 'bn' : 'en',
    nowIso,
    nowIso
  );

  const welcome = db.prepare("SELECT id FROM notices WHERE id = 'ntc_welcome'").get();
  if (welcome) {
    db.prepare('INSERT OR IGNORE INTO notice_deliveries (notice_id, user_id, status, delivered_at) VALUES (?, ?, ?, ?)').run(
      'ntc_welcome',
      userId,
      'pending',
      nowIso
    );
  }

  const profile = getProfileById(userId);
  const token = signToken({ sub: userId, kind: 'student' });
  res.status(201).json({ token, profile });
});

app.post('/api/auth/student/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }
  const clean = String(username).trim().toLowerCase();
  const user = db.prepare('SELECT id, password_hash, password_salt FROM users WHERE username = ?').get(clean) as
    | { id: string; password_hash: string | null; password_salt: string | null }
    | undefined;
  if (!user || !user.password_hash || !user.password_salt || !verifyPassword(String(password), user.password_hash, user.password_salt)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }
  const profile = getProfileById(user.id);
  const token = signToken({ sub: user.id, kind: 'student' });
  res.json({ token, profile });
});

app.get('/api/profile', requireStudent, (req: AuthedRequest, res) => {
  const profile = getProfileById(req.auth!.sub);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  res.json({ profile });
});

app.patch('/api/profile', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const body = req.body ?? {};
  const current = getProfileById(userId);
  if (!current) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  const nowIso = new Date().toISOString();
  db.prepare(`
    UPDATE profiles SET
      display_name = ?,
      focus_label = ?,
      preferred_language = ?,
      profile_visibility = ?,
      daily_goal_minutes = ?,
      share_subject_in_presence = ?,
      ai_nudges_enabled = ?,
      focus_dnd_preferred = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    body.displayName ? String(body.displayName).trim().slice(0, 60) : current.displayName,
    body.focusLabel !== undefined ? String(body.focusLabel).trim().slice(0, 60) || 'Independent Study' : current.focusLabel,
    body.preferredLanguage === 'bn' || body.preferredLanguage === 'en' ? body.preferredLanguage : current.preferredLanguage,
    ['private', 'cohort'].includes(body.profileVisibility) ? body.profileVisibility : current.profileVisibility,
    typeof body.dailyGoalMinutes === 'number' ? Math.min(480, Math.max(15, body.dailyGoalMinutes)) : current.dailyGoalMinutes,
    typeof body.shareSubjectInPresence === 'boolean' ? Number(body.shareSubjectInPresence) : Number(current.shareSubjectInPresence),
    typeof body.aiNudgesEnabled === 'boolean' ? Number(body.aiNudgesEnabled) : Number(current.aiNudgesEnabled),
    typeof body.focusDndPreferred === 'boolean' ? Number(body.focusDndPreferred) : Number(current.focusDndPreferred),
    nowIso,
    userId
  );

  res.json({ profile: getProfileById(userId) });
});

app.get('/api/profile/export', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const profile = getProfileById(userId);
  const sessions = db.prepare('SELECT * FROM study_sessions WHERE user_id = ? ORDER BY started_at DESC').all(userId);
  const tasks = db.prepare('SELECT * FROM study_tasks WHERE user_id = ? ORDER BY due_date DESC').all(userId);
  db.prepare('INSERT INTO account_requests (id, user_id, request_type, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
    `req_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    'export',
    'completed',
    new Date().toISOString()
  );
  res.json({ exportedAt: new Date().toISOString(), profile, sessions, tasks });
});

app.post('/api/profile/delete-request', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  db.prepare('INSERT INTO account_requests (id, user_id, request_type, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
    `req_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    'deletion',
    'queued',
    new Date().toISOString()
  );
  res.json({ ok: true, status: 'queued' });
});

// =========================================================================
// FOCUS AREAS, STUDY METHODS, FLASHCARDS & PERSONAL TASKS
// =========================================================================
app.get('/api/curriculum', requireStudent, (_req: AuthedRequest, res) => {
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  res.json({
    subjects: subjects.map((s) => ({
      id: String(s.id),
      code: String(s.code),
      nameBn: String(s.name_bn),
      nameEn: String(s.name_en),
    })),
  });
});

app.get('/api/methods', (_req, res) => {
  const rows = db.prepare('SELECT * FROM study_methods ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  const methods = rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    titleBn: String(r.title_bn),
    titleEn: String(r.title_en),
    summaryBn: String(r.summary_bn),
    summaryEn: String(r.summary_en),
    whenToUseBn: String(r.when_to_use_bn),
    whenToUseEn: String(r.when_to_use_en),
    stepsBn: JSON.parse(String(r.steps_json_bn)) as string[],
    stepsEn: JSON.parse(String(r.steps_json_en)) as string[],
    exampleBn: String(r.example_bn),
    exampleEn: String(r.example_en),
    tryActivityBn: String(r.try_activity_bn),
    tryActivityEn: String(r.try_activity_en),
    reflectionBn: String(r.reflection_bn),
    reflectionEn: String(r.reflection_en),
    evidenceNote: String(r.evidence_note),
  }));
  res.json({ methods });
});

app.get('/api/flashcards', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const rows = db.prepare(`
    SELECT f.id, f.deck_id, f.front_content, f.back_content,
           d.title as deck_title, d.subject_id,
           s.name_bn as subject_name_bn, s.name_en as subject_name_en,
           fr.interval_days, fr.ease_factor, fr.repetitions, fr.next_review_at, fr.last_rating
    FROM flashcards f
    JOIN flashcard_decks d ON d.id = f.deck_id
    JOIN subjects s ON s.id = d.subject_id
    LEFT JOIN flashcard_reviews fr ON fr.flashcard_id = f.id AND fr.user_id = ?
    WHERE d.is_system = 1 OR d.owner_id = ?
    ORDER BY COALESCE(fr.next_review_at, '1970-01-01') ASC, f.created_at DESC
  `).all(userId, userId) as Array<Record<string, unknown>>;

  const nowIso = new Date().toISOString();
  const cards = rows.map((r) => ({
    id: String(r.id),
    deckId: String(r.deck_id),
    deckTitle: String(r.deck_title),
    subjectId: String(r.subject_id),
    subjectNameBn: String(r.subject_name_bn),
    subjectNameEn: String(r.subject_name_en),
    frontContent: String(r.front_content),
    backContent: String(r.back_content),
    intervalDays: r.interval_days ? Number(r.interval_days) : 0,
    easeFactor: r.ease_factor ? Number(r.ease_factor) : 2.5,
    repetitions: r.repetitions ? Number(r.repetitions) : 0,
    nextReviewAt: r.next_review_at ? String(r.next_review_at) : nowIso,
    lastRating: r.last_rating ? (String(r.last_rating) as 'again' | 'hard' | 'good' | 'easy') : null,
  }));

  res.json({ cards });
});

app.post('/api/flashcards', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { subjectId, frontContent, backContent } = req.body ?? {};
  if (!subjectId || !frontContent || !backContent) {
    res.status(400).json({ error: 'Focus area, front, and back content are required.' });
    return;
  }
  const nowIso = new Date().toISOString();
  const deckId = `deck_usr_${userId}_${String(subjectId)}`;
  const existingDeck = db.prepare('SELECT id FROM flashcard_decks WHERE id = ?').get(deckId);
  if (!existingDeck) {
    const sub = db.prepare('SELECT name_en FROM subjects WHERE id = ?').get(String(subjectId)) as { name_en: string } | undefined;
    db.prepare('INSERT INTO flashcard_decks (id, owner_id, title, subject_id, is_system, created_at) VALUES (?, ?, ?, ?, 0, ?)').run(
      deckId,
      userId,
      `My Deck — ${sub?.name_en || subjectId}`,
      String(subjectId),
      nowIso
    );
  }
  const cardId = `fc_${crypto.randomUUID().slice(0, 8)}`;
  db.prepare('INSERT INTO flashcards (id, deck_id, front_content, back_content, created_at) VALUES (?, ?, ?, ?, ?)').run(
    cardId,
    deckId,
    String(frontContent).trim(),
    String(backContent).trim(),
    nowIso
  );
  res.status(201).json({ id: cardId });
});

app.post('/api/flashcards/review', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { flashcardId, rating } = req.body ?? {};
  if (!flashcardId || !['again', 'hard', 'good', 'easy'].includes(rating)) {
    res.status(400).json({ error: 'Valid flashcardId and rating (again/hard/good/easy) are required.' });
    return;
  }
  const prev = db.prepare('SELECT interval_days, ease_factor, repetitions FROM flashcard_reviews WHERE user_id = ? AND flashcard_id = ?').get(
    userId,
    String(flashcardId)
  ) as { interval_days: number; ease_factor: number; repetitions: number } | undefined;

  let reps = prev?.repetitions ?? 0;
  let ease = prev?.ease_factor ?? 2.5;
  let intervalDays = prev?.interval_days ?? 0;

  if (rating === 'again') {
    reps = 0;
    intervalDays = 0;
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === 'hard') {
    reps += 1;
    intervalDays = Math.max(1, Math.round((intervalDays || 1) * 1.2));
    ease = Math.max(1.3, ease - 0.15);
  } else if (rating === 'good') {
    reps += 1;
    intervalDays = reps === 1 ? 1 : reps === 2 ? 4 : Math.round(intervalDays * ease);
  } else {
    reps += 1;
    ease = Math.min(2.8, ease + 0.1);
    intervalDays = reps === 1 ? 3 : Math.round((intervalDays || 2) * ease * 1.3);
  }

  const nextReviewAt = new Date(Date.now() + (intervalDays === 0 ? 600_000 : intervalDays * 86400_000)).toISOString();
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO flashcard_reviews (user_id, flashcard_id, interval_days, ease_factor, repetitions, next_review_at, last_rating, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, flashcard_id) DO UPDATE SET
      interval_days = excluded.interval_days,
      ease_factor = excluded.ease_factor,
      repetitions = excluded.repetitions,
      next_review_at = excluded.next_review_at,
      last_rating = excluded.last_rating,
      updated_at = excluded.updated_at
  `).run(userId, String(flashcardId), intervalDays, ease, reps, nextReviewAt, rating, nowIso);

  res.json({ nextReviewAt, intervalDays });
});

app.get('/api/tasks', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const rows = db.prepare(`
    SELECT t.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_tasks t
    LEFT JOIN subjects s ON s.id = t.subject_id
    WHERE t.user_id = ?
    ORDER BY t.status ASC, t.due_date ASC, t.created_at DESC
  `).all(userId) as Array<Record<string, unknown>>;

  res.json({
    tasks: rows.map((r) => ({
      id: String(r.id),
      subjectId: r.subject_id ? String(r.subject_id) : null,
      subjectNameBn: r.subject_name_bn ? String(r.subject_name_bn) : undefined,
      subjectNameEn: r.subject_name_en ? String(r.subject_name_en) : undefined,
      title: String(r.title),
      dueDate: String(r.due_date),
      plannedMinutes: Number(r.planned_minutes),
      status: String(r.status) as 'pending' | 'completed',
      completedAt: r.completed_at ? String(r.completed_at) : null,
    })),
  });
});

app.post('/api/tasks', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { subjectId, title, dueDate, plannedMinutes } = req.body ?? {};
  if (!title || !String(title).trim()) {
    res.status(400).json({ error: 'Task title is required.' });
    return;
  }
  const id = `tsk_${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO study_tasks (id, user_id, subject_id, title, due_date, planned_minutes, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
  `).run(
    id,
    userId,
    subjectId ? String(subjectId) : null,
    String(title).trim().slice(0, 140),
    dueDate ? String(dueDate) : nowIso.slice(0, 10),
    Math.min(240, Math.max(5, Number(plannedMinutes) || 25)),
    nowIso
  );
  res.status(201).json({ id });
});

app.patch('/api/tasks/:id', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const existing = db.prepare('SELECT * FROM study_tasks WHERE id = ? AND user_id = ?').get(req.params.id, userId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  const { status, title, plannedMinutes } = req.body ?? {};
  const nextStatus = status === 'pending' || status === 'completed' ? status : String(existing.status);
  const nextTitle =
    typeof title === 'string' && title.trim().length > 0 ? title.trim().slice(0, 140) : String(existing.title);
  const nextMinutes =
    typeof plannedMinutes === 'number' ? Math.min(240, Math.max(5, Math.round(plannedMinutes))) : Number(existing.planned_minutes);
  const completedAt =
    nextStatus === 'completed'
      ? existing.completed_at
        ? String(existing.completed_at)
        : new Date().toISOString()
      : null;

  db.prepare('UPDATE study_tasks SET status = ?, title = ?, planned_minutes = ?, completed_at = ? WHERE id = ? AND user_id = ?').run(
    nextStatus,
    nextTitle,
    nextMinutes,
    completedAt,
    req.params.id,
    userId
  );
  res.json({ ok: true });
});

app.delete('/api/tasks/:id', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  db.prepare('DELETE FROM study_tasks WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  res.json({ ok: true });
});

// =========================================================================
// STUDY ENGINE & CALM PRESENCE ROUTES
// =========================================================================
function mapSessionRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    subjectId: r.subject_id ? String(r.subject_id) : null,
    subjectNameBn: r.subject_name_bn ? String(r.subject_name_bn) : undefined,
    subjectNameEn: r.subject_name_en ? String(r.subject_name_en) : undefined,
    topicNote: r.topic_note ? String(r.topic_note) : null,
    studyMode: String(r.study_mode),
    status: String(r.status),
    startedAt: String(r.started_at),
    plannedDurationSeconds: Number(r.planned_duration_seconds),
    plannedEndAt: String(r.planned_end_at),
    endedAt: r.ended_at ? String(r.ended_at) : null,
    verifiedDurationSeconds: Number(r.verified_duration_seconds),
    clientElapsedSeconds: Number(r.client_elapsed_seconds),
    verificationStatus: String(r.verification_status),
    focusModeUsed: Boolean(r.focus_mode_used),
    dndActive: Boolean(r.dnd_active),
    cycleCount: Number(r.cycle_count),
    lastEventAt: String(r.last_event_at),
  };
}

app.get('/api/study/active', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const row = db.prepare(`
    SELECT ss.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.user_id = ? AND ss.status IN ('active', 'paused', 'break')
    ORDER BY ss.started_at DESC LIMIT 1
  `).get(userId) as Record<string, unknown> | undefined;

  res.json({ session: row ? mapSessionRow(row) : null });
});

app.post('/api/study/start', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { subjectId, topicNote, studyMode, plannedDurationSeconds, focusModeUsed, dndActive } = req.body ?? {};

  const existing = db.prepare(`
    SELECT id FROM study_sessions WHERE user_id = ? AND status IN ('active', 'paused', 'break') LIMIT 1
  `).get(userId) as { id: string } | undefined;

  if (existing) {
    res.status(409).json({ error: 'An active focus session is already running.', existingSessionId: existing.id });
    return;
  }

  const durationSecs = Math.min(14400, Math.max(300, Number(plannedDurationSeconds) || 1500));
  const now = new Date();
  const nowIso = now.toISOString();
  const plannedEndIso = new Date(now.getTime() + durationSecs * 1000).toISOString();
  const sessionId = `ses_${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(`
    INSERT INTO study_sessions (
      id, user_id, subject_id, topic_note, study_mode, status,
      started_at, planned_duration_seconds, planned_end_at,
      verified_duration_seconds, client_elapsed_seconds, verification_status,
      focus_mode_used, dnd_active, cycle_count, last_event_at, created_at
    ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, 0, 0, 'pending', ?, ?, 1, ?, ?)
  `).run(
    sessionId,
    userId,
    subjectId ? String(subjectId) : null,
    topicNote ? String(topicNote).trim().slice(0, 120) : null,
    String(studyMode || 'pomodoro_25_5'),
    nowIso,
    durationSecs,
    plannedEndIso,
    Number(Boolean(focusModeUsed)),
    Number(Boolean(dndActive)),
    nowIso,
    nowIso
  );

  db.prepare(`
    INSERT INTO session_events (id, session_id, user_id, event_type, event_at, source, idempotency_key, payload_json)
    VALUES (?, ?, ?, 'start', ?, 'client', ?, ?)
  `).run(
    `ev_${crypto.randomUUID().slice(0, 8)}`,
    sessionId,
    userId,
    nowIso,
    `start_${sessionId}`,
    JSON.stringify({ studyMode, durationSecs })
  );

  const profile = getProfileById(userId);
  const expiresAt = new Date(now.getTime() + 120_000).toISOString();
  db.prepare(`
    INSERT INTO user_presence (user_id, session_id, presence_status, subject_id, share_subject, last_heartbeat_at, expires_at)
    VALUES (?, ?, 'studying', ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      session_id = excluded.session_id,
      presence_status = 'studying',
      subject_id = excluded.subject_id,
      share_subject = excluded.share_subject,
      last_heartbeat_at = excluded.last_heartbeat_at,
      expires_at = excluded.expires_at
  `).run(
    userId,
    sessionId,
    subjectId ? String(subjectId) : null,
    Number(profile?.shareSubjectInPresence ?? true),
    nowIso,
    expiresAt
  );

  broadcastRealtime('presence:update', computePresenceAggregate());
  broadcastRealtime('admin:live_sessions', computeAdminLiveSessions());

  const created = db.prepare(`
    SELECT ss.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.id = ?
  `).get(sessionId) as Record<string, unknown>;

  res.status(201).json({ session: mapSessionRow(created) });
});

app.post('/api/study/transition', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { sessionId, action, clientElapsedSeconds, idempotencyKey, dndActive } = req.body ?? {};
  const session = db.prepare('SELECT * FROM study_sessions WHERE id = ? AND user_id = ?').get(String(sessionId), userId) as
    | Record<string, unknown>
    | undefined;

  if (!session) {
    res.status(404).json({ error: 'Study session not found.' });
    return;
  }

  if (idempotencyKey) {
    const dup = db.prepare('SELECT id FROM session_events WHERE idempotency_key = ?').get(String(idempotencyKey));
    if (dup) {
      res.json({ session: mapSessionRow(session), deduplicated: true });
      return;
    }
  }

  const statusMap: Record<string, string> = {
    pause: 'paused',
    resume: 'active',
    start_break: 'break',
    end_break: 'active',
    interrupt: 'interrupted',
  };
  const nextStatus = statusMap[String(action)];
  if (!nextStatus) {
    res.status(400).json({ error: 'Invalid transition action.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const elapsed = Math.max(Number(session.client_elapsed_seconds || 0), Math.round(Number(clientElapsedSeconds) || 0));
  const nextCycleCount = action === 'end_break' ? Number(session.cycle_count) + 1 : Number(session.cycle_count);

  db.prepare(`
    UPDATE study_sessions SET
      status = ?,
      client_elapsed_seconds = ?,
      cycle_count = ?,
      dnd_active = COALESCE(?, dnd_active),
      last_event_at = ?
    WHERE id = ?
  `).run(nextStatus, elapsed, nextCycleCount, typeof dndActive === 'boolean' ? Number(dndActive) : null, nowIso, String(sessionId));

  db.prepare(`
    INSERT INTO session_events (id, session_id, user_id, event_type, event_at, source, idempotency_key, payload_json)
    VALUES (?, ?, ?, ?, ?, 'client', ?, ?)
  `).run(
    `ev_${crypto.randomUUID().slice(0, 8)}`,
    String(sessionId),
    userId,
    String(action),
    nowIso,
    idempotencyKey ? String(idempotencyKey) : null,
    JSON.stringify({ elapsed })
  );

  const presenceStatus: PresenceStatus =
    nextStatus === 'paused' ? 'paused' : nextStatus === 'break' ? 'break' : nextStatus === 'active' ? 'studying' : 'offline';
  db.prepare('UPDATE user_presence SET presence_status = ?, last_heartbeat_at = ? WHERE user_id = ?').run(
    presenceStatus,
    nowIso,
    userId
  );

  broadcastRealtime('presence:update', computePresenceAggregate());
  broadcastRealtime('admin:live_sessions', computeAdminLiveSessions());

  const updated = db.prepare(`
    SELECT ss.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.id = ?
  `).get(String(sessionId)) as Record<string, unknown>;

  res.json({ session: mapSessionRow(updated) });
});

app.post('/api/study/complete', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { sessionId, clientElapsedSeconds, idempotencyKey } = req.body ?? {};
  const session = db.prepare('SELECT * FROM study_sessions WHERE id = ? AND user_id = ?').get(String(sessionId), userId) as
    | Record<string, unknown>
    | undefined;

  if (!session) {
    res.status(404).json({ error: 'Study session not found.' });
    return;
  }

  if (session.status === 'completed' || (idempotencyKey && db.prepare('SELECT id FROM session_events WHERE idempotency_key = ?').get(String(idempotencyKey)))) {
    res.json({ session: mapSessionRow(session), deduplicated: true });
    return;
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const startedMs = new Date(String(session.started_at)).getTime();
  const wallClockSecs = Math.max(0, Math.round((now.getTime() - startedMs) / 1000));
  const clientSecs = Math.max(0, Math.round(Number(clientElapsedSeconds) || 0));

  const maxAllowed = wallClockSecs + 30;
  let verifiedSecs = Math.min(clientSecs, maxAllowed);
  let verificationStatus: 'verified' | 'flagged_for_review' = 'verified';

  if (clientSecs > maxAllowed + 300 || verifiedSecs > 14400) {
    verificationStatus = 'flagged_for_review';
    verifiedSecs = Math.min(wallClockSecs, 14400);
    db.prepare(`
      INSERT INTO session_integrity_checks (id, session_id, check_type, risk_level, reason_code, review_status, created_at)
      VALUES (?, ?, 'duration_discrepancy', 'medium', 'CLIENT_WALL_MISMATCH', 'pending', ?)
    `).run(`chk_${crypto.randomUUID().slice(0, 8)}`, String(sessionId), nowIso);
  }

  db.prepare(`
    UPDATE study_sessions SET
      status = 'completed',
      ended_at = ?,
      client_elapsed_seconds = ?,
      verified_duration_seconds = ?,
      verification_status = ?,
      last_event_at = ?
    WHERE id = ?
  `).run(nowIso, clientSecs, verifiedSecs, verificationStatus, nowIso, String(sessionId));

  db.prepare(`
    INSERT INTO session_events (id, session_id, user_id, event_type, event_at, source, idempotency_key, payload_json)
    VALUES (?, ?, ?, 'complete', ?, 'server', ?, ?)
  `).run(
    `ev_${crypto.randomUUID().slice(0, 8)}`,
    String(sessionId),
    userId,
    nowIso,
    idempotencyKey ? String(idempotencyKey) : `complete_${sessionId}`,
    JSON.stringify({ clientSecs, verifiedSecs, wallClockSecs })
  );

  db.prepare("UPDATE user_presence SET presence_status = 'completed', session_id = NULL, last_heartbeat_at = ? WHERE user_id = ?").run(
    nowIso,
    userId
  );

  broadcastRealtime('presence:update', computePresenceAggregate());
  broadcastRealtime('admin:live_sessions', computeAdminLiveSessions());

  const updated = db.prepare(`
    SELECT ss.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.id = ?
  `).get(String(sessionId)) as Record<string, unknown>;

  res.json({ session: mapSessionRow(updated) });
});

app.get('/api/study/history', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const rows = db.prepare(`
    SELECT ss.*, s.name_bn as subject_name_bn, s.name_en as subject_name_en
    FROM study_sessions ss
    LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.user_id = ?
    ORDER BY ss.started_at DESC
    LIMIT 30
  `).all(userId) as Array<Record<string, unknown>>;
  res.json({ sessions: rows.map(mapSessionRow) });
});

app.post('/api/presence/heartbeat', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { sessionId, status, subjectId, elapsedSeconds } = req.body ?? {};
  const profile = getProfileById(userId);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + 120_000).toISOString();

  db.prepare(`
    INSERT INTO user_presence (user_id, session_id, presence_status, subject_id, share_subject, last_heartbeat_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      session_id = excluded.session_id,
      presence_status = excluded.presence_status,
      subject_id = excluded.subject_id,
      share_subject = excluded.share_subject,
      last_heartbeat_at = excluded.last_heartbeat_at,
      expires_at = excluded.expires_at
  `).run(
    userId,
    sessionId ? String(sessionId) : null,
    ['studying', 'paused', 'break', 'completed', 'offline'].includes(status) ? status : 'studying',
    subjectId ? String(subjectId) : null,
    Number(profile?.shareSubjectInPresence ?? true),
    nowIso,
    expiresAt
  );

  if (sessionId) {
    db.prepare('UPDATE study_sessions SET client_elapsed_seconds = MAX(client_elapsed_seconds, ?), last_event_at = ? WHERE id = ? AND user_id = ?').run(
      Math.max(0, Math.round(Number(elapsedSeconds) || 0)),
      nowIso,
      String(sessionId),
      userId
    );
  }

  const aggregate = computePresenceAggregate();
  broadcastRealtime('presence:update', aggregate);
  broadcastRealtime('admin:live_sessions', computeAdminLiveSessions());
  res.json({ aggregate });
});

app.get('/api/presence/aggregate', (_req, res) => {
  res.json({ aggregate: computePresenceAggregate() });
});

// =========================================================================
// PERSONAL PROGRESS ANALYTICS (ZERO PEER COMPARISON)
// =========================================================================
app.get('/api/analytics/summary', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const todayRow = db.prepare(`
    SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs, COUNT(*) as cnt
    FROM study_sessions WHERE user_id = ? AND status = 'completed' AND substr(started_at, 1, 10) = ?
  `).get(userId, todayStr) as { secs: number; cnt: number };

  const weekData: Array<{ day: string; minutes: number }> = [];
  let weekMinutes = 0;
  for (let i = 6; i >= 0; i--) {
    const dStr = new Date(now.getTime() - i * 86400_000).toISOString().slice(0, 10);
    const r = db.prepare(`
      SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs
      FROM study_sessions WHERE user_id = ? AND status = 'completed' AND substr(started_at, 1, 10) = ?
    `).get(userId, dStr) as { secs: number };
    const mins = Math.round(Number(r.secs) / 60);
    weekMinutes += mins;
    weekData.push({ day: dStr.slice(5), minutes: mins });
  }

  const totalRow = db.prepare(`
    SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs
    FROM study_sessions WHERE user_id = ? AND status = 'completed'
  `).get(userId) as { secs: number };

  let streak = 0;
  for (let i = 0; i < 30; i++) {
    const dStr = new Date(now.getTime() - i * 86400_000).toISOString().slice(0, 10);
    const c = (db.prepare(`
      SELECT COUNT(*) as c FROM study_sessions WHERE user_id = ? AND status = 'completed' AND substr(started_at, 1, 10) = ?
    `).get(userId, dStr) as { c: number }).c;
    if (c > 0) streak++;
    else if (i > 0) break;
  }

  const subjectBreakdown = db.prepare(`
    SELECT s.name_bn, s.name_en, COALESCE(SUM(ss.verified_duration_seconds), 0) as secs
    FROM study_sessions ss
    JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.user_id = ? AND ss.status = 'completed'
    GROUP BY s.id
    ORDER BY secs DESC
  `).all(userId) as Array<{ name_bn: string; name_en: string; secs: number }>;

  const dueCards = (db.prepare(`
    SELECT COUNT(*) as c FROM flashcards f
    JOIN flashcard_decks d ON d.id = f.deck_id
    LEFT JOIN flashcard_reviews fr ON fr.flashcard_id = f.id AND fr.user_id = ?
    WHERE (d.is_system = 1 OR d.owner_id = ?) AND (fr.next_review_at IS NULL OR fr.next_review_at <= ?)
  `).get(userId, userId, now.toISOString()) as { c: number }).c;

  res.json({
    todayMinutes: Math.round(Number(todayRow.secs) / 60),
    weekMinutes,
    totalMinutes: Math.round(Number(totalRow.secs) / 60),
    todaySessions: Number(todayRow.cnt),
    streakDays: streak,
    dueFlashcards: dueCards,
    weeklySeries: weekData,
    subjectBreakdown: subjectBreakdown.map((r) => ({
      nameBn: r.name_bn,
      nameEn: r.name_en,
      minutes: Math.round(Number(r.secs) / 60),
    })),
  });
});

// =========================================================================
// NOTICES, REPORTS & AI FOCUS COACH
// =========================================================================
app.get('/api/notices', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const rows = db.prepare(`
    SELECT n.*, nd.status as user_status
    FROM notices n
    LEFT JOIN notice_deliveries nd ON nd.notice_id = n.id AND nd.user_id = ?
    WHERE n.target_scope = 'all'
       OR (n.target_scope = 'user' AND n.target_user_id = ?)
    ORDER BY n.created_at DESC
    LIMIT 20
  `).all(userId, userId) as Array<Record<string, unknown>>;

  res.json({
    notices: rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      body: String(r.body),
      language: String(r.language),
      noticeType: String(r.notice_type),
      priority: String(r.priority),
      targetScope: String(r.target_scope),
      createdBy: String(r.created_by),
      createdAt: String(r.created_at),
      userStatus: r.user_status ? String(r.user_status) : 'pending',
    })),
  });
});

app.post('/api/notices/:id/ack', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const status = req.body?.status === 'dismissed' ? 'dismissed' : 'opened';
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO notice_deliveries (notice_id, user_id, status, delivered_at, opened_at, dismissed_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(notice_id, user_id) DO UPDATE SET
      status = excluded.status,
      opened_at = COALESCE(notice_deliveries.opened_at, excluded.opened_at),
      dismissed_at = COALESCE(excluded.dismissed_at, notice_deliveries.dismissed_at)
  `).run(
    req.params.id,
    userId,
    status,
    nowIso,
    status === 'opened' ? nowIso : null,
    status === 'dismissed' ? nowIso : null
  );
  res.json({ ok: true });
});

app.post('/api/reports', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const { targetType, targetId, reason, description } = req.body ?? {};
  if (!targetType || !targetId || !reason) {
    res.status(400).json({ error: 'targetType, targetId, and reason are required.' });
    return;
  }
  const id = `rep_${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(`
    INSERT INTO user_reports (id, reporter_id, target_type, target_id, reason, description, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(id, userId, String(targetType), String(targetId), String(reason), String(description || ''), new Date().toISOString());
  res.status(201).json({ id });
});

app.get('/api/ai/nudges', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const rows = db.prepare(`
    SELECT * FROM ai_nudge_events WHERE user_id = ? AND dismissed = 0 ORDER BY created_at DESC LIMIT 10
  `).all(userId) as Array<Record<string, unknown>>;

  res.json({
    nudges: rows.map((r) => ({
      id: String(r.id),
      ruleKey: String(r.rule_key),
      title: String(r.title),
      message: String(r.message),
      suggestedAction: String(r.suggested_action),
      language: String(r.language),
      isAiGenerated: Boolean(r.is_ai_generated),
      dismissed: Boolean(r.dismissed),
      reported: Boolean(r.reported),
      createdAt: String(r.created_at),
    })),
  });
});

app.post('/api/ai/nudges/evaluate', requireStudent, async (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const profile = getProfileById(userId);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  if (!profile.aiNudgesEnabled) {
    res.json({ triggered: false, reason: 'AI nudges are disabled in your preferences.' });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyCount = (db.prepare(`
    SELECT COUNT(*) as c FROM ai_nudge_events WHERE user_id = ? AND substr(created_at, 1, 10) = ?
  `).get(userId, todayStr) as { c: number }).c;

  if (dailyCount >= 5) {
    res.json({ triggered: false, reason: 'Daily AI nudge frequency cap (5/day) reached.' });
    return;
  }

  const { eventType, pauseCount, elapsedMinutes, dueCardsCount, subjectName, sessionId } = req.body ?? {};
  const validEvents: StudyRuleKey[] = [
    'repeated_pauses',
    'session_interrupted',
    'planned_end_near',
    'revision_due',
    'goal_completed',
    'long_uninterrupted_session',
  ];
  if (!validEvents.includes(eventType)) {
    res.status(400).json({ error: 'Invalid study eventType.' });
    return;
  }

  const ruleResult = evaluateStudyRule({
    eventType,
    pauseCount: Number(pauseCount),
    elapsedMinutes: Number(elapsedMinutes),
    dueCardsCount: Number(dueCardsCount),
    goalCompleted: true,
  });

  if (!ruleResult.triggered) {
    res.json({ triggered: false, reason: 'Threshold not met.' });
    return;
  }

  try {
    const generated = await generateCoachNotice({
      ruleKey: ruleResult.ruleKey,
      language: profile.preferredLanguage,
      displayName: profile.displayName,
      subjectName: subjectName ? String(subjectName) : undefined,
      elapsedMinutes: typeof elapsedMinutes === 'number' ? elapsedMinutes : undefined,
      dueCardsCount: typeof dueCardsCount === 'number' ? dueCardsCount : undefined,
    });

    const id = `ndg_${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO ai_nudge_events (id, user_id, session_id, rule_key, title, message, suggested_action, language, is_ai_generated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      id,
      userId,
      sessionId ? String(sessionId) : null,
      ruleResult.ruleKey,
      generated.title,
      generated.message,
      generated.suggestedAction,
      profile.preferredLanguage,
      nowIso
    );

    res.status(201).json({
      triggered: true,
      nudge: {
        id,
        ruleKey: ruleResult.ruleKey,
        title: generated.title,
        message: generated.message,
        suggestedAction: generated.suggestedAction,
        language: profile.preferredLanguage,
        isAiGenerated: true,
        dismissed: false,
        reported: false,
        createdAt: nowIso,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI Coach failed to generate nudge.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/nudges/:id/dismiss', requireStudent, (req: AuthedRequest, res) => {
  db.prepare('UPDATE ai_nudge_events SET dismissed = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.auth!.sub);
  res.json({ ok: true });
});

app.post('/api/ai/nudges/:id/report', requireStudent, (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const reason = String(req.body?.reason || 'Inappropriate or unhelpful AI notice');
  db.prepare('UPDATE ai_nudge_events SET reported = 1, dismissed = 1, report_reason = ? WHERE id = ? AND user_id = ?').run(
    reason,
    req.params.id,
    userId
  );
  db.prepare(`
    INSERT INTO user_reports (id, reporter_id, target_type, target_id, reason, description, status, created_at)
    VALUES (?, ?, 'ai_nudge', ?, 'AI Notice Feedback', ?, 'open', ?)
  `).run(`rep_${crypto.randomUUID().slice(0, 8)}`, userId, req.params.id, reason, new Date().toISOString());
  res.json({ ok: true });
});

app.post('/api/ai/coach/ask', requireStudent, async (req: AuthedRequest, res) => {
  const userId = req.auth!.sub;
  const profile = getProfileById(userId);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  const { question, subjectName } = req.body ?? {};
  if (!question || String(question).trim().length < 3) {
    res.status(400).json({ error: 'Please write a study question (3+ characters).' });
    return;
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySecs = (db.prepare(`
    SELECT COALESCE(SUM(verified_duration_seconds), 0) as secs
    FROM study_sessions WHERE user_id = ? AND status = 'completed' AND substr(started_at, 1, 10) = ?
  `).get(userId, todayStr) as { secs: number }).secs;

  try {
    const result = await askStudyCoach({
      question: String(question).trim(),
      language: profile.preferredLanguage,
      focusLabel: profile.focusLabel,
      subjectName: subjectName ? String(subjectName) : undefined,
      recentMinutesToday: Math.round(todaySecs / 60),
    });
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI Focus Coach error.';
    res.status(502).json({ error: message });
  }
});

// =========================================================================
// ADMIN CONTROL CENTRE AUTH & OPERATIONS
// =========================================================================
function isEnvAdminConfigured(): boolean {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  return Boolean(envPass && envPass.length > 0 && envPass !== 'MY_ADMIN_PASSCODE');
}

app.get('/api/admin/auth/status', (_req, res) => {
  if (isEnvAdminConfigured()) {
    res.json({ setupRequired: false, mode: 'env' });
    return;
  }
  const claimed = db.prepare('SELECT id FROM admin_credentials LIMIT 1').get();
  res.json({ setupRequired: !claimed, mode: claimed ? 'claimed' : 'unclaimed' });
});

app.post('/api/admin/auth/claim', (req, res) => {
  if (isEnvAdminConfigured()) {
    res.status(403).json({ error: 'ADMIN_PASSCODE is configured via environment; claiming is locked.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM admin_credentials LIMIT 1').get();
  if (existing) {
    res.status(409).json({ error: 'Admin passcode has already been claimed. Please sign in.' });
    return;
  }
  const { passcode, actorName, role } = req.body ?? {};
  if (!passcode || String(passcode).trim().length < 6) {
    res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
    return;
  }
  const cleanRole: AdminRole = ['super_admin', 'admin', 'moderator', 'analyst'].includes(role) ? role : 'super_admin';
  const cleanActor = String(actorName || 'Lead Administrator').trim().slice(0, 50);
  const { hash, salt } = hashPassword(String(passcode).trim());
  const nowIso = new Date().toISOString();

  const result = db.prepare(`
    INSERT INTO admin_credentials (id, passcode_hash, passcode_salt, claimed_at)
    SELECT 'primary', ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM admin_credentials)
  `).run(hash, salt, nowIso);

  if (result.changes === 0) {
    res.status(409).json({ error: 'Admin passcode was already claimed.' });
    return;
  }

  writeAuditLog(cleanActor, cleanRole, 'admin.passcode.claim', 'system', 'primary', 'Initial admin passcode claimed.');
  const token = signToken({ sub: 'admin_primary', kind: 'admin', role: cleanRole, actorName: cleanActor });
  res.status(201).json({ token, role: cleanRole, actorName: cleanActor });
});

app.post('/api/admin/auth/login', (req, res) => {
  const { passcode, actorName, role } = req.body ?? {};
  if (!passcode) {
    res.status(400).json({ error: 'Passcode is required.' });
    return;
  }

  let valid = false;
  if (isEnvAdminConfigured()) {
    const expected = Buffer.from(process.env.ADMIN_PASSCODE!.trim());
    const provided = Buffer.from(String(passcode).trim());
    valid = expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
  } else {
    const cred = db.prepare('SELECT passcode_hash, passcode_salt FROM admin_credentials LIMIT 1').get() as
      | { passcode_hash: string; passcode_salt: string }
      | undefined;
    if (!cred) {
      res.status(409).json({ error: 'No admin passcode claimed yet. Complete first-run setup.' });
      return;
    }
    valid = verifyPassword(String(passcode).trim(), cred.passcode_hash, cred.passcode_salt);
  }

  if (!valid) {
    res.status(401).json({ error: 'Invalid admin passcode.' });
    return;
  }

  const cleanRole: AdminRole = ['super_admin', 'admin', 'moderator', 'analyst'].includes(role) ? role : 'super_admin';
  const cleanActor = String(actorName || 'Operations Staff').trim().slice(0, 50);
  writeAuditLog(cleanActor, cleanRole, 'admin.login', 'session', cleanRole, 'Admin authenticated into Control Centre.');
  const token = signToken({ sub: 'admin_primary', kind: 'admin', role: cleanRole, actorName: cleanActor });
  res.json({ token, role: cleanRole, actorName: cleanActor });
});

app.get('/api/admin/dashboard', requireAdmin(), (_req, res) => {
  res.json({ summary: computeAdminDashboardSummary() });
});

app.get('/api/admin/live-sessions', requireAdmin(), (_req, res) => {
  res.json({ sessions: computeAdminLiveSessions() });
});

app.get('/api/admin/students', requireAdmin(), (_req, res) => {
  const rows = db.prepare(`
    SELECT p.id, p.username, p.display_name, p.focus_label, p.created_at,
           COUNT(ss.id) as session_count,
           COALESCE(SUM(ss.verified_duration_seconds), 0) as total_secs,
           MAX(ss.last_event_at) as last_activity
    FROM profiles p
    LEFT JOIN study_sessions ss ON ss.user_id = p.id
    GROUP BY p.id
    ORDER BY last_activity DESC NULLS LAST, p.created_at DESC
  `).all() as Array<Record<string, unknown>>;

  const nowMs = Date.now();
  res.json({
    students: rows.map((r) => {
      const lastAct = r.last_activity ? String(r.last_activity) : null;
      const daysSince = lastAct ? (nowMs - new Date(lastAct).getTime()) / 86400_000 : 999;
      const sessions = Number(r.session_count);
      let lifecycle: 'new' | 'activated' | 'returning' | 'dormant' | 'inactive' = 'activated';
      if (sessions === 0) lifecycle = 'new';
      else if (daysSince > 30) lifecycle = 'inactive';
      else if (daysSince > 7) lifecycle = 'dormant';
      else if (sessions >= 2) lifecycle = 'returning';

      return {
        id: String(r.id),
        username: String(r.username),
        displayName: String(r.display_name),
        focusLabel: String(r.focus_label || 'Independent Study'),
        sessionCount: sessions,
        verifiedMinutes: Math.round(Number(r.total_secs) / 60),
        lastActivity: lastAct,
        lifecycle,
      };
    }),
  });
});

app.get('/api/admin/students/:id', requireAdmin(), (req, res) => {
  const profile = getProfileById(req.params.id);
  if (!profile) {
    res.status(404).json({ error: 'Learner not found.' });
    return;
  }
  const sessions = db.prepare(`
    SELECT ss.*, s.name_en as subject_name_en, s.name_bn as subject_name_bn
    FROM study_sessions ss LEFT JOIN subjects s ON s.id = ss.subject_id
    WHERE ss.user_id = ? ORDER BY ss.started_at DESC LIMIT 20
  `).all(req.params.id) as Array<Record<string, unknown>>;
  const aiNudges = db.prepare('SELECT * FROM ai_nudge_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 10').all(req.params.id);
  const deliveries = db.prepare(`
    SELECT n.title, n.notice_type, nd.status, nd.delivered_at
    FROM notice_deliveries nd JOIN notices n ON n.id = nd.notice_id
    WHERE nd.user_id = ? ORDER BY nd.delivered_at DESC LIMIT 10
  `).all(req.params.id);

  res.json({
    profile: {
      id: profile.id,
      username: profile.username,
      displayName: profile.displayName,
      focusLabel: profile.focusLabel,
      profileVisibility: profile.profileVisibility,
      dailyGoalMinutes: profile.dailyGoalMinutes,
      createdAt: profile.createdAt,
    },
    sessions: sessions.map(mapSessionRow),
    aiNudges,
    notices: deliveries,
  });
});

app.get('/api/admin/notices', requireAdmin(), (_req, res) => {
  const rows = db.prepare(`
    SELECT n.*,
      (SELECT COUNT(*) FROM notice_deliveries nd WHERE nd.notice_id = n.id) as delivered_count,
      (SELECT COUNT(*) FROM notice_deliveries nd WHERE nd.notice_id = n.id AND nd.status = 'opened') as opened_count,
      (SELECT COUNT(*) FROM notice_deliveries nd WHERE nd.notice_id = n.id AND nd.status = 'dismissed') as dismissed_count
    FROM notices n
    ORDER BY n.created_at DESC
  `).all() as Array<Record<string, unknown>>;

  res.json({
    notices: rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      body: String(r.body),
      language: String(r.language),
      noticeType: String(r.notice_type),
      priority: String(r.priority),
      targetScope: String(r.target_scope),
      targetUserId: r.target_user_id ? String(r.target_user_id) : null,
      createdBy: String(r.created_by),
      createdAt: String(r.created_at),
      deliveredCount: Number(r.delivered_count),
      openedCount: Number(r.opened_count),
      dismissedCount: Number(r.dismissed_count),
    })),
  });
});

app.post('/api/admin/notices', requireAdmin(['super_admin', 'admin']), (req: AuthedRequest, res) => {
  const { title, body, language, noticeType, priority, targetScope, targetUserId } = req.body ?? {};
  if (!title || !body) {
    res.status(400).json({ error: 'Title and message body are required.' });
    return;
  }

  if (targetScope === 'all' && req.auth!.role !== 'super_admin') {
    res.status(403).json({ error: 'Broadcasting to all learners requires Super Admin role.' });
    return;
  }

  const noticeId = `ntc_${crypto.randomUUID().slice(0, 8)}`;
  const nowIso = new Date().toISOString();
  const actorName = req.auth!.actorName || 'Admin';

  db.prepare(`
    INSERT INTO notices (id, title, body, language, notice_type, priority, target_scope, target_user_id, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    noticeId,
    String(title).trim(),
    String(body).trim(),
    language === 'bn' ? 'bn' : 'en',
    String(noticeType || 'announcement'),
    ['normal', 'important', 'urgent'].includes(priority) ? priority : 'normal',
    ['all', 'user'].includes(targetScope) ? targetScope : 'all',
    targetUserId ? String(targetUserId) : null,
    actorName,
    nowIso
  );

  let targetUsers: Array<{ id: string }> = [];
  if (targetScope === 'user' && targetUserId) {
    targetUsers = [{ id: String(targetUserId) }];
  } else {
    targetUsers = db.prepare('SELECT id FROM profiles').all() as Array<{ id: string }>;
  }

  const insertDel = db.prepare('INSERT OR IGNORE INTO notice_deliveries (notice_id, user_id, status, delivered_at) VALUES (?, ?, ?, ?)');
  for (const u of targetUsers) {
    insertDel.run(noticeId, u.id, 'pending', nowIso);
  }

  writeAuditLog(actorName, req.auth!.role!, 'notice.send', 'notice', noticeId, `Sent "${title}" to ${targetScope} (${targetUsers.length} recipients).`);
  broadcastRealtime('notice:new', { noticeId, title, targetScope, targetUserId });
  res.status(201).json({ id: noticeId, recipientCount: targetUsers.length });
});

app.post('/api/admin/integrity/:sessionId/flag', requireAdmin(['super_admin', 'admin', 'moderator']), (req: AuthedRequest, res) => {
  const { reason } = req.body ?? {};
  if (!reason) {
    res.status(400).json({ error: 'A review reason is required.' });
    return;
  }
  const nowIso = new Date().toISOString();
  db.prepare("UPDATE study_sessions SET verification_status = 'flagged_for_review' WHERE id = ?").run(req.params.sessionId);
  db.prepare(`
    INSERT INTO session_integrity_checks (id, session_id, check_type, risk_level, reason_code, review_status, reviewed_by, review_note, created_at)
    VALUES (?, ?, 'manual_admin_flag', 'low', 'ADMIN_REVIEW_REQUESTED', 'pending', ?, ?, ?)
  `).run(`chk_${crypto.randomUUID().slice(0, 8)}`, req.params.sessionId, req.auth!.actorName || 'Admin', String(reason), nowIso);

  writeAuditLog(req.auth!.actorName || 'Admin', req.auth!.role!, 'session.flag', 'study_session', req.params.sessionId, String(reason));
  broadcastRealtime('admin:live_sessions', computeAdminLiveSessions());
  res.json({ ok: true });
});

app.get('/api/admin/reports', requireAdmin(), (_req, res) => {
  const reports = db.prepare(`
    SELECT r.*, p.display_name as reporter_name
    FROM user_reports r
    LEFT JOIN profiles p ON p.id = r.reporter_id
    ORDER BY r.created_at DESC
  `).all();
  const integrityChecks = db.prepare(`
    SELECT c.*, ss.user_id, p.display_name as student_name
    FROM session_integrity_checks c
    JOIN study_sessions ss ON ss.id = c.session_id
    LEFT JOIN profiles p ON p.id = ss.user_id
    ORDER BY c.created_at DESC
  `).all();
  res.json({ reports, integrityChecks });
});

app.post('/api/admin/reports/:id/resolve', requireAdmin(['super_admin', 'admin', 'moderator']), (req: AuthedRequest, res) => {
  const { resolutionNote } = req.body ?? {};
  const nowIso = new Date().toISOString();
  db.prepare("UPDATE user_reports SET status = 'resolved', reviewed_by = ?, resolution_note = ?, reviewed_at = ? WHERE id = ?").run(
    req.auth!.actorName || 'Moderator',
    String(resolutionNote || 'Reviewed and resolved.'),
    nowIso,
    req.params.id
  );
  writeAuditLog(req.auth!.actorName || 'Moderator', req.auth!.role!, 'report.resolve', 'user_report', req.params.id, String(resolutionNote || 'Resolved'));
  res.json({ ok: true });
});

app.get('/api/admin/audit-logs', requireAdmin(), (_req, res) => {
  const logs = db.prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 50').all();
  res.json({ logs });
});

// =========================================================================
// HTTP + WEBSOCKET SERVER + VITE MIDDLEWARE
// =========================================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastRealtime(event: string, data: unknown): void {
  const payload = JSON.stringify({ event, data });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ event: 'presence:update', data: computePresenceAggregate() }));
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as { event?: string };
      if (msg.event === 'ping') {
        ws.send(JSON.stringify({ event: 'pong', data: Date.now() }));
      }
    } catch {
      // Ignore malformed client payloads
    }
  });
});

async function startServer(): Promise<void> {
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const port = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(port, '0.0.0.0', () => {
    console.log(`StudyVerse full-stack server running on http://0.0.0.0:${port}`);
  });
}

startServer();
