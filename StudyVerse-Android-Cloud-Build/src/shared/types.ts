export type Language = 'en' | 'bn';
export type ColorMode = 'light' | 'dark';

export type StudyMode =
  | 'pomodoro_25_5'
  | 'cycle_55_5'
  | 'deep_focus'
  | 'free_study'
  | 'custom';

export type SessionStatus =
  | 'created'
  | 'active'
  | 'paused'
  | 'break'
  | 'completed'
  | 'interrupted'
  | 'expired'
  | 'pending_sync'
  | 'flagged_for_review';

export type PresenceStatus = 'studying' | 'paused' | 'break' | 'completed' | 'offline';

export type AdminRole = 'super_admin' | 'admin' | 'moderator' | 'analyst';

export interface StudentProfile {
  id: string;
  username: string;
  displayName: string;
  focusLabel: string;
  preferredLanguage: Language;
  profileVisibility: 'private' | 'cohort';
  dailyGoalMinutes: number;
  shareSubjectInPresence: boolean;
  aiNudgesEnabled: boolean;
  focusDndPreferred: boolean;
  createdAt: string;
}

export interface SubjectItem {
  id: string;
  code: string;
  nameBn: string;
  nameEn: string;
}

export interface StudySessionRecord {
  id: string;
  userId: string;
  subjectId: string | null;
  subjectNameBn?: string;
  subjectNameEn?: string;
  topicNote: string | null;
  studyMode: StudyMode;
  status: SessionStatus;
  startedAt: string;
  plannedDurationSeconds: number;
  plannedEndAt: string;
  endedAt: string | null;
  verifiedDurationSeconds: number;
  clientElapsedSeconds: number;
  verificationStatus: 'verified' | 'pending' | 'flagged_for_review';
  focusModeUsed: boolean;
  dndActive: boolean;
  cycleCount: number;
  lastEventAt: string;
}

export interface StudyMethod {
  id: string;
  slug: string;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  whenToUseBn: string;
  whenToUseEn: string;
  stepsBn: string[];
  stepsEn: string[];
  exampleBn: string;
  exampleEn: string;
  tryActivityBn: string;
  tryActivityEn: string;
  reflectionBn: string;
  reflectionEn: string;
  evidenceNote: string;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  deckTitle: string;
  subjectId: string;
  subjectNameBn: string;
  subjectNameEn: string;
  frontContent: string;
  backContent: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string;
  lastRating: 'again' | 'hard' | 'good' | 'easy' | null;
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  subjectNameBn?: string;
  subjectNameEn?: string;
  title: string;
  dueDate: string;
  plannedMinutes: number;
  status: 'pending' | 'completed';
  completedAt: string | null;
}

export interface NoticeRecord {
  id: string;
  title: string;
  body: string;
  language: Language;
  noticeType:
    | 'announcement'
    | 'study_reminder'
    | 'maintenance'
    | 'learning_resource'
    | 'guideline'
    | 'support'
    | 'safety';
  priority: 'normal' | 'important' | 'urgent';
  targetScope: 'all' | 'user';
  targetUserId?: string | null;
  createdBy: string;
  createdAt: string;
  deliveredCount?: number;
  openedCount?: number;
  dismissedCount?: number;
  userStatus?: 'pending' | 'opened' | 'dismissed';
}

export interface AiNudgeRecord {
  id: string;
  ruleKey: string;
  title: string;
  message: string;
  suggestedAction: string;
  language: Language;
  isAiGenerated: boolean;
  dismissed: boolean;
  reported: boolean;
  createdAt: string;
}

export interface LivePresenceAggregate {
  totalOnline: number;
  totalStudying: number;
  totalPaused: number;
  totalOnBreak: number;
  activePeers: Array<{
    userId: string;
    displayName: string;
    presenceStatus: PresenceStatus;
    subjectNameBn: string | null;
    subjectNameEn: string | null;
    todayMinutes: number | null;
    liveElapsedMinutes: number | null;
    lastHeartbeatAt: string;
  }>;
}

export interface AdminLiveSessionRow {
  sessionId: string;
  userId: string;
  displayName: string;
  username: string;
  focusLabel: string;
  presenceStatus: PresenceStatus;
  connectionState: 'live' | 'disconnected' | 'expired';
  subjectName: string | null;
  startedAt: string;
  elapsedSeconds: number;
  plannedDurationSeconds: number;
  plannedEndAt: string;
  lastHeartbeatAt: string;
  focusModeUsed: boolean;
  dndActive: boolean;
  integrityState: 'normal' | 'needs_review';
}

export interface AdminDashboardSummary {
  totalRegistered: number;
  dau: number;
  wau: number;
  mau: number;
  onlineNow: number;
  studyingNow: number;
  pausedNow: number;
  completedToday: number;
  verifiedMinutesToday: number;
  newRegistrationsToday: number;
  returningLearners: number;
  dormantLearners: number;
  openReports: number;
  flaggedSessions: number;
  lifecycleBreakdown: {
    new: number;
    activated: number;
    returning: number;
    dormant: number;
    inactive: number;
  };
  dailyTrend: Array<{
    date: string;
    verifiedMinutes: number;
    sessions: number;
    activeLearners: number;
  }>;
}
