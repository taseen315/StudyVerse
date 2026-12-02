import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { TopNav } from '@astryxdesign/core/TopNav';
import { SideNav, SideNavItem } from '@astryxdesign/core/SideNav';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Grid } from '@astryxdesign/core/Grid';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Table, pixel, proportional, type TableColumn } from '@astryxdesign/core/Table';
import { Drawer } from '@astryxdesign/core/Drawer';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Selector } from '@astryxdesign/core/Selector';
import { Divider } from '@astryxdesign/core/Divider';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Icon } from '@astryxdesign/core/Icon';
import { useToast } from '@astryxdesign/core/Toast';
import {
  Activity,
  BarChart3,
  Bell,
  FileText,
  Flag,
  Lock,
  LogOut,
  ShieldAlert,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { apiRequest, getAdminToken, setAdminToken } from '../../client/api.ts';
import { formatClock } from '../../client/nativeTimerBridge.ts';
import { StudyBarChart } from '../Charts.tsx';
import type {
  AdminDashboardSummary,
  AdminLiveSessionRow,
  AdminRole,
  ColorMode,
  NoticeRecord,
} from '../../shared/types.ts';

interface AdminPortalProps {
  colorMode: ColorMode;
  onToggleColorMode: () => void;
  onExitToStudent: () => void;
  liveSessionsPush: AdminLiveSessionRow[] | null;
}

interface AdminStudentRow extends Record<string, unknown> {
  id: string;
  username: string;
  displayName: string;
  focusLabel: string;
  sessionCount: number;
  verifiedMinutes: number;
  lastActivity: string | null;
  lifecycle: string;
}

interface AdminReportRow extends Record<string, unknown> {
  id: string;
  reporter_name: string;
  target_type: string;
  reason: string;
  description: string;
  status: string;
  created_at: string;
}

interface AuditRow extends Record<string, unknown> {
  id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  reason: string;
  created_at: string;
}

export function AdminPortal({
  colorMode,
  onToggleColorMode,
  onExitToStudent,
  liveSessionsPush,
}: AdminPortalProps) {
  const showToast = useToast();

  const [authStatus, setAuthStatus] = useState<{ setupRequired: boolean; mode: string } | null>(null);
  const [authedRole, setAuthedRole] = useState<AdminRole | null>(null);
  const [actorName, setActorName] = useState('Operations Staff');
  const [selectedRole, setSelectedRole] = useState<AdminRole>('super_admin');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [section, setSection] = useState<
    'overview' | 'live' | 'students' | 'notices' | 'reports' | 'audit'
  >('overview');

  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [liveSessions, setLiveSessions] = useState<AdminLiveSessionRow[]>([]);
  const [students, setStudents] = useState<AdminStudentRow[]>([]);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);

  const [selectedLiveSession, setSelectedLiveSession] = useState<AdminLiveSessionRow | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentDetail, setStudentDetail] = useState<{
    profile: Record<string, unknown>;
    sessions: Array<Record<string, unknown>>;
    notices: Array<Record<string, unknown>>;
  } | null>(null);

  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [noticeType, setNoticeType] = useState('announcement');
  const [noticePriority, setNoticePriority] = useState('normal');
  const [noticeScope, setNoticeScope] = useState<'all' | 'user'>('user');
  const [noticeTargetUser, setNoticeTargetUser] = useState('');
  const [confirmBroadcastOpen, setConfirmBroadcastOpen] = useState(false);

  useEffect(() => {
    void apiRequest<{ setupRequired: boolean; mode: string }>('/api/admin/auth/status', { authKind: 'none' })
      .then(setAuthStatus)
      .catch(() => setAuthStatus({ setupRequired: false, mode: 'env' }));
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!getAdminToken()) return;
    try {
      const [dashRes, liveRes, stuRes, ntcRes, repRes, audRes] = await Promise.all([
        apiRequest<{ summary: AdminDashboardSummary }>('/api/admin/dashboard', { authKind: 'admin' }),
        apiRequest<{ sessions: AdminLiveSessionRow[] }>('/api/admin/live-sessions', { authKind: 'admin' }),
        apiRequest<{ students: AdminStudentRow[] }>('/api/admin/students', { authKind: 'admin' }),
        apiRequest<{ notices: NoticeRecord[] }>('/api/admin/notices', { authKind: 'admin' }),
        apiRequest<{ reports: AdminReportRow[] }>('/api/admin/reports', { authKind: 'admin' }),
        apiRequest<{ logs: AuditRow[] }>('/api/admin/audit-logs', { authKind: 'admin' }),
      ]);
      setSummary(dashRes.summary);
      setLiveSessions(liveRes.sessions);
      setStudents(stuRes.students);
      if (stuRes.students[0] && !noticeTargetUser) {
        setNoticeTargetUser(stuRes.students[0].id);
      }
      setNotices(ntcRes.notices);
      setReports(repRes.reports);
      setAuditLogs(audRes.logs);
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Failed to load admin data' });
    }
  }, [noticeTargetUser, showToast]);

  useEffect(() => {
    if (authedRole) {
      void loadAdminData();
    }
  }, [authedRole, loadAdminData]);

  useEffect(() => {
    if (liveSessionsPush && authedRole) {
      setLiveSessions(liveSessionsPush);
    }
  }, [liveSessionsPush, authedRole]);

  async function handleAdminAuth() {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authStatus?.setupRequired ? '/api/admin/auth/claim' : '/api/admin/auth/login';
      const res = await apiRequest<{ token: string; role: AdminRole; actorName: string }>(endpoint, {
        method: 'POST',
        authKind: 'none',
        body: JSON.stringify({ passcode, actorName, role: selectedRole }),
      });
      setAdminToken(res.token);
      setAuthedRole(res.role);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  }

  async function openStudentDetail(id: string) {
    setSelectedStudentId(id);
    try {
      const res = await apiRequest<{
        profile: Record<string, unknown>;
        sessions: Array<Record<string, unknown>>;
        notices: Array<Record<string, unknown>>;
      }>(`/api/admin/students/${id}`, { authKind: 'admin' });
      setStudentDetail(res);
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Failed to load learner detail' });
    }
  }

  async function handleFlagSession() {
    if (!selectedLiveSession || !flagReason.trim()) return;
    try {
      await apiRequest(`/api/admin/integrity/${selectedLiveSession.sessionId}/flag`, {
        method: 'POST',
        authKind: 'admin',
        body: JSON.stringify({ reason: flagReason }),
      });
      setFlagReason('');
      setSelectedLiveSession(null);
      await loadAdminData();
      showToast({ type: 'info', body: 'Session flagged for integrity review.' });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Action denied' });
    }
  }

  async function handleSendNotice() {
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    try {
      const res = await apiRequest<{ recipientCount: number }>('/api/admin/notices', {
        method: 'POST',
        authKind: 'admin',
        body: JSON.stringify({
          title: noticeTitle,
          body: noticeBody,
          language: 'en',
          noticeType,
          priority: noticePriority,
          targetScope: noticeScope,
          targetUserId: noticeScope === 'user' ? noticeTargetUser : undefined,
        }),
      });
      setNoticeTitle('');
      setNoticeBody('');
      setConfirmBroadcastOpen(false);
      await loadAdminData();
      showToast({ type: 'info', body: `Notice delivered to ${res.recipientCount} learners.` });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Failed to send notice' });
    }
  }

  async function handleResolveReport(id: string) {
    try {
      await apiRequest(`/api/admin/reports/${id}/resolve`, {
        method: 'POST',
        authKind: 'admin',
        body: JSON.stringify({ resolutionNote: 'Reviewed and closed by moderation staff.' }),
      });
      await loadAdminData();
      showToast({ type: 'info', body: 'Report marked resolved.' });
    } catch (err) {
      showToast({ type: 'error', body: err instanceof Error ? err.message : 'Action denied' });
    }
  }

  if (!authedRole) {
    return (
      <AppShell
        topNav={
          <TopNav
            heading={<Heading level={4}>StudyVerse Control Centre</Heading>}
            endContent={
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={ArrowLeft} size="sm" />}
                label="Back to App"
                onClick={onExitToStudent}
              />
            }
          />
        }
      >
        <Layout contentWidth={540} padding={6}>
          <LayoutContent>
            <Card padding={6} elevation="low">
              <VStack gap={4}>
                <HStack gap={2} align="center">
                  <Icon icon={Lock} size="md" />
                  <Heading level={3}>
                    {authStatus?.setupRequired
                      ? 'First-Run Admin Setup'
                      : 'Admin Control Centre Sign In'}
                  </Heading>
                </HStack>

                <Text type="supporting">
                  {authStatus?.setupRequired
                    ? 'Set your initial Admin Control Centre passcode (6+ characters). Once claimed, setup locks automatically.'
                    : 'Enter your staff passcode and select your operational RBAC role.'}
                </Text>

                {authError && <Banner status="error" title={authError} />}

                <TextInput
                  label="Staff Display Name"
                  value={actorName}
                  onChange={setActorName}
                />

                <Selector
                  label="Operational Role (RBAC)"
                  value={selectedRole}
                  onChange={(v) => v && setSelectedRole(v as AdminRole)}
                  options={[
                    { value: 'super_admin', label: 'Super Admin (Full Governance & Global Notices)' },
                    { value: 'admin', label: 'Admin (User Notices & Operations)' },
                    { value: 'moderator', label: 'Moderator (Reports & Integrity Review)' },
                    { value: 'analyst', label: 'Analyst / Live Observer (Strictly Read-Only)' },
                  ]}
                />

                <TextInput
                  type="password"
                  label={authStatus?.setupRequired ? 'Create Admin Passcode' : 'Admin Passcode'}
                  value={passcode}
                  onChange={setPasscode}
                  onEnter={() => void handleAdminAuth()}
                />

                <HStack justify="end" gap={2}>
                  <Button variant="secondary" label="Back to App" onClick={onExitToStudent} />
                  <Button
                    variant="primary"
                    isLoading={authLoading}
                    label={authStatus?.setupRequired ? 'Claim & Enter Control Centre' : 'Sign In'}
                    onClick={() => void handleAdminAuth()}
                  />
                </HStack>
              </VStack>
            </Card>
          </LayoutContent>
        </Layout>
      </AppShell>
    );
  }

  const isReadOnly = authedRole === 'analyst';

  const liveColumns: TableColumn<AdminLiveSessionRow & Record<string, unknown>>[] = [
    {
      key: 'displayName',
      header: 'Learner',
      width: proportional(1.6, { minWidth: 150 }),
      renderCell: (row) => (
        <Button
          variant="ghost"
          size="sm"
          label={row.displayName}
          onClick={() => setSelectedLiveSession(row)}
        />
      ),
    },
    {
      key: 'presenceStatus',
      header: 'Status',
      width: pixel(110),
      renderCell: (row) => (
        <Badge
          variant={
            row.presenceStatus === 'studying'
              ? 'success'
              : row.presenceStatus === 'break'
              ? 'info'
              : 'warning'
          }
          label={row.presenceStatus}
        />
      ),
    },
    {
      key: 'connectionState',
      header: 'Presence',
      width: pixel(115),
      renderCell: (row) => (
        <Badge
          variant={
            row.connectionState === 'live'
              ? 'success'
              : row.connectionState === 'disconnected'
              ? 'warning'
              : 'neutral'
          }
          label={row.connectionState}
        />
      ),
    },
    {
      key: 'subjectName',
      header: 'Focus Area',
      width: proportional(1.2, { minWidth: 110 }),
      renderCell: (row) => <Text>{row.subjectName || 'Private'}</Text>,
    },
    {
      key: 'elapsedSeconds',
      header: 'Elapsed / Target',
      align: 'end',
      width: pixel(145),
      renderCell: (row) => (
        <Text type="code" size="xsm" hasTabularNumbers>
          {formatClock(row.elapsedSeconds)} / {Math.round(row.plannedDurationSeconds / 60)}m
        </Text>
      ),
    },
    {
      key: 'integrityState',
      header: 'Integrity',
      width: pixel(120),
      renderCell: (row) => (
        <Badge
          variant={row.integrityState === 'needs_review' ? 'warning' : 'neutral'}
          label={row.integrityState === 'needs_review' ? 'Needs Review' : 'Normal'}
        />
      ),
    },
  ];

  const studentColumns: TableColumn<AdminStudentRow>[] = [
    {
      key: 'displayName',
      header: 'Learner',
      width: proportional(1.8, { minWidth: 160 }),
      renderCell: (row) => (
        <Button variant="ghost" size="sm" label={row.displayName} onClick={() => void openStudentDetail(row.id)} />
      ),
    },
    { key: 'focusLabel', header: 'Focus Context', width: proportional(1.4, { minWidth: 120 }) },
    {
      key: 'sessionCount',
      header: 'Sessions',
      align: 'end',
      width: pixel(90),
      renderCell: (row) => <Text hasTabularNumbers>{row.sessionCount}</Text>,
    },
    {
      key: 'verifiedMinutes',
      header: 'Focus Min',
      align: 'end',
      width: pixel(110),
      renderCell: (row) => <Text hasTabularNumbers>{row.verifiedMinutes}m</Text>,
    },
    {
      key: 'lifecycle',
      header: 'Lifecycle',
      width: pixel(110),
      renderCell: (row) => (
        <Badge
          variant={
            row.lifecycle === 'returning' || row.lifecycle === 'activated'
              ? 'success'
              : row.lifecycle === 'new'
              ? 'info'
              : 'warning'
          }
          label={row.lifecycle}
        />
      ),
    },
  ];

  const reportColumns: TableColumn<AdminReportRow>[] = [
    { key: 'reporter_name', header: 'Reporter', width: proportional(1.2, { minWidth: 120 }) },
    { key: 'target_type', header: 'Type', width: pixel(110) },
    { key: 'reason', header: 'Reason', width: proportional(1.2, { minWidth: 120 }) },
    { key: 'description', header: 'Details', width: proportional(2, { minWidth: 180 }) },
    {
      key: 'status',
      header: 'Action',
      width: pixel(130),
      renderCell: (row) =>
        row.status === 'open' ? (
          <Button
            variant="secondary"
            size="sm"
            isDisabled={isReadOnly}
            label="Resolve"
            onClick={() => void handleResolveReport(row.id)}
          />
        ) : (
          <Badge variant="success" label="Resolved" />
        ),
    },
  ];

  const auditColumns: TableColumn<AuditRow>[] = [
    { key: 'actor_name', header: 'Actor', width: proportional(1.2, { minWidth: 120 }) },
    { key: 'actor_role', header: 'Role', width: pixel(110) },
    { key: 'action', header: 'Action', width: proportional(1.2, { minWidth: 130 }) },
    { key: 'reason', header: 'Audit Reason', width: proportional(2.4, { minWidth: 200 }) },
    {
      key: 'created_at',
      header: 'Timestamp',
      width: pixel(170),
      renderCell: (row) => (
        <Text type="code" size="xsm" hasTabularNumbers>
          {new Date(row.created_at).toLocaleString()}
        </Text>
      ),
    },
  ];

  return (
    <AppShell
      height="fill"
      variant="elevated"
      topNav={
        <TopNav
          heading={<Heading level={4}>StudyVerse Control Centre</Heading>}
          endContent={
            <HStack gap={2} align="center">
              <Badge variant={isReadOnly ? 'neutral' : 'info'} label={`${authedRole}${isReadOnly ? ' (Read-Only)' : ''}`} />
              <Button variant="ghost" size="sm" label={colorMode === 'dark' ? 'Light' : 'Dark'} onClick={onToggleColorMode} />
              <Button
                variant="secondary"
                size="sm"
                icon={<Icon icon={LogOut} size="sm" />}
                label="Exit Admin"
                onClick={() => {
                  setAdminToken(null);
                  setAuthedRole(null);
                  onExitToStudent();
                }}
              />
            </HStack>
          }
        />
      }
      sideNav={
        <SideNav>
          <SideNavItem
            label="Overview & Retention"
            icon={<Icon icon={BarChart3} size="sm" />}
            isSelected={section === 'overview'}
            onClick={() => setSection('overview')}
          />
          <SideNavItem
            label="Live Focus Monitor"
            icon={<Icon icon={Activity} size="sm" />}
            isSelected={section === 'live'}
            endContent={<Badge variant="success" label={String(liveSessions.length)} />}
            onClick={() => setSection('live')}
          />
          <SideNavItem
            label="Learners & Lifecycle"
            icon={<Icon icon={Users} size="sm" />}
            isSelected={section === 'students'}
            onClick={() => setSection('students')}
          />
          <SideNavItem
            label="Notice Centre"
            icon={<Icon icon={Bell} size="sm" />}
            isSelected={section === 'notices'}
            onClick={() => setSection('notices')}
          />
          <SideNavItem
            label="Reports & Integrity"
            icon={<Icon icon={ShieldAlert} size="sm" />}
            isSelected={section === 'reports'}
            onClick={() => setSection('reports')}
          />
          <SideNavItem
            label="Audit Logs"
            icon={<Icon icon={FileText} size="sm" />}
            isSelected={section === 'audit'}
            onClick={() => setSection('audit')}
          />
        </SideNav>
      }
    >
      <Layout padding={6} contentWidth={1120}>
        <LayoutContent>
          <VStack gap={5}>
            <Banner
              status="info"
              title="Privacy Boundary Enforced"
              description="Admins can view permitted active session metadata and aggregate usage metrics. Private flashcards and personal notes remain inaccessible."
            />

            {/* OVERVIEW */}
            {section === 'overview' && summary && (
              <VStack gap={5}>
                <Grid columns={{ minWidth: 190, max: 4, repeat: 'fit' }} gap={4}>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" size="sm">Registered Accounts</Text>
                      <Heading level={3}>{summary.totalRegistered}</Heading>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" size="sm">DAU / WAU / MAU</Text>
                      <Heading level={3}>{summary.dau} / {summary.wau} / {summary.mau}</Heading>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" size="sm">Focusing Now / Online</Text>
                      <Heading level={3}>{summary.studyingNow} / {summary.onlineNow}</Heading>
                    </VStack>
                  </Card>
                  <Card padding={4}>
                    <VStack gap={1}>
                      <Text type="supporting" size="sm">Focus Min Today</Text>
                      <Heading level={3}>{summary.verifiedMinutesToday}m</Heading>
                    </VStack>
                  </Card>
                </Grid>

                <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={5}>
                  <Card padding={5}>
                    <VStack gap={3}>
                      <Heading level={4}>7-Day Verified Focus Volume</Heading>
                      <StudyBarChart
                        data={summary.dailyTrend.map((d) => ({ label: d.date, value: d.verifiedMinutes }))}
                        unit="min"
                        ariaLabel="Platform daily verified study minutes"
                      />
                    </VStack>
                  </Card>

                  <Card padding={5}>
                    <VStack gap={3}>
                      <Heading level={4}>Learner Lifecycle</Heading>
                      {Object.entries(summary.lifecycleBreakdown).map(([stage, count]) => (
                        <VStack key={stage} gap={1}>
                          <HStack justify="between">
                            <Text type="label" size="sm">{stage.toUpperCase()}</Text>
                            <Text type="supporting" size="sm" hasTabularNumbers>{count} accounts</Text>
                          </HStack>
                          <ProgressBar
                            label={stage}
                            isLabelHidden
                            value={count}
                            max={Math.max(1, summary.totalRegistered)}
                            variant={stage === 'dormant' || stage === 'inactive' ? 'warning' : 'accent'}
                          />
                        </VStack>
                      ))}
                    </VStack>
                  </Card>
                </Grid>
              </VStack>
            )}

            {/* LIVE MONITOR */}
            {section === 'live' && (
              <VStack gap={4}>
                <HStack justify="between" align="center">
                  <Heading level={3}>Live Focus Monitor (Read-Only Default)</Heading>
                  <Button variant="secondary" size="sm" label="Refresh" onClick={() => void loadAdminData()} />
                </HStack>
                <Card padding={0}>
                  <Table
                    data={liveSessions.map((s) => ({ ...s }))}
                    columns={liveColumns}
                    idKey="sessionId"
                    hasHover
                    emptyState={
                      <EmptyState
                        isCompact
                        title="No active focus sessions right now"
                        description="Live sessions appear here automatically via WebSocket as learners start focusing."
                      />
                    }
                  />
                </Card>
              </VStack>
            )}

            {/* LEARNERS DIRECTORY */}
            {section === 'students' && (
              <VStack gap={4}>
                <Heading level={3}>Learners & Retention Lifecycle</Heading>
                <Card padding={0}>
                  <Table data={students} columns={studentColumns} idKey="id" hasHover isStriped />
                </Card>
              </VStack>
            )}

            {/* NOTICE CENTRE */}
            {section === 'notices' && (
              <Grid columns={{ minWidth: 320, max: 2, repeat: 'fit' }} gap={5}>
                <Card padding={5}>
                  <VStack gap={4}>
                    <Heading level={4}>Compose Manual Notice</Heading>
                    {isReadOnly && (
                      <Banner status="warning" title="Analyst Role is Read-Only" description="Sending notices requires Admin or Super Admin role." />
                    )}
                    <TextInput label="Notice Title" value={noticeTitle} onChange={setNoticeTitle} isDisabled={isReadOnly} />
                    <TextArea label="Message Body" value={noticeBody} onChange={setNoticeBody} rows={4} isDisabled={isReadOnly} />
                    <HStack gap={3} wrap="wrap">
                      <Selector
                        label="Notice Type"
                        value={noticeType}
                        onChange={(v) => v && setNoticeType(v)}
                        options={[
                          { value: 'announcement', label: 'Announcement' },
                          { value: 'study_reminder', label: 'Focus Reminder' },
                          { value: 'learning_resource', label: 'Learning Tip' },
                          { value: 'maintenance', label: 'Maintenance' },
                          { value: 'safety', label: 'Safety Notice' },
                        ]}
                      />
                      <Selector
                        label="Priority"
                        value={noticePriority}
                        onChange={(v) => v && setNoticePriority(v)}
                        options={[
                          { value: 'normal', label: 'Normal' },
                          { value: 'important', label: 'Important' },
                          { value: 'urgent', label: 'Urgent' },
                        ]}
                      />
                      <Selector
                        label="Target Audience"
                        value={noticeScope}
                        onChange={(v) => v && setNoticeScope(v as typeof noticeScope)}
                        options={[
                          { value: 'user', label: 'Specific Learner' },
                          { value: 'all', label: 'All Learners (Super Admin Only)' },
                        ]}
                      />
                    </HStack>
                    {noticeScope === 'user' && (
                      <Selector
                        label="Select Learner"
                        value={noticeTargetUser}
                        onChange={(v) => v && setNoticeTargetUser(v)}
                        options={students.map((s) => ({ value: s.id, label: `${s.displayName} (@${s.username})` }))}
                      />
                    )}
                    <Button
                      variant="primary"
                      isDisabled={isReadOnly || !noticeTitle.trim() || !noticeBody.trim()}
                      label={noticeScope === 'all' ? 'Preview & Confirm Broadcast' : 'Send Notice'}
                      onClick={() => {
                        if (noticeScope === 'all') setConfirmBroadcastOpen(true);
                        else void handleSendNotice();
                      }}
                    />
                  </VStack>
                </Card>

                <Card padding={5}>
                  <VStack gap={3}>
                    <Heading level={4}>Sent Notices & Delivery Telemetry</Heading>
                    {notices.map((n) => (
                      <Card key={n.id} padding={3} variant="muted">
                        <VStack gap={1}>
                          <HStack justify="between" align="center">
                            <Text type="label" weight="semibold">{n.title}</Text>
                            <Badge variant="info" label={n.targetScope} />
                          </HStack>
                          <Text type="supporting" size="sm">{n.body}</Text>
                          <Text type="code" size="xsm" hasTabularNumbers>
                            Delivered: {n.deliveredCount ?? 0} · Opened: {n.openedCount ?? 0} · Dismissed: {n.dismissedCount ?? 0}
                          </Text>
                        </VStack>
                      </Card>
                    ))}
                  </VStack>
                </Card>
              </Grid>
            )}

            {/* REPORTS */}
            {section === 'reports' && (
              <VStack gap={4}>
                <Heading level={3}>Learner & AI Notice Reports</Heading>
                <Card padding={0}>
                  <Table data={reports} columns={reportColumns} idKey="id" hasHover />
                </Card>
              </VStack>
            )}

            {/* AUDIT LOGS */}
            {section === 'audit' && (
              <VStack gap={4}>
                <Heading level={3}>Immutable Admin Audit Trail</Heading>
                <Card padding={0}>
                  <Table data={auditLogs} columns={auditColumns} idKey="id" isStriped />
                </Card>
              </VStack>
            )}
          </VStack>
        </LayoutContent>
      </Layout>

      {/* Live Session Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedLiveSession)}
        onOpenChange={(open) => {
          if (!open) setSelectedLiveSession(null);
        }}
        label="Live Session Metadata"
        width={420}
        padding={5}
      >
        {selectedLiveSession && (
          <VStack gap={4}>
            <Heading level={3}>{selectedLiveSession.displayName}</Heading>
            <Text type="supporting">
              @{selectedLiveSession.username} · {selectedLiveSession.focusLabel}
            </Text>
            <Divider />
            <Text type="body">Focus Area: {selectedLiveSession.subjectName || 'Private'}</Text>
            <Text type="body">Presence: {selectedLiveSession.connectionState}</Text>
            <Text type="body">Focus Mode: {selectedLiveSession.focusModeUsed ? 'On' : 'Off'}</Text>
            <Text type="body">DND Status: {selectedLiveSession.dndActive ? 'Active' : 'Unavailable / Off'}</Text>
            <Text type="code" size="sm" hasTabularNumbers>
              Last Heartbeat: {new Date(selectedLiveSession.lastHeartbeatAt).toLocaleTimeString()}
            </Text>
            <Divider />
            <TextArea
              label="Flag for Integrity Review (Reason Required)"
              value={flagReason}
              onChange={setFlagReason}
              isDisabled={isReadOnly}
              placeholder="e.g., Repeated heartbeat discrepancy requiring manual review"
            />
            <Button
              variant="secondary"
              icon={<Icon icon={Flag} size="sm" />}
              isDisabled={isReadOnly || !flagReason.trim()}
              label="Flag Session for Review"
              onClick={() => void handleFlagSession()}
            />
          </VStack>
        )}
      </Drawer>

      {/* Learner Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedStudentId)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedStudentId(null);
            setStudentDetail(null);
          }
        }}
        label="Learner Operational Profile"
        width={440}
        padding={5}
      >
        {studentDetail && (
          <VStack gap={4}>
            <Heading level={3}>{String(studentDetail.profile.displayName)}</Heading>
            <Text type="supporting">
              @{String(studentDetail.profile.username)} · {String(studentDetail.profile.focusLabel)}
            </Text>
            <Banner
              status="info"
              title="Private Study Content Hidden"
              description="Personal flashcards and private notes are protected and not shown here."
            />
            <Heading level={4}>Recent Sessions ({studentDetail.sessions.length})</Heading>
            {studentDetail.sessions.slice(0, 6).map((s) => (
              <Card key={String(s.id)} padding={3} variant="muted">
                <HStack justify="between">
                  <Text size="sm">{String(s.topicNote || s.subjectNameEn || 'General')}</Text>
                  <Text type="code" size="xsm" hasTabularNumbers>
                    {Math.round(Number(s.verifiedDurationSeconds || 0) / 60)}m · {String(s.status)}
                  </Text>
                </HStack>
              </Card>
            ))}
          </VStack>
        )}
      </Drawer>

      {/* Mass Broadcast Confirmation Dialog */}
      <Dialog isOpen={confirmBroadcastOpen} onOpenChange={setConfirmBroadcastOpen} purpose="required" padding={5}>
        <VStack gap={4}>
          <DialogHeader title="Confirm All-Learner Broadcast" onOpenChange={setConfirmBroadcastOpen} />
          <Text type="body">
            You are about to send "{noticeTitle}" to ALL registered StudyVerse users. All broadcasts are logged in the immutable audit trail.
          </Text>
          <HStack justify="end" gap={2}>
            <Button variant="secondary" label="Cancel" onClick={() => setConfirmBroadcastOpen(false)} />
            <Button variant="primary" label="Confirm & Broadcast" onClick={() => void handleSendNotice()} />
          </HStack>
        </VStack>
      </Dialog>
    </AppShell>
  );
}
