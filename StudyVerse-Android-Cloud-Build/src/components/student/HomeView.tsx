import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Section } from '@astryxdesign/core/Section';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { TextInput } from '@astryxdesign/core/TextInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { List, ListItem } from '@astryxdesign/core/List';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Drawer } from '@astryxdesign/core/Drawer';
import { TextArea } from '@astryxdesign/core/TextArea';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import {
  Play,
  Sparkles,
  Flame,
  Clock,
  Users,
  CheckCircle2,
  Flag,
  MessageSquare,
  BellOff,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { t } from '../../client/i18n.ts';
import { apiRequest } from '../../client/api.ts';
import { StudyBarChart } from '../Charts.tsx';
import type {
  AiNudgeRecord,
  Language,
  LivePresenceAggregate,
  NoticeRecord,
  StudentProfile,
  StudySessionRecord,
  StudyTask,
} from '../../shared/types.ts';

interface HomeViewProps {
  lang: Language;
  isMobile: boolean;
  profile: StudentProfile;
  analytics: {
    todayMinutes: number;
    weekMinutes: number;
    totalMinutes: number;
    todaySessions: number;
    streakDays: number;
    dueFlashcards: number;
    weeklySeries: Array<{ day: string; minutes: number }>;
  };
  presence: LivePresenceAggregate;
  activeSession: StudySessionRecord | null;
  recentSessions: StudySessionRecord[];
  tasks: StudyTask[];
  notices: NoticeRecord[];
  nudges: AiNudgeRecord[];
  onStartStudy: () => void;
  onFocusTask: (task: StudyTask) => void;
  onCreateTask: (payload: { title: string; plannedMinutes: number }) => Promise<void>;
  onUpdateTask: (taskId: string, patch: { status?: 'pending' | 'completed'; title?: string; plannedMinutes?: number }) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onDismissNotice: (noticeId: string) => Promise<void>;
  onDismissNudge: (nudgeId: string) => Promise<void>;
  onReportNudge: (nudgeId: string) => Promise<void>;
  onRefreshNudges: () => Promise<void>;
}

export function HomeView({
  lang,
  isMobile,
  profile,
  analytics,
  presence,
  activeSession,
  recentSessions,
  tasks,
  notices,
  nudges,
  onStartStudy,
  onFocusTask,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onDismissNotice,
  onDismissNudge,
  onReportNudge,
  onRefreshNudges,
}: HomeViewProps) {
  const strings = t(lang);
  const showToast = useToast();

  // Inline customizable Today's Focus Plan state
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanMinutes, setNewPlanMinutes] = useState<number>(25);
  const [savingPlan, setSavingPlan] = useState(false);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMinutes, setEditMinutes] = useState<number>(25);

  const [coachOpen, setCoachOpen] = useState(false);
  const [coachQuestion, setCoachQuestion] = useState('');
  const [coachReply, setCoachReply] = useState<{ reply: string; recommendedMethodSlug: string } | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [nudgeLoading, setNudgeLoading] = useState(false);

  const silenceInAppAlerts = Boolean(activeSession?.status === 'active' && activeSession.focusModeUsed);
  const visibleNotices = silenceInAppAlerts ? [] : notices.filter((n) => n.userStatus !== 'dismissed').slice(0, 2);
  const topNudge = silenceInAppAlerts ? undefined : nudges[0];
  const goalPct = Math.min(100, Math.round((analytics.todayMinutes / Math.max(1, profile.dailyGoalMinutes)) * 100));

  const comparisonList = [
    {
      userId: profile.id,
      displayName: `${profile.displayName} (${lang === 'bn' ? 'তুমি' : 'You'})`,
      isMe: true,
      todayMinutes: analytics.todayMinutes,
      status: activeSession ? (activeSession.status === 'active' ? 'studying' : activeSession.status) : 'offline',
    },
    ...presence.activePeers
      .filter((p) => p.userId !== profile.id)
      .map((p) => ({
        userId: p.userId,
        displayName: p.displayName,
        isMe: false,
        todayMinutes: p.todayMinutes,
        status: p.presenceStatus,
      })),
  ].sort((a, b) => (b.todayMinutes ?? -1) - (a.todayMinutes ?? -1));

  const maxCompareScale = Math.max(
    profile.dailyGoalMinutes,
    ...comparisonList.map((c) => c.todayMinutes ?? 0),
    60
  );

  async function handleAddPlanItem() {
    const clean = newPlanTitle.trim();
    if (!clean) return;
    setSavingPlan(true);
    try {
      await onCreateTask({ title: clean, plannedMinutes: newPlanMinutes });
      setNewPlanTitle('');
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Failed to add plan item',
      });
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleSaveEdit(taskId: string) {
    const clean = editTitle.trim();
    if (!clean) return;
    try {
      await onUpdateTask(taskId, { title: clean, plannedMinutes: editMinutes });
      setEditingTaskId(null);
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Failed to update plan item',
      });
    }
  }

  async function handleAskCoach() {
    if (coachQuestion.trim().length < 3) return;
    setCoachLoading(true);
    try {
      const res = await apiRequest<{ reply: string; recommendedMethodSlug: string }>('/api/ai/coach/ask', {
        method: 'POST',
        body: JSON.stringify({ question: coachQuestion }),
      });
      setCoachReply(res);
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'AI Coach error',
      });
    } finally {
      setCoachLoading(false);
    }
  }

  async function handleTriggerReflectionNudge() {
    setNudgeLoading(true);
    try {
      const res = await apiRequest<{ triggered: boolean; reason?: string }>('/api/ai/nudges/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          eventType: analytics.dueFlashcards > 0 ? 'revision_due' : 'goal_completed',
          dueCardsCount: analytics.dueFlashcards,
          elapsedMinutes: analytics.todayMinutes,
        }),
      });
      if (res.triggered) {
        await onRefreshNudges();
        showToast({
          type: 'info',
          body: lang === 'bn' ? 'AI ফোকাস কোচের নতুন পরামর্শ এসেছে।' : 'New supportive nudge from AI Focus Coach.',
        });
      } else {
        showToast({
          type: 'info',
          body: res.reason || (lang === 'bn' ? 'এই মুহূর্তে কোনো নতুন নাজ নেই।' : 'No new nudge needed right now.'),
        });
      }
    } catch (err) {
      showToast({
        type: 'error',
        body: err instanceof Error ? err.message : 'Failed to reach AI Focus Coach',
      });
    } finally {
      setNudgeLoading(false);
    }
  }

  return (
    <VStack gap={isMobile ? 4 : 6}>
      {/* Clean Mobile-First Focus Hero */}
      <Card padding={isMobile ? 4 : 6} elevation="low">
        <VStack gap={4}>
          <VStack gap={1}>
            <Text type="supporting" size="xsm">
              {strings.home.focusBadge} · {profile.focusLabel}
            </Text>
            <Heading level={isMobile ? 2 : 1} textWrap="balance">
              {strings.home.greeting}, {profile.displayName}
            </Heading>
            <Text type="supporting" size="sm">
              {strings.tagline}
            </Text>
          </VStack>

          <HStack gap={2} wrap="wrap">
            <Button
              variant="primary"
              size={isMobile ? 'md' : 'lg'}
              icon={<Icon icon={activeSession ? BellOff : Play} size="sm" />}
              label={activeSession ? strings.home.resumeStudy : strings.home.startStudy}
              onClick={onStartStudy}
            />
            <Button
              variant="secondary"
              size={isMobile ? 'md' : 'lg'}
              icon={<Icon icon={Sparkles} size="sm" />}
              label={strings.home.askCoach}
              onClick={() => setCoachOpen(true)}
            />
          </HStack>

          <Divider />

          <VStack gap={2}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Text type="label" size="sm" hasTabularNumbers>
                {strings.home.dailyGoal}: {analytics.todayMinutes} / {profile.dailyGoalMinutes} {strings.home.minutesUnit}
              </Text>
              <Text type="supporting" size="xsm" hasTabularNumbers>
                {goalPct}% · {analytics.todaySessions} {lang === 'bn' ? 'টি সেশন' : 'sessions'}
              </Text>
            </HStack>
            <ProgressBar
              label={strings.home.dailyGoal}
              isLabelHidden
              value={analytics.todayMinutes}
              max={profile.dailyGoalMinutes}
              variant={goalPct >= 100 ? 'success' : 'accent'}
            />
          </VStack>
        </VStack>
      </Card>

      {silenceInAppAlerts && (
        <Banner
          status="success"
          title={strings.study.shieldBannerTitle}
          description={
            lang === 'bn'
              ? 'ফোকাস চলাকালীন অ্যাপের ভেতরের বিজ্ঞপ্তি ও নাজ বন্ধ রাখা হয়েছে।'
              : 'In-app alerts are paused while Focus blocks distractions.'
          }
          endContent={
            <Button
              variant="secondary"
              size="sm"
              label={lang === 'bn' ? 'টাইমার' : 'Timer'}
              onClick={onStartStudy}
            />
          }
        />
      )}

      {visibleNotices.map((notice) => (
        <Banner
          key={notice.id}
          status={notice.priority === 'urgent' ? 'warning' : 'info'}
          title={notice.title}
          description={notice.body}
          isDismissable
          dismissLabel={lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          onDismiss={() => {
            void onDismissNotice(notice.id);
          }}
        />
      ))}

      {topNudge && (
        <Card padding={4} variant="muted">
          <VStack gap={2}>
            <HStack gap={2} align="center" wrap="wrap">
              <Icon icon={Sparkles} size="sm" />
              <Text type="label" weight="semibold">
                {topNudge.title}
              </Text>
              <Badge variant="info" label="AI" />
            </HStack>
            <Text type="body" size="sm">{topNudge.message}</Text>
            <HStack gap={2} wrap="wrap">
              <Button
                variant="secondary"
                size="sm"
                label={lang === 'bn' ? 'ঠিক আছে' : 'Dismiss'}
                onClick={() => void onDismissNudge(topNudge.id)}
              />
              <Button
                variant="ghost"
                size="sm"
                icon={<Icon icon={Flag} size="sm" />}
                label={lang === 'bn' ? 'রিপোর্ট' : 'Report'}
                onClick={() => void onReportNudge(topNudge.id)}
              />
            </HStack>
          </VStack>
        </Card>
      )}

      {/* 3 Compact Metrics */}
      <Grid columns={{ minWidth: 160, max: 3, repeat: 'fit' }} gap={3}>
        <Card padding={4}>
          <VStack gap={1}>
            <HStack gap={1.5} align="center">
              <Icon icon={Clock} size="sm" />
              <Text type="supporting" size="xsm">
                {strings.home.thisWeek}
              </Text>
            </HStack>
            <Heading level={3} hasCapsize>
              {analytics.weekMinutes} {strings.home.minutesUnit}
            </Heading>
          </VStack>
        </Card>

        <Card padding={4}>
          <VStack gap={1}>
            <HStack gap={1.5} align="center">
              <Icon icon={Flame} size="sm" />
              <Text type="supporting" size="xsm">
                {strings.home.streak}
              </Text>
            </HStack>
            <Heading level={3} hasCapsize>
              {analytics.streakDays} {strings.home.daysUnit}
            </Heading>
          </VStack>
        </Card>

        <Card padding={4}>
          <VStack gap={1}>
            <HStack gap={1.5} align="center">
              <Icon icon={Users} size="sm" />
              <Text type="supporting" size="xsm">
                {strings.home.activeLearners}
              </Text>
            </HStack>
            <Heading level={3} hasCapsize>
              {presence.totalStudying}
            </Heading>
          </VStack>
        </Card>
      </Grid>

      {/* Customizable Today's Focus Plan + Focus Time Comparison */}
      <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
        {/* Customizable Today's Focus Plan */}
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Heading level={4}>{strings.home.todayTasks}</Heading>
              <Text type="supporting" size="sm" hasTabularNumbers>
                {tasks.filter((tk) => tk.status === 'completed').length}/{tasks.length}
              </Text>
            </HStack>

            {/* Write & Customize Plan Item Directly Here */}
            <VStack gap={2}>
              <TextInput
                label={lang === 'bn' ? 'নতুন ফোকাস প্ল্যান লিখো' : 'Write a focus item'}
                isLabelHidden
                value={newPlanTitle}
                onChange={setNewPlanTitle}
                placeholder={strings.home.planPlaceholder}
                onEnter={() => void handleAddPlanItem()}
              />
              <HStack gap={2} align="end" wrap="wrap">
                <NumberInput
                  label={lang === 'bn' ? 'মিনিট' : 'Min'}
                  value={newPlanMinutes}
                  onChange={(v) => setNewPlanMinutes(Math.min(240, Math.max(5, v ?? 25)))}
                  min={5}
                  max={240}
                  step={5}
                />
                <Button
                  variant="primary"
                  size="md"
                  isLoading={savingPlan}
                  icon={<Icon icon={Plus} size="sm" />}
                  label={strings.home.addPlan}
                  onClick={() => void handleAddPlanItem()}
                />
              </HStack>
            </VStack>

            <Divider />

            {tasks.length === 0 ? (
              <EmptyState
                isCompact
                title={lang === 'bn' ? 'আজকের প্ল্যান এখনো খালি' : 'Your plan is empty'}
                description={
                  lang === 'bn'
                    ? 'উপরের ঘরে নিজের মতো করে আজকের কাজের তালিকা লিখে যোগ করো।'
                    : 'Write your own focus tasks above to organize your day.'
                }
              />
            ) : (
              <List edge="flush">
                {tasks.map((task) => {
                  const isEditing = editingTaskId === task.id;
                  if (isEditing) {
                    return (
                      <ListItem
                        key={task.id}
                        itemKey={task.id}
                        label={
                          <VStack gap={2}>
                            <TextInput
                              label="Edit task"
                              isLabelHidden
                              value={editTitle}
                              onChange={setEditTitle}
                              onEnter={() => void handleSaveEdit(task.id)}
                            />
                            <HStack gap={2} align="center" wrap="wrap">
                              <NumberInput
                                label="Minutes"
                                isLabelHidden
                                value={editMinutes}
                                onChange={(v) => setEditMinutes(Math.min(240, Math.max(5, v ?? 25)))}
                                min={5}
                                max={240}
                                step={5}
                              />
                              <IconButton
                                label={lang === 'bn' ? 'সংরক্ষণ' : 'Save'}
                                variant="primary"
                                size="sm"
                                icon={<Icon icon={Check} size="sm" />}
                                onClick={() => void handleSaveEdit(task.id)}
                              />
                              <IconButton
                                label={lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                variant="ghost"
                                size="sm"
                                icon={<Icon icon={X} size="sm" />}
                                onClick={() => setEditingTaskId(null)}
                              />
                            </HStack>
                          </VStack>
                        }
                      />
                    );
                  }

                  return (
                    <ListItem
                      key={task.id}
                      itemKey={task.id}
                      label={
                        <Text hasStrikethrough={task.status === 'completed'}>
                          {task.title}
                        </Text>
                      }
                      description={
                        <Text type="supporting" size="xsm" hasTabularNumbers>
                          {task.plannedMinutes} {strings.home.minutesUnit}
                        </Text>
                      }
                      startContent={
                        <CheckboxInput
                          label={task.title}
                          isLabelHidden
                          value={task.status === 'completed'}
                          onChange={(checked) => {
                            void onUpdateTask(task.id, { status: checked ? 'completed' : 'pending' });
                          }}
                        />
                      }
                      endContent={
                        <HStack gap={1} align="center">
                          {task.status === 'pending' && (
                            <IconButton
                              label={lang === 'bn' ? 'এটি নিয়ে ফোকাস শুরু করো' : 'Focus on this'}
                              variant="ghost"
                              size="sm"
                              icon={<Icon icon={Play} size="sm" />}
                              onClick={() => onFocusTask(task)}
                            />
                          )}
                          <IconButton
                            label={lang === 'bn' ? 'সম্পাদনা' : 'Edit'}
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={Pencil} size="sm" />}
                            onClick={() => {
                              setEditingTaskId(task.id);
                              setEditTitle(task.title);
                              setEditMinutes(task.plannedMinutes);
                            }}
                          />
                          <IconButton
                            label={lang === 'bn' ? 'মুছুন' : 'Delete'}
                            variant="ghost"
                            size="sm"
                            icon={<Icon icon={Trash2} size="sm" />}
                            onClick={() => void onDeleteTask(task.id)}
                          />
                        </HStack>
                      }
                    />
                  );
                })}
              </List>
            )}
          </VStack>
        </Card>

        {/* Focus Time Comparison Card */}
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <VStack gap={1}>
              <HStack justify="between" align="center" wrap="wrap" gap={2}>
                <Heading level={4}>{strings.home.compareTitle}</Heading>
                <Button
                  variant="ghost"
                  size="sm"
                  label={lang === 'bn' ? 'ফোকাস' : 'Join'}
                  onClick={onStartStudy}
                />
              </HStack>
              <Text type="supporting" size="xsm">
                {strings.home.compareSubtitle}
              </Text>
            </VStack>
            <List edge="flush">
              {comparisonList.slice(0, 6).map((item) => (
                <ListItem
                  key={item.userId}
                  itemKey={item.userId}
                  label={
                    <HStack justify="between" align="center" gap={2}>
                      <Text type="label" weight={item.isMe ? 'semibold' : undefined}>
                        {item.displayName}
                      </Text>
                      <Text type="label" hasTabularNumbers>
                        {item.todayMinutes !== null
                          ? `${item.todayMinutes} ${strings.home.minutesUnit}`
                          : lang === 'bn'
                          ? 'গোপন'
                          : 'Private'}
                      </Text>
                    </HStack>
                  }
                  description={
                    item.todayMinutes !== null ? (
                      <ProgressBar
                        label={`${item.displayName} today`}
                        isLabelHidden
                        value={item.todayMinutes}
                        max={maxCompareScale}
                        variant={item.isMe ? 'accent' : 'neutral'}
                      />
                    ) : undefined
                  }
                  startContent={<Avatar name={item.displayName} size="sm" />}
                />
              ))}
            </List>
            {comparisonList.length === 1 && (
              <Text type="supporting" size="xsm">
                {lang === 'bn'
                  ? 'অন্যান্য ব্যবহারকারীরা ফোকাস শুরু করলে তাদের আজকের সময়ও এখানে দেখা যাবে।'
                  : 'As other users study today, their focus time appears here automatically.'}
              </Text>
            )}
          </VStack>
        </Card>
      </Grid>

      {/* Past 7 Days Progress + Recent Sessions */}
      <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={2}>
              <Heading level={4}>{lang === 'bn' ? '৭ দিনের ফোকাস সময়' : 'Your Past 7 Days'}</Heading>
              <Button
                variant="ghost"
                size="sm"
                isLoading={nudgeLoading}
                label={lang === 'bn' ? 'AI কোচ' : 'AI Coach'}
                onClick={() => void handleTriggerReflectionNudge()}
              />
            </HStack>
            <StudyBarChart
              data={analytics.weeklySeries.map((d) => ({ label: d.day, value: d.minutes }))}
              unit={strings.home.minutesUnit}
              ariaLabel={lang === 'bn' ? 'সাপ্তাহিক ফোকাস মিনিট' : 'Weekly personal focus minutes'}
            />
          </VStack>
        </Card>

        <Section padding={0}>
          <VStack gap={3}>
            <Heading level={4}>{strings.home.recentSessions}</Heading>
            {recentSessions.length === 0 ? (
              <EmptyState
                isCompact
                title={lang === 'bn' ? 'এখনো কোনো সেশন সম্পন্ন হয়নি' : 'No sessions yet'}
                description={lang === 'bn' ? 'তোমার প্রথম ফোকাস সেশন শুরু করো।' : 'Start your first focus session whenever ready.'}
                actions={<Button variant="primary" label={strings.home.startStudy} onClick={onStartStudy} />}
              />
            ) : (
              <Card padding={2}>
                <List edge="padded">
                  {recentSessions.slice(0, 5).map((s) => (
                    <ListItem
                      key={s.id}
                      itemKey={s.id}
                      label={s.topicNote || (lang === 'bn' ? s.subjectNameBn : s.subjectNameEn) || 'Focused Study'}
                      description={
                        <Text type="supporting" size="xsm">
                          {new Date(s.startedAt).toLocaleDateString()} ·{' '}
                          {s.focusModeUsed ? (lang === 'bn' ? 'ব্লকার চালু' : 'Shield ON') : lang === 'bn' ? 'সাধারণ' : 'Standard'}
                        </Text>
                      }
                      startContent={<Icon icon={CheckCircle2} size="sm" />}
                      endContent={
                        <Text type="label" hasTabularNumbers>
                          {Math.round(s.verifiedDurationSeconds / 60)} {strings.home.minutesUnit}
                        </Text>
                      }
                    />
                  ))}
                </List>
              </Card>
            )}
          </VStack>
        </Section>
      </Grid>

      {/* AI Focus Coach Drawer */}
      <Drawer
        isOpen={coachOpen}
        onOpenChange={setCoachOpen}
        label={strings.home.aiCoachTitle}
        width={isMobile ? '100%' : 420}
        padding={4}
      >
        <VStack gap={4}>
          <HStack gap={2} align="center">
            <Icon icon={MessageSquare} size="md" />
            <Heading level={3}>{strings.home.aiCoachTitle}</Heading>
          </HStack>
          <Text type="supporting" size="sm">
            {lang === 'bn'
              ? 'কীভাবে মনোযোগ ধরে রাখবে বা শুরু করার জড়তা কাটাবে তা জিজ্ঞাসা করো।'
              : 'Ask how to overcome procrastination, structure a calm session, or block distractions.'}
          </Text>
          <TextArea
            label={lang === 'bn' ? 'তোমার প্রশ্ন' : 'Your Focus Question'}
            value={coachQuestion}
            onChange={setCoachQuestion}
            placeholder={
              lang === 'bn'
                ? 'যেমন: পড়ায় মন বসাতে পারছি না, কীভাবে শুরু করব?'
                : 'e.g., How can I stay focused for 25 minutes without checking my phone?'
            }
            rows={4}
          />
          <Button
            variant="primary"
            isLoading={coachLoading}
            label={lang === 'bn' ? 'পরামর্শ চাও' : 'Ask Coach'}
            onClick={() => void handleAskCoach()}
          />
          {coachReply && (
            <Card padding={4} variant="muted">
              <VStack gap={2}>
                <Badge variant="info" label={lang === 'bn' ? 'AI পরামর্শ' : 'AI Guidance'} />
                <Text type="body">{coachReply.reply}</Text>
                <Text type="supporting" size="xsm">
                  {lang === 'bn' ? 'প্রস্তাবিত কৌশল: ' : 'Recommended Method: '}
                  {coachReply.recommendedMethodSlug}
                </Text>
              </VStack>
            </Card>
          )}
        </VStack>
      </Drawer>
    </VStack>
  );
}
