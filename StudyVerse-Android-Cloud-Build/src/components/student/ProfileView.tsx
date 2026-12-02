import { useState } from 'react';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Selector } from '@astryxdesign/core/Selector';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Switch } from '@astryxdesign/core/Switch';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { List, ListItem } from '@astryxdesign/core/List';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Divider } from '@astryxdesign/core/Divider';
import { Banner } from '@astryxdesign/core/Banner';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import { Download, Trash2, Plus, ShieldCheck } from 'lucide-react';
import { IconButton } from '@astryxdesign/core/IconButton';
import { t } from '../../client/i18n.ts';
import { apiRequest } from '../../client/api.ts';
import { StudyBarChart, SubjectDistributionBars } from '../Charts.tsx';
import type { ColorMode, Language, StudentProfile, StudyTask, SubjectItem } from '../../shared/types.ts';

interface ProfileViewProps {
  lang: Language;
  isMobile: boolean;
  colorMode: ColorMode;
  profile: StudentProfile;
  analytics: {
    todayMinutes: number;
    weekMinutes: number;
    totalMinutes: number;
    weeklySeries: Array<{ day: string; minutes: number }>;
    subjectBreakdown: Array<{ nameBn: string; nameEn: string; minutes: number }>;
  };
  tasks: StudyTask[];
  subjects: SubjectItem[];
  onChangeColorMode: (mode: ColorMode) => void;
  onUpdateProfile: (patch: Partial<StudentProfile>) => Promise<void>;
  onCreateTask: (payload: { subjectId: string; title: string; plannedMinutes: number }) => Promise<void>;
  onToggleTask: (taskId: string, nextStatus: 'pending' | 'completed') => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onOpenAdminPortal: () => void;
}

export function ProfileView({
  lang,
  isMobile,
  colorMode,
  profile,
  analytics,
  tasks,
  subjects,
  onChangeColorMode,
  onUpdateProfile,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onOpenAdminPortal,
}: ProfileViewProps) {
  const strings = t(lang);
  const showToast = useToast();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [focusLabel, setFocusLabel] = useState(profile.focusLabel);
  const [dailyGoal, setDailyGoal] = useState<number>(profile.dailyGoalMinutes);
  const [saving, setSaving] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSub, setNewTaskSub] = useState(subjects[0]?.id || 'sub_gen');
  const [newTaskMins, setNewTaskMins] = useState(30);

  async function handleSaveProfile() {
    setSaving(true);
    try {
      await onUpdateProfile({
        displayName,
        focusLabel,
        dailyGoalMinutes: dailyGoal,
      });
      showToast({ type: 'info', body: lang === 'bn' ? 'সেটিংস সংরক্ষিত হয়েছে।' : 'Settings saved.' });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  }

  async function handleExportData() {
    try {
      const data = await apiRequest<Record<string, unknown>>('/api/profile/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `studyverse-progress-${profile.username}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast({ type: 'info', body: lang === 'bn' ? 'ডেটা ডাউনলোড হয়েছে।' : 'Personal study history downloaded.' });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Export failed' });
    }
  }

  async function handleDeleteRequest() {
    try {
      await apiRequest('/api/profile/delete-request', { method: 'POST' });
      showToast({
        type: 'info',
        body:
          lang === 'bn'
            ? 'অ্যাকাউন্ট মুছে ফেলার অনুরোধ নথিভুক্ত হয়েছে।'
            : 'Account deletion request queued cleanly.',
      });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Request failed' });
    }
  }

  return (
    <VStack gap={6}>
      <HStack justify="between" align="center" wrap="wrap" gap={3}>
        <VStack gap={1}>
          <Heading level={2}>{strings.profile.title}</Heading>
          <Text type="supporting">
            @{profile.username} · {analytics.totalMinutes} {strings.home.minutesUnit} total logged
          </Text>
        </VStack>
        <Button
          variant="secondary"
          icon={<Icon icon={ShieldCheck} size="sm" />}
          label={strings.nav.adminPortal}
          onClick={onOpenAdminPortal}
        />
      </HStack>

      {/* Personal Time Progress Charts */}
      <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={3}>
            <Heading level={4}>{lang === 'bn' ? 'সাপ্তাহিক ফোকাস সময়' : 'Your Past 7 Days'}</Heading>
            <StudyBarChart
              data={analytics.weeklySeries.map((d) => ({ label: d.day, value: d.minutes }))}
              unit={strings.home.minutesUnit}
              ariaLabel={lang === 'bn' ? 'দৈনিক মিনিট' : 'Daily study minutes'}
            />
          </VStack>
        </Card>

        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={3}>
            <Heading level={4}>{lang === 'bn' ? 'কোন বিষয়ে কত সময়' : 'Time by Focus Area'}</Heading>
            <SubjectDistributionBars
              items={analytics.subjectBreakdown.map((s) => ({
                label: lang === 'bn' ? s.nameBn : s.nameEn,
                minutes: s.minutes,
              }))}
              unit={strings.home.minutesUnit}
            />
          </VStack>
        </Card>
      </Grid>

      <Grid columns={{ minWidth: 260, max: 2, repeat: 'fit' }} gap={4}>
        {/* Personal Profile & Theme Settings */}
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <Heading level={4}>{lang === 'bn' ? 'ব্যক্তিগত লক্ষ্য ও থিম' : 'Personal Goals & Theme'}</Heading>
            <TextInput
              label={lang === 'bn' ? 'প্রদর্শিত নাম' : 'Display Name'}
              value={displayName}
              onChange={setDisplayName}
            />
            <TextInput
              label={lang === 'bn' ? 'পড়ার উদ্দেশ্য / লেবেল (ঐচ্ছিক)' : 'What are you studying for? (Optional)'}
              value={focusLabel}
              onChange={setFocusLabel}
              placeholder="e.g., University, Coding, Daily Reading"
            />
            <NumberInput
              label={lang === 'bn' ? 'দৈনিক ফোকাস লক্ষ্য (মিনিট)' : 'Daily Focus Goal (minutes)'}
              value={dailyGoal}
              onChange={(v) => setDailyGoal(v ?? 120)}
              min={15}
              max={480}
              step={15}
            />

            <HStack gap={4} wrap="wrap">
              <VStack gap={1}>
                <Text type="label" size="sm">
                  {lang === 'bn' ? 'ভাষা / Language' : 'Language'}
                </Text>
                <SegmentedControl
                  label="Language"
                  size="sm"
                  value={profile.preferredLanguage}
                  onChange={(v) => void onUpdateProfile({ preferredLanguage: v as Language })}
                >
                  <SegmentedControlItem value="en" label="English" />
                  <SegmentedControlItem value="bn" label="বাংলা" />
                </SegmentedControl>
              </VStack>

              <VStack gap={1}>
                <Text type="label" size="sm">
                  {lang === 'bn' ? 'থিম / Theme' : 'Theme'}
                </Text>
                <SegmentedControl
                  label="Color Theme"
                  size="sm"
                  value={colorMode}
                  onChange={(v) => onChangeColorMode(v as ColorMode)}
                >
                  <SegmentedControlItem value="light" label={lang === 'bn' ? 'লাইট' : 'Light'} />
                  <SegmentedControlItem value="dark" label={lang === 'bn' ? 'ডার্ক' : 'Dark'} />
                </SegmentedControl>
              </VStack>
            </HStack>

            <Button
              variant="primary"
              isLoading={saving}
              label={strings.profile.save}
              onClick={() => void handleSaveProfile()}
            />
          </VStack>
        </Card>

        {/* Simple Personal Focus Checklist */}
        <Card padding={isMobile ? 4 : 5}>
          <VStack gap={4}>
            <Heading level={4}>{lang === 'bn' ? 'পড়ার পরিকল্পনা' : 'Personal Study Plan'}</Heading>
            <HStack gap={2} wrap="wrap" align="end">
              <TextInput
                label={lang === 'bn' ? 'নতুন টাস্ক' : 'New Task'}
                value={newTaskTitle}
                onChange={setNewTaskTitle}
                placeholder={lang === 'bn' ? 'যেমন: ৩০ মিনিট পড়া রিভিউ' : 'e.g., Read 20 pages of notes'}
              />
              <Selector
                label={lang === 'bn' ? 'ধরন' : 'Area'}
                value={newTaskSub}
                onChange={(v) => v && setNewTaskSub(v)}
                options={subjects.map((s) => ({ value: s.id, label: lang === 'bn' ? s.nameBn : s.nameEn }))}
              />
              <NumberInput
                label={lang === 'bn' ? 'মিনিট' : 'Min'}
                value={newTaskMins}
                onChange={(v) => setNewTaskMins(v ?? 30)}
                min={5}
                max={180}
                step={5}
              />
              <Button
                variant="primary"
                icon={<Icon icon={Plus} size="sm" />}
                label={lang === 'bn' ? 'যোগ করো' : 'Add'}
                onClick={() => {
                  if (!newTaskTitle.trim()) return;
                  void onCreateTask({ subjectId: newTaskSub, title: newTaskTitle.trim(), plannedMinutes: newTaskMins });
                  setNewTaskTitle('');
                }}
              />
            </HStack>

            <Divider />

            <List edge="flush">
              {tasks.map((task) => (
                <ListItem
                  key={task.id}
                  itemKey={task.id}
                  label={<Text hasStrikethrough={task.status === 'completed'}>{task.title}</Text>}
                  description={
                    <Text type="supporting" size="xsm">
                      {(lang === 'bn' ? task.subjectNameBn : task.subjectNameEn) || 'General'} · {task.plannedMinutes}{' '}
                      {strings.home.minutesUnit}
                    </Text>
                  }
                  startContent={
                    <CheckboxInput
                      label={task.title}
                      isLabelHidden
                      value={task.status === 'completed'}
                      onChange={(checked) => void onToggleTask(task.id, checked ? 'completed' : 'pending')}
                    />
                  }
                  endContent={
                    <IconButton
                      label={lang === 'bn' ? 'মুছুন' : 'Delete'}
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={Trash2} size="sm" />}
                      onClick={() => void onDeleteTask(task.id)}
                    />
                  }
                />
              ))}
            </List>
          </VStack>
        </Card>
      </Grid>

      {/* Privacy & Data Controls */}
      <Card padding={isMobile ? 4 : 5}>
        <VStack gap={4}>
          <Heading level={4}>{lang === 'bn' ? 'প্রাইভেসি ও ডেটা নিয়ন্ত্রণ' : 'Privacy & Data Controls'}</Heading>
          <Banner
            status="info"
            title={lang === 'bn' ? 'নিজের পড়া নিজের, শুধু ফোকাস সময় তুলনা' : 'Your Study Is Yours — Only Focus Time Is Shared'}
            description={strings.profile.privacyNote}
          />
          <Grid columns={{ minWidth: 240, max: 2, repeat: 'fit' }} gap={4}>
            <Switch
              label={lang === 'bn' ? 'আমার ফোকাস সময় ও নাম গোপন রাখো' : 'Hide my focus time & name from peers (Private Mode)'}
              value={profile.profileVisibility === 'private'}
              onChange={(checked) => void onUpdateProfile({ profileVisibility: checked ? 'private' : 'cohort' })}
            />
            <Switch
              label={lang === 'bn' ? 'ফোকাস শুরু হলে স্বয়ংক্রিয়ভাবে নোটিফিকেশন ব্লক করো' : 'Auto-block phone & app notifications when Focus starts'}
              value={profile.focusDndPreferred}
              onChange={(checked) => void onUpdateProfile({ focusDndPreferred: checked })}
            />
            <Switch
              label={lang === 'bn' ? 'ফোকাস রুমে ক্যাটাগরি দেখাও' : 'Show optional focus category in room'}
              value={profile.shareSubjectInPresence}
              onChange={(checked) => void onUpdateProfile({ shareSubjectInPresence: checked })}
            />
            <Switch
              label={lang === 'bn' ? 'AI ফোকাস কোচ পরামর্শ' : 'Enable gentle AI Focus Coach nudges'}
              value={profile.aiNudgesEnabled}
              onChange={(checked) => void onUpdateProfile({ aiNudgesEnabled: checked })}
            />
          </Grid>

          <Divider />

          <HStack gap={3} wrap="wrap">
            <Button
              variant="secondary"
              icon={<Icon icon={Download} size="sm" />}
              label={strings.profile.exportData}
              onClick={() => void handleExportData()}
            />
            <Button
              variant="destructive"
              icon={<Icon icon={Trash2} size="sm" />}
              label={strings.profile.deleteAccount}
              onClick={() => void handleDeleteRequest()}
            />
          </HStack>
        </VStack>
      </Card>
    </VStack>
  );
}
