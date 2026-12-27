import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  Copy,
  Link2,
  Mail,
  Settings,
  Users,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  StatusText,
  Textarea,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import {
  db,
  formatTimestamp,
  generateId,
  parseFriendlyError,
  recordAuditLog,
} from '../lib/firebase';
import { sendBrevoEmail } from '../lib/api';
import {
  DEFAULT_GLOBAL_CONTROL_CONFIG,
  getNotificationTemplate,
  mergeGlobalConfig,
  renderTemplateText,
} from '../lib/controlCenter';
import { AdvancedSettingsCenter } from '../components/academy/AdvancedSettingsCenter';
import type {
  AcademyInvitation,
  AcademyUser,
  AuditLog,
  ConfigHistoryEntry,
  ContactMessage,
  DocumentTemplate,
  GlobalControlConfig,
  NotificationTemplate,
  PlatformAnnouncement,
  PlatformHealthEvent,
  PlatformPermission,
  PlatformSettings,
  School,
  SchoolApplication,
  SchoolStatus,
} from '../types/circa';

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'schools', label: 'School Management', icon: Building2 },
  { id: 'invitations', label: 'School Invitations', icon: Link2 },
  { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
  { id: 'staff', label: 'Platform Staff', icon: Users },
  { id: 'audit', label: 'Audit Logs', icon: ClipboardList },
  { id: 'contacts', label: 'Contact Inquiries', icon: Mail },
  { id: 'settings', label: 'Control Center', icon: Settings },
];

const ALL_PERMS: { id: PlatformPermission; label: string }[] = [
  { id: 'view_overview', label: 'View Overview' },
  { id: 'manage_schools', label: 'Manage Schools & Applications' },
  { id: 'manage_invitations', label: 'Manage School Invitations' },
  { id: 'view_analytics', label: 'View Analytics' },
  { id: 'view_audit_logs', label: 'View Audit Logs' },
  { id: 'manage_contacts', label: 'Manage Contact Inquiries' },
];

export function AcademyDashboard() {
  const {
    user,
    systemStatus,
    academySessionVerified,
    authReady,
    refreshPlatformConfig,
    refreshSystemStatus,
  } = useAuth();
  const { navigate } = useRouter();

  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);

  const [schools, setSchools] = useState<School[]>([]);
  const [applications, setApplications] = useState<SchoolApplication[]>([]);
  const [invitations, setInvitations] = useState<AcademyInvitation[]>([]);
  const [platformStaff, setPlatformStaff] = useState<AcademyUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [healthEvents, setHealthEvents] = useState<PlatformHealthEvent[]>([]);
  const [configHistory, setConfigHistory] = useState<ConfigHistoryEntry[]>([]);
  const [platformAnnouncements, setPlatformAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [notificationTemplates, setNotificationTemplates] = useState<NotificationTemplate[]>([]);
  const [documentTemplates, setDocumentTemplates] = useState<DocumentTemplate[]>([]);
  const [globalConfig, setGlobalConfig] = useState<GlobalControlConfig>(DEFAULT_GLOBAL_CONTROL_CONFIG);
  const [settings, setSettings] = useState<PlatformSettings>({
    platformName: 'CIRCA-Management System',
    publicRegistrationEnabled: true,
    defaultInvitationExpiryDays: 14,
    supportEmail: 'robertsanouwitonze@gmail.com',
    supportPhone: '',
    securityNotes: '',
    updatedAt: null,
  });

  // Filters
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolStatusFilter, setSchoolStatusFilter] = useState<'All' | SchoolStatus>('All');
  const [auditSearch, setAuditSearch] = useState('');

  // Modals
  const [reviewApp, setReviewApp] = useState<SchoolApplication | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [suspendSchoolTarget, setSuspendSchoolTarget] = useState<School | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  // Invitation form
  const [invLabel, setInvLabel] = useState('');
  const [invTargetEmail, setInvTargetEmail] = useState('');
  const [invMaxUses, setInvMaxUses] = useState(1);
  const [invExpiryDays, setInvExpiryDays] = useState(14);
  const [createdInviteUrl, setCreatedInviteUrl] = useState('');

  // Platform Staff form
  const [staffUid, setStaffUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffPerms, setStaffPerms] = useState<PlatformPermission[]>(['view_overview']);

  // Strictly enforce Academy session verification before rendering or querying
  useEffect(() => {
    if (authReady && (!user || !academySessionVerified)) {
      navigate('/login/academy', true);
    }
  }, [authReady, user, academySessionVerified, navigate]);

  const loadAll = async () => {
    if (!user || !academySessionVerified) return;
    setLoading(true);
    try {
      const [
        schoolsSnap,
        appsSnap,
        invSnap,
        staffSnap,
        auditSnap,
        contactsSnap,
        cfgSnap,
        ccSnap,
        healthSnap,
        histSnap,
        pannSnap,
        ntSnap,
        dtSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'schools'), limit(200))),
        getDocs(query(collection(db, 'school_applications'), limit(200))),
        getDocs(query(collection(db, 'academy_invitations'), limit(200))),
        getDocs(query(collection(db, 'academy_users'), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(150))),
        getDocs(query(collection(db, 'contact_messages'), limit(150))),
        getDoc(doc(db, 'platform_settings', 'config')),
        getDoc(doc(db, 'platform_settings', 'control_center')).catch(() => null),
        getDocs(query(collection(db, 'platform_health_events'), orderBy('createdAt', 'desc'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'config_history'), orderBy('createdAt', 'desc'), limit(60))).catch(() => null),
        getDocs(query(collection(db, 'platform_announcements'), orderBy('createdAt', 'desc'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'notification_templates'), limit(20))).catch(() => null),
        getDocs(query(collection(db, 'document_templates'), limit(20))).catch(() => null),
      ]);

      setSchools(schoolsSnap.docs.map((d) => d.data() as School));
      setApplications(appsSnap.docs.map((d) => d.data() as SchoolApplication));
      setInvitations(invSnap.docs.map((d) => d.data() as AcademyInvitation));
      setPlatformStaff(staffSnap.docs.map((d) => d.data() as AcademyUser));
      setAuditLogs(auditSnap.docs.map((d) => d.data() as AuditLog));
      setContacts(contactsSnap.docs.map((d) => d.data() as ContactMessage));
      if (cfgSnap.exists()) {
        setSettings(cfgSnap.data() as PlatformSettings);
      }
      if (ccSnap && ccSnap.exists()) {
        const merged = mergeGlobalConfig(ccSnap.data() as Partial<GlobalControlConfig>);
        setGlobalConfig(merged);
        setInvExpiryDays(merged.defaultInvitationExpiryDays || 14);
      }
      if (healthSnap) setHealthEvents(healthSnap.docs.map((d) => d.data() as PlatformHealthEvent));
      if (histSnap) setConfigHistory(histSnap.docs.map((d) => d.data() as ConfigHistoryEntry));
      if (pannSnap) setPlatformAnnouncements(pannSnap.docs.map((d) => d.data() as PlatformAnnouncement));
      if (ntSnap) setNotificationTemplates(ntSnap.docs.map((d) => d.data() as NotificationTemplate));
      if (dtSnap) setDocumentTemplates(dtSnap.docs.map((d) => d.data() as DocumentTemplate));

      await Promise.all([refreshPlatformConfig(), refreshSystemStatus()]);
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && academySessionVerified) {
      loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, academySessionVerified]);

  const stats = useMemo(() => {
    const active = schools.filter((s) => s.status === 'Active').length;
    const suspended = schools.filter((s) => s.status === 'Suspended').length;
    const pendingApps = applications.filter((a) => a.status === 'Pending').length;
    const activeInvites = invitations.filter(
      (i) => i.status === 'Active' && i.expiresAtMs > Date.now()
    ).length;
    return {
      totalSchools: schools.length,
      active,
      suspended,
      pendingApps,
      activeInvites,
      totalApplications: applications.length,
      approvedApplications: applications.filter((a) => a.status === 'Approved').length,
      approvalRate:
        applications.length > 0
          ? Math.round(
              (applications.filter((a) => a.status === 'Approved').length / applications.length) *
                100
            )
          : 0,
    };
  }, [schools, applications, invitations]);

  const filteredSchools = useMemo(() => {
    return schools.filter((s) => {
      const matchStatus = schoolStatusFilter === 'All' || s.status === schoolStatusFilter;
      const q = schoolSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.officialEmail.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [schools, schoolStatusFilter, schoolSearch]);

  const districtChartData = useMemo(() => {
    const counts = new Map<string, number>();
    schools.forEach((s) => counts.set(s.district, (counts.get(s.district) || 0) + 1));
    return Array.from(counts.entries())
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [schools]);

  const statusChartData = useMemo(() => {
    const statuses: SchoolStatus[] = ['Active', 'Approved', 'Pending', 'Suspended', 'Rejected', 'Archived'];
    return statuses.map((status) => ({
      status,
      count: schools.filter((s) => s.status === status).length,
    }));
  }, [schools]);

  // --- Actions ---
  const handleDecideApplication = async (decision: 'Approved' | 'Rejected' | 'InfoRequested') => {
    if (!reviewApp || !user) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      let approvedSchoolId = '';
      let ownerInviteUrl = '';

      if (decision === 'Approved') {
        const schoolId = generateId('sch');
        approvedSchoolId = schoolId;
        await setDoc(doc(db, 'schools', schoolId), {
          id: schoolId,
          name: reviewApp.schoolName,
          schoolType: reviewApp.schoolType,
          district: reviewApp.district,
          sector: reviewApp.sector,
          location: reviewApp.location,
          officialEmail: reviewApp.officialEmail,
          ownerName: reviewApp.ownerName,
          ownerUid: '',
          contactPhone: reviewApp.contactPhone,
          status: 'Active',
          suspensionReason: '',
          suspendedByUid: '',
          applicationId: reviewApp.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Issue a school-owner activation invitation bound to the school's official email
        const invId = generateId('sinv');
        await setDoc(doc(db, 'staff_invitations', invId), {
          id: invId,
          schoolId,
          schoolName: reviewApp.schoolName,
          email: reviewApp.officialEmail.toLowerCase(),
          role: 'school_owner',
          departmentId: '',
          status: 'Active',
          expiresAtMs: Date.now() + 30 * 24 * 60 * 60 * 1000,
          createdByUid: user.uid,
          acceptedByUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ownerInviteUrl = `${window.location.origin}/accept-invite?id=${encodeURIComponent(invId)}`;
      }

      await updateDoc(doc(db, 'school_applications', reviewApp.id), {
        status: decision,
        decisionNotes: decisionNotes.trim().slice(0, 1000),
        decidedByUid: user.uid,
        approvedSchoolId,
        updatedAt: serverTimestamp(),
      });

      await recordAuditLog({
        scope: 'platform',
        schoolId: approvedSchoolId,
        actorRole: 'academy_owner',
        action: `application_${decision.toLowerCase()}`,
        targetType: 'school_application',
        targetId: reviewApp.id,
        summary: `${decision} school application for ${reviewApp.schoolName}.`,
        outcome: 'Success',
      });

      setReviewApp(null);
      setDecisionNotes('');
      await loadAll();

      if (decision === 'Approved') {
        const tpl = getNotificationTemplate('school_approved', notificationTemplates);
        const vars = {
          schoolName: reviewApp.schoolName,
          platformName: globalConfig.platformName || 'CIRCA-Management System',
          email: reviewApp.officialEmail,
          notes: decisionNotes.trim() ? `Notes: ${decisionNotes.trim()}` : '',
        };
        const emailResult = await sendBrevoEmail({
          to: reviewApp.officialEmail,
          subject: renderTemplateText(tpl.subject, vars),
          heading: renderTemplateText(tpl.heading, vars),
          message: renderTemplateText(tpl.body, vars),
          actionLabel: 'Activate School Workspace',
          actionUrl: ownerInviteUrl,
        });
        setFeedback({
          tone: emailResult.sent ? 'success' : 'warning',
          text: emailResult.sent
            ? `${reviewApp.schoolName} approved and activation email sent to ${reviewApp.officialEmail} via Brevo. Link: ${ownerInviteUrl}`
            : `${reviewApp.schoolName} approved and workspace created, but email was not sent (${emailResult.error || 'Brevo SMTP unavailable'}). Share this link directly: ${ownerInviteUrl}`,
        });
      } else {
        const tpl = getNotificationTemplate('school_rejected', notificationTemplates);
        const vars = {
          schoolName: reviewApp.schoolName,
          platformName: globalConfig.platformName || 'CIRCA-Management System',
          status: decision,
          notes: decisionNotes.trim() ? `Notes: ${decisionNotes.trim()}` : '',
        };
        const emailResult = await sendBrevoEmail({
          to: reviewApp.officialEmail,
          subject: renderTemplateText(tpl.subject, vars),
          heading: renderTemplateText(tpl.heading, vars),
          message: renderTemplateText(tpl.body, vars),
        });
        setFeedback({
          tone: emailResult.sent ? 'success' : 'warning',
          text: emailResult.sent
            ? `Application marked as ${decision} and email notification sent via Brevo.`
            : `Application marked as ${decision}. Email notification could not be sent (${emailResult.error || 'Brevo SMTP unavailable'}).`,
        });
      }
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSchoolStatusChange = async (school: School, status: SchoolStatus, reason = '') => {
    if (!user) return;
    setActionBusy(true);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'schools', school.id), {
        status,
        suspensionReason: status === 'Suspended' ? reason.trim().slice(0, 1000) : '',
        suspendedByUid: status === 'Suspended' ? user.uid : '',
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        schoolId: school.id,
        actorRole: 'academy_owner',
        action: `school_${status.toLowerCase()}`,
        targetType: 'school',
        targetId: school.id,
        summary: `Changed ${school.name} status to ${status}.${reason ? ` Reason: ${reason}` : ''}`,
        outcome: 'Success',
      });
      setSuspendSchoolTarget(null);
      setSuspendReason('');
      await loadAll();
      const tpl = getNotificationTemplate('school_suspended', notificationTemplates);
      const vars = {
        schoolName: school.name,
        platformName: globalConfig.platformName || 'CIRCA-Management System',
        status,
        notes: reason.trim() ? `Reason: ${reason.trim()}` : '',
      };
      const emailResult = await sendBrevoEmail({
        to: school.officialEmail,
        subject: renderTemplateText(tpl.subject, vars),
        heading: renderTemplateText(tpl.heading, vars),
        message: renderTemplateText(tpl.body, vars),
      });
      setFeedback({
        tone: emailResult.sent ? 'success' : 'warning',
        text: emailResult.sent
          ? `${school.name} status updated to ${status} and notification sent via Brevo.`
          : `${school.name} status updated to ${status}. Email not sent (${emailResult.error || 'Brevo SMTP unavailable'}).`,
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateInvitation = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setActionBusy(true);
    setFeedback(null);
    setCreatedInviteUrl('');
    try {
      const id = generateId('ainv');
      const expiresAtMs = Date.now() + Number(invExpiryDays) * 24 * 60 * 60 * 1000;
      await setDoc(doc(db, 'academy_invitations', id), {
        id,
        label: invLabel.trim().slice(0, 160),
        targetEmail: invTargetEmail.trim().toLowerCase().slice(0, 160),
        maxUses: Math.max(1, Math.min(500, Number(invMaxUses))),
        usedCount: 0,
        status: 'Active',
        expiresAtMs,
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'invitation_created',
        targetType: 'academy_invitation',
        targetId: id,
        summary: `Created school invitation "${invLabel.trim()}".`,
        outcome: 'Success',
      });
      const url = `${window.location.origin}/register-school?invite=${encodeURIComponent(id)}`;
      setCreatedInviteUrl(url);
      setInvLabel('');
      setInvTargetEmail('');
      setInvMaxUses(1);
      await loadAll();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevokeInvitation = async (inv: AcademyInvitation) => {
    setActionBusy(true);
    try {
      await updateDoc(doc(db, 'academy_invitations', inv.id), {
        status: 'Revoked',
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'invitation_revoked',
        targetType: 'academy_invitation',
        targetId: inv.id,
        summary: `Revoked school invitation "${inv.label}".`,
        outcome: 'Success',
      });
      await loadAll();
      setFeedback({ tone: 'success', text: `Invitation "${inv.label}" revoked.` });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSavePlatformStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!staffUid.trim() || !staffEmail.includes('@') || !staffName.trim()) {
      setFeedback({ tone: 'error', text: 'Enter the staff member Firebase UID, email, and name.' });
      return;
    }
    setActionBusy(true);
    try {
      await setDoc(doc(db, 'academy_users', staffUid.trim()), {
        uid: staffUid.trim(),
        email: staffEmail.trim().toLowerCase(),
        displayName: staffName.trim(),
        role: 'platform_staff',
        permissions: staffPerms,
        status: 'Active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'platform_staff_added',
        targetType: 'academy_user',
        targetId: staffUid.trim(),
        summary: `Granted limited platform staff permissions to ${staffEmail.trim()}.`,
        outcome: 'Success',
      });
      setStaffUid('');
      setStaffEmail('');
      setStaffName('');
      await loadAll();
      setFeedback({ tone: 'success', text: 'Platform staff account saved.' });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setActionBusy(false);
    }
  };

  if (!user || !academySessionVerified) {
    return null;
  }

  return (
    <DashboardShell
      brandSubtitle="CIRCA Academy Console"
      headerTitle={NAV_ITEMS.find((n) => n.id === tab)?.label || 'Overview'}
      headerMeta="Central Platform Administration · Verified Owner Session"
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
      headerAction={
        <Button variant="secondary" size="sm" onClick={loadAll} disabled={loading}>
          Refresh Data
        </Button>
      }
    >
      <div className="space-y-6">
        {globalConfig.maintenanceMode && (
          <Alert tone="warning" title="Platform Maintenance Mode is ACTIVE">
            School, staff, and parent dashboards are currently blocked. Turn off Maintenance Mode inside Control Center → General when maintenance is complete.
          </Alert>
        )}
        {feedback && (
          <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
            {feedback.text}
          </Alert>
        )}

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Registered Schools', value: stats.totalSchools },
                { label: 'Active Schools', value: stats.active },
                { label: 'Suspended Schools', value: stats.suspended },
                { label: 'Pending Applications', value: stats.pendingApps },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-2">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Recent Administrative Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('audit')}
                    className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    View all logs
                  </button>
                </div>
                {auditLogs.length === 0 ? (
                  <p className="text-sm text-slate-500 py-6">No audit events recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {auditLogs.slice(0, 6).map((log) => (
                      <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm text-slate-900 font-medium truncate">{log.summary}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {log.actorEmail || log.actorRole} · {formatTimestamp(log.createdAt)}
                          </p>
                        </div>
                        <StatusText status={log.outcome} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Service Configuration Status
                </h2>
                <dl className="divide-y divide-slate-100 text-sm">
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Firebase Project</dt>
                    <dd className="font-mono text-xs text-slate-900">{systemStatus?.firebaseProjectId || 'Connected'}</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Authentication &amp; Database</dt>
                    <dd className="text-xs font-medium text-emerald-700">Firebase</dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Email Service ({systemStatus?.emailProvider || 'Brevo'})</dt>
                    <dd
                      className={`text-xs font-medium ${
                        systemStatus?.emailConfigured ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {systemStatus?.emailConfigured ? 'Configured' : 'Needs Brevo Credentials'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Brevo Endpoint</dt>
                    <dd className="font-mono text-xs text-slate-900">
                      {systemStatus?.smtpHost || 'smtp-relay.brevo.com'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Public School Registration</dt>
                    <dd className="text-xs font-medium text-slate-800">
                      {settings.publicRegistrationEnabled ? 'Enabled' : 'Invitation Only'}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <dt className="text-slate-600">Active School Invitations</dt>
                    <dd className="font-mono text-xs text-slate-900 tabular-nums">{stats.activeInvites}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* SCHOOL MANAGEMENT */}
        {tab === 'schools' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Pending &amp; Recent School Applications
              </h2>
              {applications.length === 0 ? (
                <EmptyState
                  title="No school applications yet"
                  description="When schools submit the registration form or apply through an invitation link, their applications appear here for review."
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                      <tr>
                        <th className="px-4 py-3">School Name</th>
                        <th className="px-4 py-3">District / Type</th>
                        <th className="px-4 py-3">Applicant</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {applications.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{app.schoolName}</div>
                            <div className="text-xs text-slate-500">{app.officialEmail}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {app.district} · {app.schoolType}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <div>{app.ownerName}</div>
                            <div className="text-xs text-slate-500">{app.contactPhone}</div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={app.status} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              variant={app.status === 'Pending' ? 'primary' : 'secondary'}
                              onClick={() => {
                                setReviewApp(app);
                                setDecisionNotes(app.decisionNotes || '');
                              }}
                            >
                              Review
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Registered Schools
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder="Search school, district, email..."
                    className="w-64"
                  />
                  <Select
                    value={schoolStatusFilter}
                    onChange={(e) => setSchoolStatusFilter(e.target.value as 'All' | SchoolStatus)}
                    className="w-40"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Active">Active</option>
                    <option value="Approved">Approved</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Archived">Archived</option>
                  </Select>
                </div>
              </div>

              {filteredSchools.length === 0 ? (
                <EmptyState
                  title="No matching schools"
                  description="Approve a school application to provision an independent school workspace."
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                      <tr>
                        <th className="px-4 py-3">School</th>
                        <th className="px-4 py-3">Location</th>
                        <th className="px-4 py-3">Owner</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredSchools.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{s.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">{s.id}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {s.district}, {s.sector}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <div>{s.ownerName}</div>
                            <div className="text-xs text-slate-500">{s.officialEmail}</div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={s.status} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            {s.status === 'Active' ? (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setSuspendSchoolTarget(s)}
                              >
                                Suspend
                              </Button>
                            ) : s.status === 'Suspended' ? (
                              <Button
                                size="sm"
                                onClick={() => handleSchoolStatusChange(s, 'Active')}
                                disabled={actionBusy}
                              >
                                Restore
                              </Button>
                            ) : null}
                            {s.status !== 'Archived' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleSchoolStatusChange(s, 'Archived')}
                                disabled={actionBusy}
                              >
                                Archive
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* INVITATIONS */}
        {tab === 'invitations' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateInvitation}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start"
            >
              <h2 className="font-display text-base font-semibold text-slate-900">
                Create School Registration Invitation
              </h2>
              <Field label="Invitation Label">
                <Input
                  value={invLabel}
                  onChange={(e) => setInvLabel(e.target.value)}
                  required
                  placeholder="e.g. Kigali Term 1 Cohort"
                />
              </Field>
              <Field label="Target School Email" hint="Optional — locks invitation to one email">
                <Input
                  type="email"
                  value={invTargetEmail}
                  onChange={(e) => setInvTargetEmail(e.target.value)}
                  placeholder="headteacher@school.rw"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Max Uses">
                  <Input
                    type="number"
                    min={1}
                    max={500}
                    value={invMaxUses}
                    onChange={(e) => setInvMaxUses(Number(e.target.value))}
                  />
                </Field>
                <Field label="Expires In (Days)">
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={invExpiryDays}
                    onChange={(e) => setInvExpiryDays(Number(e.target.value))}
                  />
                </Field>
              </div>
              <Button type="submit" disabled={actionBusy} className="w-full">
                Generate Invitation Link
              </Button>
              {createdInviteUrl && (
                <Alert tone="success" title="Invitation created">
                  <div className="break-all font-mono text-xs mt-1">{createdInviteUrl}</div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(createdInviteUrl)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 underline mt-2 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy link
                  </button>
                </Alert>
              )}
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Label</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invitations.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                        No school invitations issued yet.
                      </td>
                    </tr>
                  ) : (
                    invitations.map((inv) => {
                      const url = `${window.location.origin}/register-school?invite=${encodeURIComponent(inv.id)}`;
                      return (
                        <tr key={inv.id}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{inv.label}</div>
                            <div className="text-xs text-slate-500">
                              Expires {new Date(inv.expiresAtMs).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">
                            {inv.usedCount} / {inv.maxUses}
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={inv.status} />
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => navigator.clipboard.writeText(url)}
                            >
                              Copy Link
                            </Button>
                            {inv.status === 'Active' && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => handleRevokeInvitation(inv)}
                              >
                                Revoke
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ANALYTICS */}
        {tab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Applications Received</p>
                <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-1">
                  {stats.totalApplications}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Approved Applications</p>
                <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-1">
                  {stats.approvedApplications}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Approval Rate</p>
                <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-1">
                  {stats.approvalRate}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
                  Schools by Status
                </h2>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
                  Schools by District
                </h2>
                {districtChartData.length === 0 ? (
                  <p className="text-sm text-slate-500 py-20 text-center">
                    No approved schools registered yet.
                  </p>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={districtChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="district" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0284c7" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PLATFORM STAFF */}
        {tab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSavePlatformStaff}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start"
            >
              <h2 className="font-display text-base font-semibold text-slate-900">
                Add Limited Platform Staff
              </h2>
              <p className="text-xs text-slate-500">
                Platform staff never automatically receive access to sensitive school health or discipline records.
              </p>
              <Field label="Firebase Auth UID">
                <Input value={staffUid} onChange={(e) => setStaffUid(e.target.value)} required placeholder="User UID" />
              </Field>
              <Field label="Email Address">
                <Input type="email" value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} required />
              </Field>
              <Field label="Display Name">
                <Input value={staffName} onChange={(e) => setStaffName(e.target.value)} required />
              </Field>
              <div className="space-y-2">
                <p className="text-sm font-medium text-slate-800">Explicit Permissions</p>
                {ALL_PERMS.map((perm) => (
                  <label key={perm.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={staffPerms.includes(perm.id)}
                      onChange={(e) =>
                        setStaffPerms((prev) =>
                          e.target.checked
                            ? [...prev, perm.id]
                            : prev.filter((p) => p !== perm.id)
                        )
                      }
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
              <Button type="submit" disabled={actionBusy} className="w-full">
                Save Platform Staff Account
              </Button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Permissions</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {platformStaff.map((st) => (
                    <tr key={st.uid}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{st.displayName}</div>
                        <div className="text-xs text-slate-500">{st.email}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {st.role === 'academy_owner' ? 'Academy Owner' : 'Platform Staff'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {st.permissions.join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={st.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* AUDIT LOGS */}
        {tab === 'audit' && (
          <div className="space-y-4">
            <Input
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Filter audit logs by actor, action, or summary..."
              className="max-w-md"
            />
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Summary</th>
                    <th className="px-4 py-3">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs
                    .filter((l) => {
                      const q = auditSearch.trim().toLowerCase();
                      return (
                        !q ||
                        l.actorEmail.toLowerCase().includes(q) ||
                        l.action.toLowerCase().includes(q) ||
                        l.summary.toLowerCase().includes(q)
                      );
                    })
                    .map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {formatTimestamp(l.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">{l.actorEmail || l.actorRole}</td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-800">{l.action}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-md">{l.summary}</td>
                        <td className="px-4 py-3">
                          <StatusText status={l.outcome} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CONTACT INQUIRIES */}
        {tab === 'contacts' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Sender</th>
                  <th className="px-4 py-3">Subject &amp; Message</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contacts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                      No public contact inquiries received yet.
                    </td>
                  </tr>
                ) : (
                  contacts.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.email}</div>
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        <div className="font-medium text-slate-800">{c.subject}</div>
                        <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">{c.message}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={c.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            setFeedback(null);
                            try {
                              const next = c.status === 'New' ? 'Reviewed' : 'Closed';
                              await updateDoc(doc(db, 'contact_messages', c.id), { status: next });
                              await recordAuditLog({
                                scope: 'platform',
                                actorRole: 'academy_owner',
                                action: 'contact_status_updated',
                                targetType: 'contact_message',
                                targetId: c.id,
                                summary: `Updated inquiry from ${c.email} to ${next}.`,
                                outcome: 'Success',
                              });
                              await loadAll();
                            } catch (err) {
                              setFeedback({ tone: 'error', text: parseFriendlyError(err) });
                            }
                          }}
                        >
                          Mark {c.status === 'New' ? 'Reviewed' : 'Closed'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ADVANCED PLATFORM CONTROL CENTER (16 CATEGORIES) */}
        {tab === 'settings' && (
          <AdvancedSettingsCenter
            globalConfig={globalConfig}
            schools={schools}
            platformStaff={platformStaff}
            auditLogs={auditLogs}
            healthEvents={healthEvents}
            configHistory={configHistory}
            platformAnnouncements={platformAnnouncements}
            notificationTemplates={notificationTemplates}
            documentTemplates={documentTemplates}
            systemStatus={systemStatus}
            actorUid={user.uid}
            actorEmail={user.email || ''}
            onSchoolStatusAction={(school, status) => {
              if (status === 'Suspended') {
                setSuspendSchoolTarget(school);
              } else {
                handleSchoolStatusChange(school, status);
              }
            }}
            onJumpToTab={(tabId) => setTab(tabId)}
            onReloadAll={loadAll}
          />
        )}
      </div>

      {/* Review Application Modal */}
      <Modal
        open={Boolean(reviewApp)}
        title={`Review Application — ${reviewApp?.schoolName || ''}`}
        onClose={() => setReviewApp(null)}
        maxWidth="max-w-xl"
      >
        {reviewApp && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-md p-4">
              <div><dt className="text-xs text-slate-500">Type</dt><dd className="font-medium text-slate-900">{reviewApp.schoolType}</dd></div>
              <div><dt className="text-xs text-slate-500">Location</dt><dd className="font-medium text-slate-900">{reviewApp.district}, {reviewApp.sector}</dd></div>
              <div><dt className="text-xs text-slate-500">Official Email</dt><dd className="font-medium text-slate-900">{reviewApp.officialEmail}</dd></div>
              <div><dt className="text-xs text-slate-500">Applicant</dt><dd className="font-medium text-slate-900">{reviewApp.ownerName} ({reviewApp.ownerPosition})</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500">Phone</dt><dd className="font-medium text-slate-900">{reviewApp.contactPhone}</dd></div>
              {reviewApp.additionalInfo && (
                <div className="col-span-2"><dt className="text-xs text-slate-500">Additional Notes</dt><dd className="text-slate-700 mt-0.5">{reviewApp.additionalInfo}</dd></div>
              )}
            </dl>
            <Field label="Decision Notes">
              <Textarea
                rows={3}
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="Include approval notes, rejection reasons, or requested details..."
              />
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" disabled={actionBusy} onClick={() => handleDecideApplication('InfoRequested')}>
                Request Info
              </Button>
              <Button variant="danger" disabled={actionBusy} onClick={() => handleDecideApplication('Rejected')}>
                Reject
              </Button>
              <Button disabled={actionBusy} onClick={() => handleDecideApplication('Approved')}>
                Approve &amp; Create School
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Suspend School Modal */}
      <Modal
        open={Boolean(suspendSchoolTarget)}
        title={`Suspend ${suspendSchoolTarget?.name || ''}`}
        onClose={() => setSuspendSchoolTarget(null)}
      >
        {suspendSchoolTarget && (
          <div className="space-y-4">
            <Alert tone="warning">
              Suspending this school immediately blocks all protected database reads and writes for its users. Existing records are preserved.
            </Alert>
            <Field label="Suspension Reason">
              <Textarea
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                required
                placeholder="Explain the administrative or compliance reason..."
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSuspendSchoolTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={actionBusy || suspendReason.trim().length < 3}
                onClick={() => handleSchoolStatusChange(suspendSchoolTarget, 'Suspended', suspendReason)}
              >
                Confirm Suspension
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
