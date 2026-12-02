import { useCallback, useEffect, useRef, useState } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav } from '@astryxdesign/core/TopNav';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Banner } from '@astryxdesign/core/Banner';
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Grid } from '@astryxdesign/core/Grid';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import {
  Home,
  BookOpen,
  Timer as TimerIcon,
  BarChart3,
  Moon,
  Sun,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Languages,
  LogOut,
  SlidersHorizontal,
  MoreVertical,
} from 'lucide-react';
import { studyverseTheme } from './theme/studyverse.js';
import { apiRequest, getStudentToken, setStudentToken } from './client/api.ts';
import { disableFocusNotificationShield } from './client/nativeTimerBridge.ts';
import { t } from './client/i18n.ts';
import { HomeView } from './components/student/HomeView.tsx';
import { StudyView } from './components/student/StudyView.tsx';
import { LearnView } from './components/student/LearnView.tsx';
import { ProfileView } from './components/student/ProfileView.tsx';
import { AdminPortal } from './components/admin/AdminPortal.tsx';
import type {
  AdminLiveSessionRow,
  AiNudgeRecord,
  ColorMode,
  FlashcardItem,
  Language,
  LivePresenceAggregate,
  NoticeRecord,
  StudentProfile,
  StudyMethod,
  StudySessionRecord,
  StudyTask,
  SubjectItem,
} from './shared/types.ts';

type StudentTab = 'home' | 'study' | 'learn' | 'profile';

export default function App() {
  const showToast = useToast();
  const isMobile = useMediaQuery('(max-width: 768px)');

  const [portal, setPortal] = useState<'student' | 'admin'>(() =>
    window.location.hash === '#/admin' ? 'admin' : 'student'
  );
  const [colorMode, setColorMode] = useState<ColorMode>('light');
  const [lang, setLang] = useState<Language>('en');

  // Learner Auth state (clean production launch — no demo user)
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('register');
  const [authUsername, setAuthUsername] = useState('');
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authFocusLabel, setAuthFocusLabel] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Workspace state
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [prefillTask, setPrefillTask] = useState<{ title: string; minutes: number; subjectId: string | null } | null>(null);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [methods, setMethods] = useState<StudyMethod[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [nudges, setNudges] = useState<AiNudgeRecord[]>([]);
  const [activeSession, setActiveSession] = useState<StudySessionRecord | null>(null);
  const [recentSessions, setRecentSessions] = useState<StudySessionRecord[]>([]);
  const [analytics, setAnalytics] = useState<{
    todayMinutes: number;
    weekMinutes: number;
    totalMinutes: number;
    todaySessions: number;
    streakDays: number;
    dueFlashcards: number;
    weeklySeries: Array<{ day: string; minutes: number }>;
    subjectBreakdown: Array<{ nameBn: string; nameEn: string; minutes: number }>;
  }>({
    todayMinutes: 0,
    weekMinutes: 0,
    totalMinutes: 0,
    todaySessions: 0,
    streakDays: 0,
    dueFlashcards: 0,
    weeklySeries: [],
    subjectBreakdown: [],
  });

  const [presence, setPresence] = useState<LivePresenceAggregate>({
    totalOnline: 0,
    totalStudying: 0,
    totalPaused: 0,
    totalOnBreak: 0,
    activePeers: [],
  });
  const [adminLivePush, setAdminLivePush] = useState<AdminLiveSessionRow[] | null>(null);

  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', colorMode === 'dark');
  }, [colorMode]);

  const loadStudentWorkspace = useCallback(async () => {
    if (!getStudentToken()) return;
    try {
      const [
        currRes,
        methRes,
        cardRes,
        taskRes,
        notRes,
        ndgRes,
        actRes,
        histRes,
        anaRes,
        presRes,
      ] = await Promise.all([
        apiRequest<{ subjects: SubjectItem[] }>('/api/curriculum'),
        apiRequest<{ methods: StudyMethod[] }>('/api/methods', { authKind: 'none' }),
        apiRequest<{ cards: FlashcardItem[] }>('/api/flashcards'),
        apiRequest<{ tasks: StudyTask[] }>('/api/tasks'),
        apiRequest<{ notices: NoticeRecord[] }>('/api/notices'),
        apiRequest<{ nudges: AiNudgeRecord[] }>('/api/ai/nudges'),
        apiRequest<{ session: StudySessionRecord | null }>('/api/study/active'),
        apiRequest<{ sessions: StudySessionRecord[] }>('/api/study/history'),
        apiRequest<typeof analytics>('/api/analytics/summary'),
        apiRequest<{ aggregate: LivePresenceAggregate }>('/api/presence/aggregate', { authKind: 'none' }),
      ]);
      setSubjects(currRes.subjects);
      setMethods(methRes.methods);
      setFlashcards(cardRes.cards);
      setTasks(taskRes.tasks);
      setNotices(notRes.notices);
      setNudges(ndgRes.nudges);
      setActiveSession(actRes.session);
      setRecentSessions(histRes.sessions);
      setAnalytics(anaRes);
      setPresence(presRes.aggregate);
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Failed to sync workspace',
      });
    }
  }, [showToast]);

  useEffect(() => {
    const configuredApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
    const wsBase = configuredApiBase || window.location.origin;
    const wsUrl = `${wsBase.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:')}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { event: string; data: unknown };
        if (msg.event === 'presence:update') {
          setPresence(msg.data as LivePresenceAggregate);
        } else if (msg.event === 'admin:live_sessions') {
          setAdminLivePush(msg.data as AdminLiveSessionRow[]);
        } else if (msg.event === 'notice:new' && getStudentToken()) {
          void apiRequest<{ notices: NoticeRecord[] }>('/api/notices').then((r) => setNotices(r.notices));
        }
      } catch {
        // Ignore malformed message
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    if (profile) {
      setLang(profile.preferredLanguage);
      void loadStudentWorkspace();
    }
  }, [profile, loadStudentWorkspace]);

  async function handleStudentAuthSubmit() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (authMode === 'register') {
        const res = await apiRequest<{ token: string; profile: StudentProfile }>('/api/auth/student/register', {
          method: 'POST',
          authKind: 'none',
          body: JSON.stringify({
            username: authUsername,
            displayName: authDisplayName,
            focusLabel: authFocusLabel || 'Personal Focus',
            password: authPassword,
            preferredLanguage: lang,
          }),
        });
        setStudentToken(res.token);
        setProfile(res.profile);
      } else {
        const res = await apiRequest<{ token: string; profile: StudentProfile }>('/api/auth/student/login', {
          method: 'POST',
          authKind: 'none',
          body: JSON.stringify({ username: authUsername, password: authPassword }),
        });
        setStudentToken(res.token);
        setProfile(res.profile);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleUpdateProfile(patch: Partial<StudentProfile>) {
    const res = await apiRequest<{ profile: StudentProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setProfile(res.profile);
    setLang(res.profile.preferredLanguage);
  }

  function handleSignOut() {
    void disableFocusNotificationShield();
    setStudentToken(null);
    setProfile(null);
    setActiveSession(null);
    setTasks([]);
    setRecentSessions([]);
    setActiveTab('home');
    setAuthPassword('');
    showToast({
      type: 'info',
      body: lang === 'bn' ? 'সাইন আউট হয়েছে।' : 'Signed out.',
    });
  }

  const strings = t(lang);
  const shieldCurrentlyBlocking = Boolean(activeSession?.status === 'active' && activeSession.focusModeUsed);

  const mobileNavTabs: Array<{ id: StudentTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: strings.nav.home, icon: Home },
    { id: 'study', label: strings.nav.study, icon: TimerIcon },
    { id: 'learn', label: strings.nav.learn, icon: BookOpen },
    { id: 'profile', label: strings.nav.profile, icon: BarChart3 },
  ];

  const appContent =
    portal === 'admin' ? (
      <AdminPortal
        colorMode={colorMode}
        onToggleColorMode={() => setColorMode((m) => (m === 'light' ? 'dark' : 'light'))}
        onExitToStudent={() => {
          window.location.hash = '';
          setPortal('student');
        }}
        liveSessionsPush={adminLivePush}
      />
    ) : !profile ? (
      /* CLEAN MOBILE-FIRST SIGN IN & ACCOUNT CREATION */
      <AppShell
        height="fill"
        variant="elevated"
        mobileNav={false}
        topNav={
          <TopNav
            heading={<Heading level={isMobile ? 5 : 4}>StudyVerse</Heading>}
            endContent={
              <HStack gap={2} align="center">
                <Button
                  variant="ghost"
                  size="sm"
                  label={lang === 'bn' ? 'EN' : 'বাংলা'}
                  onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
                />
                <DropdownMenu
                  presentation="adaptive"
                  alignment="end"
                  hasChevron={false}
                  button={{
                    label: 'Menu',
                    isIconOnly: true,
                    variant: 'secondary',
                    size: 'md',
                    icon: <Icon icon={MoreVertical} size="sm" />,
                  }}
                  items={[
                    {
                      id: 'auth-theme',
                      label: colorMode === 'dark' ? strings.userMenu.lightMode : strings.userMenu.darkMode,
                      icon: <Icon icon={colorMode === 'dark' ? Sun : Moon} size="sm" />,
                      onClick: () => setColorMode((m) => (m === 'light' ? 'dark' : 'light')),
                    },
                    {
                      id: 'auth-admin',
                      label: strings.nav.adminPortal,
                      icon: <Icon icon={ShieldCheck} size="sm" />,
                      onClick: () => {
                        window.location.hash = '#/admin';
                        setPortal('admin');
                      },
                    },
                  ]}
                />
              </HStack>
            }
          />
        }
      >
        <Layout contentWidth={480} padding={isMobile ? 3 : 6}>
          <LayoutContent>
            <VStack gap={5}>
              <VStack gap={2} align="center">
                <Icon icon={Sparkles} size="lg" />
                <Heading level={isMobile ? 2 : 1} justify="center" textWrap="balance">
                  StudyVerse
                </Heading>
                <Text type="supporting" justify="center" size="sm">
                  {strings.tagline}
                </Text>
              </VStack>

              <Card padding={isMobile ? 4 : 6} elevation="low">
                <VStack gap={4}>
                  <SegmentedControl
                    label="Auth Mode"
                    value={authMode}
                    onChange={(v) => setAuthMode(v as 'signin' | 'register')}
                    layout="fill"
                  >
                    <SegmentedControlItem value="register" label={lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Create Account'} />
                    <SegmentedControlItem value="signin" label={lang === 'bn' ? 'সাইন ইন' : 'Sign In'} />
                  </SegmentedControl>

                  {authError && <Banner status="error" title={authError} />}

                  <TextInput
                    label={lang === 'bn' ? 'ইউজারনেম' : 'Username'}
                    value={authUsername}
                    onChange={setAuthUsername}
                    placeholder={lang === 'bn' ? 'যেমন: tanvir_01' : 'e.g., maya_focus'}
                  />

                  {authMode === 'register' && (
                    <>
                      <TextInput
                        label={lang === 'bn' ? 'তোমার নাম' : 'Your Name'}
                        value={authDisplayName}
                        onChange={setAuthDisplayName}
                        placeholder={lang === 'bn' ? 'যেমন: তানভীর' : 'e.g., Maya'}
                      />
                      <TextInput
                        label={lang === 'bn' ? 'পড়ার লক্ষ্য (ঐচ্ছিক)' : 'What are you studying? (Optional)'}
                        value={authFocusLabel}
                        onChange={setAuthFocusLabel}
                        placeholder={lang === 'bn' ? 'যেমন: ডিপ ফোকাস, বিশ্ববিদ্যালয়' : 'e.g., Deep Focus, University'}
                      />
                    </>
                  )}

                  <TextInput
                    type="password"
                    label={lang === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'Password (6+ chars)'}
                    value={authPassword}
                    onChange={setAuthPassword}
                    onEnter={() => void handleStudentAuthSubmit()}
                  />

                  <Button
                    variant="primary"
                    size="lg"
                    width="100%"
                    isLoading={authLoading}
                    label={
                      authMode === 'register'
                        ? lang === 'bn'
                          ? 'শুরু করো'
                          : 'Create Account'
                        : lang === 'bn'
                        ? 'প্রবেশ করো'
                        : 'Sign In'
                    }
                    onClick={() => void handleStudentAuthSubmit()}
                  />
                </VStack>
              </Card>
            </VStack>
          </LayoutContent>
        </Layout>
      </AppShell>
    ) : (
      /* MOBILE-FIRST AUTHENTICATED PERSONAL FOCUS WORKSPACE */
      <AppShell
        height="fill"
        variant="elevated"
        mobileNav={false}
        topNav={
          <TopNav
            heading={
              <HStack gap={2} align="center">
                <Heading level={isMobile ? 5 : 4}>StudyVerse</Heading>
                {shieldCurrentlyBlocking && !isMobile && (
                  <Badge variant="success" label={strings.userMenu.shieldActive} />
                )}
              </HStack>
            }
            centerContent={
              !isMobile ? (
                <TabList value={activeTab} onChange={(v) => setActiveTab(v as StudentTab)}>
                  <Tab value="home" label={strings.nav.home} icon={<Icon icon={Home} size="sm" />} />
                  <Tab value="study" label={strings.nav.study} icon={<Icon icon={TimerIcon} size="sm" />} />
                  <Tab value="learn" label={strings.nav.learn} icon={<Icon icon={BookOpen} size="sm" />} />
                  <Tab value="profile" label={strings.nav.profile} icon={<Icon icon={BarChart3} size="sm" />} />
                </TabList>
              ) : undefined
            }
            endContent={
              <HStack gap={2} align="center">
                <Button
                  variant={activeSession ? 'secondary' : 'primary'}
                  size="sm"
                  icon={<Icon icon={shieldCurrentlyBlocking ? ShieldAlert : TimerIcon} size="sm" />}
                  label={activeSession ? strings.home.resumeStudy : strings.home.startStudy}
                  onClick={() => setActiveTab('study')}
                />
                <DropdownMenu
                  presentation={isMobile ? 'bottom-sheet' : 'popover'}
                  alignment="end"
                  menuWidth={270}
                  hasChevron={!isMobile}
                  button={
                    isMobile
                      ? {
                          label: 'User menu',
                          isIconOnly: true,
                          variant: 'secondary',
                          size: 'md',
                          icon: <Icon icon={MoreVertical} size="md" />,
                        }
                      : {
                          label: profile.displayName,
                          variant: 'secondary',
                          size: 'sm',
                          icon: <Avatar name={profile.displayName} size="xsm" />,
                        }
                  }
                  header={
                    <VStack gap={1} padding={3}>
                      <HStack gap={2} align="center">
                        <Avatar name={profile.displayName} size="sm" />
                        <VStack gap={0}>
                          <Text type="label" weight="semibold">
                            {profile.displayName}
                          </Text>
                          <Text type="supporting" size="xsm">
                            @{profile.username}
                          </Text>
                        </VStack>
                      </HStack>
                      <Text type="supporting" size="xsm" hasTabularNumbers>
                        {analytics.todayMinutes} / {profile.dailyGoalMinutes} {strings.home.minutesUnit} ·{' '}
                        {shieldCurrentlyBlocking ? strings.userMenu.shieldActive : strings.userMenu.shieldReady}
                      </Text>
                    </VStack>
                  }
                  items={[
                    {
                      id: 'menu-focus',
                      label: strings.userMenu.focusShield,
                      icon: <Icon icon={TimerIcon} size="sm" />,
                      onClick: () => setActiveTab('study'),
                    },
                    {
                      id: 'menu-profile',
                      label: strings.userMenu.progressSettings,
                      icon: <Icon icon={SlidersHorizontal} size="sm" />,
                      onClick: () => setActiveTab('profile'),
                    },
                    {
                      id: 'menu-lang',
                      label: strings.userMenu.switchLanguage,
                      icon: <Icon icon={Languages} size="sm" />,
                      onClick: () => {
                        const nextLang: Language = lang === 'en' ? 'bn' : 'en';
                        void handleUpdateProfile({ preferredLanguage: nextLang });
                      },
                    },
                    {
                      id: 'menu-theme',
                      label: colorMode === 'dark' ? strings.userMenu.lightMode : strings.userMenu.darkMode,
                      icon: <Icon icon={colorMode === 'dark' ? Sun : Moon} size="sm" />,
                      onClick: () => setColorMode((m) => (m === 'light' ? 'dark' : 'light')),
                    },
                    { type: 'divider' },
                    {
                      id: 'menu-admin',
                      label: strings.nav.adminPortal,
                      icon: <Icon icon={ShieldCheck} size="sm" />,
                      onClick: () => {
                        window.location.hash = '#/admin';
                        setPortal('admin');
                      },
                    },
                    {
                      id: 'menu-signout',
                      label: strings.userMenu.signOut,
                      icon: <Icon icon={LogOut} size="sm" />,
                      variant: 'destructive',
                      onClick: handleSignOut,
                    },
                  ]}
                />
              </HStack>
            }
          />
        }
      >
        <Layout
          height="fill"
          padding={isMobile ? 3 : 6}
          contentWidth={1040}
          footer={
            isMobile ? (
              <LayoutFooter hasDivider padding={1} label="Mobile bottom navigation">
                <Grid columns={4} gap={1}>
                  {mobileNavTabs.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                      <ClickableCard
                        key={tab.id}
                        label={tab.label}
                        padding={1.5}
                        variant={isActive ? 'muted' : 'transparent'}
                        onClick={() => setActiveTab(tab.id)}
                      >
                        <VStack gap={0.5} align="center">
                          <Icon icon={tab.icon} size="sm" />
                          <Text size="xsm" weight={isActive ? 'semibold' : undefined}>
                            {tab.label}
                          </Text>
                        </VStack>
                      </ClickableCard>
                    );
                  })}
                </Grid>
              </LayoutFooter>
            ) : undefined
          }
        >
          <LayoutContent>
            {activeTab === 'home' && (
              <HomeView
                lang={lang}
                isMobile={isMobile}
                profile={profile}
                analytics={analytics}
                presence={presence}
                activeSession={activeSession}
                recentSessions={recentSessions}
                tasks={tasks}
                notices={notices}
                nudges={nudges}
                onStartStudy={() => {
                  setPrefillTask(null);
                  setActiveTab('study');
                }}
                onFocusTask={(task) => {
                  setPrefillTask({
                    title: task.title,
                    minutes: task.plannedMinutes,
                    subjectId: task.subjectId,
                  });
                  setActiveTab('study');
                }}
                onCreateTask={async (payload) => {
                  await apiRequest('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
                  await loadStudentWorkspace();
                }}
                onUpdateTask={async (id, patch) => {
                  await apiRequest(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
                  await loadStudentWorkspace();
                }}
                onDeleteTask={async (id) => {
                  await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
                  await loadStudentWorkspace();
                }}
                onDismissNotice={async (id) => {
                  await apiRequest(`/api/notices/${id}/ack`, { method: 'POST', body: JSON.stringify({ status: 'dismissed' }) });
                  await loadStudentWorkspace();
                }}
                onDismissNudge={async (id) => {
                  await apiRequest(`/api/ai/nudges/${id}/dismiss`, { method: 'POST' });
                  await loadStudentWorkspace();
                }}
                onReportNudge={async (id) => {
                  await apiRequest(`/api/ai/nudges/${id}/report`, {
                    method: 'POST',
                    body: JSON.stringify({ reason: 'User reported unhelpful or off-tone nudge' }),
                  });
                  await loadStudentWorkspace();
                  showToast({ type: 'info', body: lang === 'bn' ? 'মতামতের জন্য ধন্যবাদ।' : 'Thank you for your feedback.' });
                }}
                onRefreshNudges={loadStudentWorkspace}
              />
            )}

            {activeTab === 'study' && (
              <StudyView
                lang={lang}
                isMobile={isMobile}
                profile={profile}
                subjects={subjects}
                activeSession={activeSession}
                todayMinutes={analytics.todayMinutes}
                presence={presence}
                prefillTask={prefillTask}
                onClearPrefill={() => setPrefillTask(null)}
                onSessionChange={loadStudentWorkspace}
                onRefreshNudges={loadStudentWorkspace}
              />
            )}

            {activeTab === 'learn' && (
              <LearnView
                lang={lang}
                isMobile={isMobile}
                methods={methods}
                flashcards={flashcards}
                subjects={subjects}
                onRefreshLearning={loadStudentWorkspace}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileView
                lang={lang}
                isMobile={isMobile}
                colorMode={colorMode}
                profile={profile}
                analytics={analytics}
                tasks={tasks}
                subjects={subjects}
                onChangeColorMode={setColorMode}
                onUpdateProfile={handleUpdateProfile}
                onCreateTask={async (payload) => {
                  await apiRequest('/api/tasks', { method: 'POST', body: JSON.stringify(payload) });
                  await loadStudentWorkspace();
                }}
                onToggleTask={async (id, status) => {
                  await apiRequest(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
                  await loadStudentWorkspace();
                }}
                onDeleteTask={async (id) => {
                  await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
                  await loadStudentWorkspace();
                }}
                onOpenAdminPortal={() => {
                  window.location.hash = '#/admin';
                  setPortal('admin');
                }}
              />
            )}
          </LayoutContent>
        </Layout>
      </AppShell>
    );

  return (
    <Theme theme={studyverseTheme} mode={colorMode}>
      {appContent}
    </Theme>
  );
}
