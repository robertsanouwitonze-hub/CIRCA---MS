import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Blocks,
  Building2,
  Calendar,
  ClipboardList,
  CreditCard,
  Database,
  Download,
  FileText,
  GitBranch,
  Globe,
  History,
  Lock,
  Plug,
  Search,
  Settings,
  Users,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Alert, Button, Field, Input, Modal, Select, StatusText, Textarea } from '../ui';
import {
  DEFAULT_GLOBAL_CONTROL_CONFIG,
  MODULE_METADATA,
  downloadCsvFile,
  downloadJsonFile,
  mergeGlobalConfig,
  toPlainSnapshot,
} from '../../lib/controlCenter';
import { db, formatTimestamp, generateId, parseFriendlyError, recordAuditLog } from '../../lib/firebase';
import { SchoolOverridesPanel } from './SchoolOverridesPanel';
import { NotificationsAndAnnouncementsPanel } from './NotificationsAndAnnouncementsPanel';
import { DocumentTemplatesPanel } from './DocumentTemplatesPanel';
import { ConfigHistoryPanel, MonitoringPanel } from './MonitoringAndHistoryPanel';
import {
  ACADEMY_OWNER_EMAIL,
  type AcademyUser,
  type AuditLog,
  type ConfigHistoryEntry,
  type ControlCenterCategoryId,
  type DocumentTemplate,
  type GlobalControlConfig,
  type NotificationTemplate,
  type PermissionCategoryKey,
  type PlatformAnnouncement,
  type PlatformHealthEvent,
  type School,
  type SchoolStatus,
  type SubscriptionTier,
  type SystemServiceStatus,
} from '../../types/circa';

interface CategoryMeta {
  id: ControlCenterCategoryId;
  label: string;
  description: string;
  keywords: string;
  icon: typeof Settings;
  sensitive?: boolean;
}

const CATEGORIES: CategoryMeta[] = [
  { id: 'general', label: 'General', description: 'Platform identity, public registration, maintenance mode, and support details.', keywords: 'name tagline registration maintenance support expiry', icon: Settings, sensitive: true },
  { id: 'schools', label: 'Schools', description: 'Per-school overrides, plan tiers, pilot enrollment, module locks, and status controls.', keywords: 'override school suspend reactivate pilot limit tier', icon: Building2 },
  { id: 'users', label: 'Users', description: 'Single Academy owner policy, platform staff directory, and adult-only account rule.', keywords: 'owner staff roles rbac adult student login', icon: Users },
  { id: 'security', label: 'Security', description: 'Session timeout, email verification flags, approval rules, and import caps.', keywords: 'session timeout password verification self approval import', icon: Lock, sensitive: true },
  { id: 'modules', label: 'Modules', description: 'Global module switches, feature flags, and pilot release controls.', keywords: 'modules feature flags pilot toggle permissions health discipline', icon: Blocks, sensitive: true },
  { id: 'notifications', label: 'Notifications', description: 'Brevo email delivery status, editable email templates, and platform announcements.', keywords: 'brevo email templates announcements broadcast', icon: Bell },
  { id: 'workflows', label: 'Workflows', description: 'Default permission approval policy matrix and guardian notification rules.', keywords: 'workflow approval exit pass medical leave pickup', icon: GitBranch },
  { id: 'data', label: 'Data', description: 'Retention policies, storage quotas, and JSON configuration backup download.', keywords: 'retention backup export storage archive json', icon: Database },
  { id: 'analytics', label: 'Analytics', description: 'Platform KPI snapshot and downloadable CSV/JSON school directory reports.', keywords: 'report export csv json metrics stats', icon: BarChart3 },
  { id: 'documents', label: 'Documents', description: 'Official confirmation formats for permission slips, certificates, and reports.', keywords: 'template permission slip print header footer', icon: FileText },
  { id: 'academic', label: 'Academic Configuration', description: 'Active academic year, current term, and term calendar dates.', keywords: 'academic year term calendar dates schedule', icon: Calendar },
  { id: 'monitoring', label: 'Monitoring', description: 'Platform health events, runtime errors, and service connectivity checks.', keywords: 'health errors logs monitoring status', icon: Activity },
  { id: 'subscriptions', label: 'Subscriptions', description: 'Resource limit tiers for Pilot, Standard, and Enterprise schools.', keywords: 'plan tier pilot standard enterprise quota limit', icon: CreditCard },
  { id: 'integrations', label: 'Integrations', description: 'Read-only readiness status for Firebase, Brevo, Vercel API, and App Check.', keywords: 'firebase brevo smtp api vercel appcheck', icon: Plug },
  { id: 'audit', label: 'Audit Logs', description: 'Searchable administrative and configuration change logs with CSV export.', keywords: 'audit logs history compliance security export', icon: ClipboardList },
  { id: 'localization', label: 'Localization', description: 'Default language, timezone, date format, country, and currency settings.', keywords: 'language timezone date format country currency rwanda', icon: Globe },
];

const PERM_CATEGORIES: PermissionCategoryKey[] = [
  'Exit Pass',
  'Medical Leave',
  'Event Participation',
  'Parent Pickup',
  'Other',
];

const GLOBAL_SAVE_CATEGORIES = new Set<ControlCenterCategoryId>([
  'general',
  'security',
  'modules',
  'workflows',
  'data',
  'academic',
  'subscriptions',
  'localization',
]);

export function AdvancedSettingsCenter({
  globalConfig,
  schools,
  platformStaff,
  auditLogs,
  healthEvents,
  configHistory,
  platformAnnouncements,
  notificationTemplates,
  documentTemplates,
  systemStatus,
  actorUid,
  actorEmail,
  onSchoolStatusAction,
  onJumpToTab,
  onReloadAll,
}: {
  globalConfig: GlobalControlConfig;
  schools: School[];
  platformStaff: AcademyUser[];
  auditLogs: AuditLog[];
  healthEvents: PlatformHealthEvent[];
  configHistory: ConfigHistoryEntry[];
  platformAnnouncements: PlatformAnnouncement[];
  notificationTemplates: NotificationTemplate[];
  documentTemplates: DocumentTemplate[];
  systemStatus: SystemServiceStatus | null;
  actorUid: string;
  actorEmail: string;
  onSchoolStatusAction: (school: School, status: SchoolStatus) => void;
  onJumpToTab: (tabId: string) => void;
  onReloadAll: () => Promise<void>;
}) {
  const [category, setCategory] = useState<ControlCenterCategoryId>('general');
  const [showHistory, setShowHistory] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<GlobalControlConfig>(() => mergeGlobalConfig(globalConfig));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [auditFilter, setAuditFilter] = useState('');

  useEffect(() => {
    if (!dirty) {
      setDraft(mergeGlobalConfig(globalConfig));
    }
  }, [globalConfig, dirty]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q)
    );
  }, [search]);

  const activeMeta = CATEGORIES.find((c) => c.id === category) || CATEGORIES[0];

  const updateDraft = (patch: Partial<GlobalControlConfig>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const persistGlobalConfig = async (
    nextConfig: GlobalControlConfig,
    summaryText: string,
    catLabel: string
  ) => {
    setSaving(true);
    setFeedback(null);
    try {
      const nextVersion = (globalConfig.configVersion || 1) + 1;
      const cleanEmail = nextConfig.supportEmail.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setFeedback({ tone: 'error', text: 'Please provide a valid support email address.' });
        return;
      }

      const payload: GlobalControlConfig = {
        ...nextConfig,
        platformName: nextConfig.platformName.trim().slice(0, 120) || 'CIRCA-Management System',
        tagline: nextConfig.tagline.trim().slice(0, 240),
        maintenanceMessage: nextConfig.maintenanceMessage.trim().slice(0, 600),
        supportEmail: cleanEmail,
        supportPhone: nextConfig.supportPhone.trim().slice(0, 40),
        securityNotes: nextConfig.securityNotes.trim().slice(0, 1000),
        defaultInvitationExpiryDays: Math.max(1, Math.min(365, Math.round(Number(nextConfig.defaultInvitationExpiryDays) || 14))),
        sessionTimeoutMinutes: Math.max(15, Math.min(1440, Math.round(Number(nextConfig.sessionTimeoutMinutes) || 120))),
        maxImportRows: Math.max(10, Math.min(5000, Math.round(Number(nextConfig.maxImportRows) || 500))),
        passwordMinLength: Math.max(6, Math.min(32, Math.round(Number(nextConfig.passwordMinLength) || 8))),
        defaultMaxStudents: Math.max(10, Math.min(20000, Math.round(Number(nextConfig.defaultMaxStudents) || 1000))),
        defaultMaxStaff: Math.max(5, Math.min(2000, Math.round(Number(nextConfig.defaultMaxStaff) || 100))),
        defaultMaxClassrooms: Math.max(1, Math.min(500, Math.round(Number(nextConfig.defaultMaxClassrooms) || 40))),
        defaultMaxDepartments: Math.max(1, Math.min(200, Math.round(Number(nextConfig.defaultMaxDepartments) || 15))),
        maxSchoolsAllowed: Math.max(1, Math.min(10000, Math.round(Number(nextConfig.maxSchoolsAllowed) || 100))),
        auditRetentionDays: Math.max(30, Math.min(3650, Math.round(Number(nextConfig.auditRetentionDays) || 365))),
        permissionRetentionDays: Math.max(30, Math.min(3650, Math.round(Number(nextConfig.permissionRetentionDays) || 180))),
        healthRetentionDays: Math.max(7, Math.min(3650, Math.round(Number(nextConfig.healthRetentionDays) || 90))),
        autoArchiveSuspendedDays: Math.max(7, Math.min(3650, Math.round(Number(nextConfig.autoArchiveSuspendedDays) || 90))),
        storageQuotaMbPerSchool: Math.max(50, Math.min(50000, Math.round(Number(nextConfig.storageQuotaMbPerSchool) || 500))),
        currentAcademicYear: nextConfig.currentAcademicYear.trim().slice(0, 20) || '2026',
        currentTerm: nextConfig.currentTerm.trim().slice(0, 40) || 'Term 1',
        timezone: nextConfig.timezone.trim().slice(0, 80) || 'Africa/Kigali',
        country: nextConfig.country.trim().slice(0, 80) || 'Rwanda',
        currency: nextConfig.currency.trim().slice(0, 12) || 'RWF',
        configVersion: nextVersion,
        updatedByUid: actorUid,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'platform_settings', 'control_center'), payload);

      // Keep legacy platform_settings/config synced for backward compatibility & Firestore rules
      await setDoc(doc(db, 'platform_settings', 'config'), {
        platformName: payload.platformName,
        publicRegistrationEnabled: payload.publicRegistrationEnabled,
        defaultInvitationExpiryDays: payload.defaultInvitationExpiryDays,
        supportEmail: payload.supportEmail,
        supportPhone: payload.supportPhone,
        securityNotes: payload.securityNotes,
        updatedAt: serverTimestamp(),
      });

      const histId = generateId('chist');
      await setDoc(doc(db, 'config_history', histId), {
        id: histId,
        scope: 'global',
        schoolId: '',
        category: catLabel,
        versionLabel: `v${nextVersion}`,
        changeSummary: summaryText,
        snapshot: toPlainSnapshot({ ...payload, updatedAt: null }),
        actorUid,
        actorEmail,
        createdAt: serverTimestamp(),
      });

      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'control_center_updated',
        targetType: 'platform_settings',
        targetId: 'control_center',
        summary: `v${nextVersion} (${catLabel}): ${summaryText}`,
        outcome: 'Success',
      });

      setDirty(false);
      await onReloadAll();
      setFeedback({ tone: 'success', text: `Platform configuration v${nextVersion} saved and snapshot recorded.` });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (activeMeta.sensitive) {
      setConfirmSaveOpen(true);
    } else {
      persistGlobalConfig(draft, `Updated ${activeMeta.label} settings.`, activeMeta.id);
    }
  };

  const handleRestoreSnapshot = async (entry: ConfigHistoryEntry) => {
    if (entry.scope === 'global') {
      const merged = mergeGlobalConfig(entry.snapshot as Partial<GlobalControlConfig>);
      await persistGlobalConfig(
        merged,
        `Restored global configuration from ${entry.versionLabel}.`,
        'rollback'
      );
      setShowHistory(false);
      return;
    }
    if (entry.scope === 'school' && entry.schoolId) {
      setSaving(true);
      setFeedback(null);
      try {
        await setDoc(doc(db, 'school_settings', entry.schoolId), {
          ...entry.snapshot,
          schoolId: entry.schoolId,
          updatedByUid: actorUid,
          updatedAt: serverTimestamp(),
        });
        await recordAuditLog({
          scope: 'platform',
          schoolId: entry.schoolId,
          actorRole: 'academy_owner',
          action: 'school_settings_restored',
          targetType: 'school_settings',
          targetId: entry.schoolId,
          summary: `Restored school overrides from ${entry.versionLabel}.`,
          outcome: 'Success',
        });
        await onReloadAll();
        setShowHistory(false);
        setFeedback({ tone: 'success', text: `Restored school overrides from ${entry.versionLabel}.` });
      } catch (err) {
        setFeedback({ tone: 'error', text: parseFriendlyError(err) });
      } finally {
        setSaving(false);
      }
    }
  };

  const filteredAudit = useMemo(() => {
    const q = auditFilter.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        l.scope.toLowerCase().includes(q)
    );
  }, [auditLogs, auditFilter]);

  return (
    <div className="space-y-5">
      {/* Control Center Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Advanced Platform Control Center
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Version <span className="font-mono font-semibold text-slate-800">v{globalConfig.configVersion || 1}</span> ·
            16 configuration domains · Global and school overrides stored separately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search settings..."
              className="pl-8 w-52 text-xs py-1.5"
            />
          </div>
          <Button
            size="sm"
            variant={showHistory ? 'primary' : 'secondary'}
            onClick={() => setShowHistory((p) => !p)}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            {showHistory ? 'Back to Settings' : `History (${configHistory.length})`}
          </Button>
          {dirty && GLOBAL_SAVE_CATEGORIES.has(category) && !showHistory && (
            <Button size="sm" onClick={handleSaveClick} disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      {showHistory ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <ConfigHistoryPanel
            history={configHistory}
            onRestore={handleRestoreSnapshot}
            busy={saving}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 16-Category Nav */}
          <nav
            aria-label="Control Center Categories"
            className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-2 flex lg:flex-col gap-0.5 overflow-x-auto"
          >
            {filteredCategories.map((c) => {
              const Icon = c.icon;
              const active = c.id === category;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    setFeedback(null);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md whitespace-nowrap text-left transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-sky-50 text-blue-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} aria-hidden="true" />
                  <span>{c.label}</span>
                </button>
              );
            })}
            {filteredCategories.length === 0 && (
              <p className="text-xs text-slate-500 p-3">No matching categories.</p>
            )}
          </nav>

          {/* Active Category Panel */}
          <div className="lg:col-span-9 bg-white border border-slate-200 rounded-lg p-6 space-y-6 min-w-0">
            <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {activeMeta.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{activeMeta.description}</p>
              </div>
              {GLOBAL_SAVE_CATEGORIES.has(category) && (
                <div className="flex items-center gap-2 shrink-0">
                  {dirty && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setDraft(mergeGlobalConfig(globalConfig));
                        setDirty(false);
                      }}
                    >
                      Discard
                    </Button>
                  )}
                  <Button size="sm" onClick={handleSaveClick} disabled={saving || !dirty}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              )}
            </div>

            {/* 1. GENERAL */}
            {category === 'general' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Platform Name">
                    <Input
                      value={draft.platformName}
                      onChange={(e) => updateDraft({ platformName: e.target.value })}
                    />
                  </Field>
                  <Field label="Support Email">
                    <Input
                      type="email"
                      value={draft.supportEmail}
                      onChange={(e) => updateDraft({ supportEmail: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="Platform Tagline">
                  <Input
                    value={draft.tagline}
                    onChange={(e) => updateDraft({ tagline: e.target.value })}
                  />
                </Field>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Support Phone">
                    <Input
                      value={draft.supportPhone}
                      onChange={(e) => updateDraft({ supportPhone: e.target.value })}
                    />
                  </Field>
                  <Field label="Default Invitation Expiry (Days)">
                    <Input
                      type="number"
                      min={1}
                      max={365}
                      value={draft.defaultInvitationExpiryDays}
                      onChange={(e) =>
                        updateDraft({ defaultInvitationExpiryDays: Number(e.target.value) })
                      }
                    />
                  </Field>
                </div>
                <label className="flex items-start gap-3 text-sm text-slate-800 cursor-pointer border border-slate-200 rounded-md p-3.5">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={draft.publicRegistrationEnabled}
                    onChange={(e) => updateDraft({ publicRegistrationEnabled: e.target.checked })}
                  />
                  <div>
                    <p className="font-medium">Allow public school registration requests</p>
                    <p className="text-xs text-slate-500">Enforced directly by Firestore Security Rules on school_applications.</p>
                  </div>
                </label>

                <div className="border border-amber-200 bg-amber-50/50 rounded-md p-4 space-y-3">
                  <label className="flex items-start gap-3 text-sm text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={draft.maintenanceMode}
                      onChange={(e) => updateDraft({ maintenanceMode: e.target.checked })}
                    />
                    <div>
                      <p className="font-semibold text-amber-950">Enable Platform Maintenance Mode</p>
                      <p className="text-xs text-amber-900/80">
                        Immediately blocks school, staff, and parent dashboards with the message below. CIRCA Academy Owner keeps full access.
                      </p>
                    </div>
                  </label>
                  <Field label="Maintenance Message">
                    <Textarea
                      rows={2}
                      value={draft.maintenanceMessage}
                      onChange={(e) => updateDraft({ maintenanceMessage: e.target.value })}
                    />
                  </Field>
                </div>

                <Field label="Operational & Security Notes">
                  <Textarea
                    rows={3}
                    value={draft.securityNotes}
                    onChange={(e) => updateDraft({ securityNotes: e.target.value })}
                  />
                </Field>
              </div>
            )}

            {/* 2. SCHOOLS */}
            {category === 'schools' && (
              <SchoolOverridesPanel
                schools={schools}
                globalConfig={globalConfig}
                actorUid={actorUid}
                actorEmail={actorEmail}
                onStatusAction={onSchoolStatusAction}
                onRefresh={onReloadAll}
              />
            )}

            {/* 3. USERS */}
            {category === 'users' && (
              <div className="space-y-5">
                <Alert tone="info" title="Single Academy Owner lock enforced">
                  Public Academy Owner registration is permanently disabled. Only{' '}
                  <span className="font-mono font-semibold">{ACADEMY_OWNER_EMAIL}</span> may hold the{' '}
                  <span className="font-mono">academy_owner</span> role.
                </Alert>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Academy Owner Accounts</p>
                    <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">1</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Platform Staff Accounts</p>
                    <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">
                      {platformStaff.filter((p) => p.role === 'platform_staff').length}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Student Login Accounts</p>
                    <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">0</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Students never receive login accounts on CIRCA-Management System. Manage delegated limited platform staff accounts inside the Platform Staff tab.
                </p>
                <Button size="sm" variant="secondary" onClick={() => onJumpToTab('staff')}>
                  Open Platform Staff Management
                </Button>
              </div>
            )}

            {/* 4. SECURITY */}
            {category === 'security' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Field label="Academy Session Timeout (min)" hint="15 – 1440 minutes (auto sign-out)">
                    <Input
                      type="number"
                      min={15}
                      max={1440}
                      value={draft.sessionTimeoutMinutes}
                      onChange={(e) => updateDraft({ sessionTimeoutMinutes: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Minimum Password Length" hint="Enforced in signup forms (also mirror in Firebase Auth)">
                    <Input
                      type="number"
                      min={6}
                      max={32}
                      value={draft.passwordMinLength}
                      onChange={(e) => updateDraft({ passwordMinLength: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Max Student Import Rows" hint="Per Excel upload batch">
                    <Input
                      type="number"
                      min={10}
                      max={5000}
                      value={draft.maxImportRows}
                      onChange={(e) => updateDraft({ maxImportRows: Number(e.target.value) })}
                    />
                  </Field>
                </div>
                <div className="space-y-3">
                  {[
                    {
                      key: 'enforceEmailVerificationForStaff' as const,
                      label: 'Require email verification notice for newly created staff accounts',
                      desc: 'Displays verification enforcement banner before staff unlock protected actions.',
                    },
                    {
                      key: 'enforceEmailVerificationForInvites' as const,
                      label: 'Flag unverified emails during invitation acceptance',
                      desc: 'Encourages invited users to verify their inbox immediately after sign-up.',
                    },
                    {
                      key: 'preventSelfApproval' as const,
                      label: 'Prevent non-owner staff from approving their own permission requests',
                      desc: 'Also hard-enforced in deployed Firestore Security Rules.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-md cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={draft[item.key]}
                        onChange={(e) => updateDraft({ [item.key]: e.target.checked })}
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
                <Alert tone="info" title="Firebase Console security reminder">
                  MFA, password policy enforcement at the identity provider level, and Firebase App Check (reCAPTCHA Enterprise) are configured in Firebase Console. Health and discipline records remain strictly isolated from Academy dashboards by Firestore Security Rules.
                </Alert>
              </div>
            )}

            {/* 5. MODULES & FEATURE FLAGS */}
            {category === 'modules' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">Global Module Switches</h4>
                  <p className="text-xs text-slate-500">
                    Disabling a module globally immediately hides and disables it across every school, staff, and parent dashboard.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {MODULE_METADATA.map((mod) => (
                      <label
                        key={mod.key}
                        className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={draft.globalModules[mod.key]}
                          onChange={(e) =>
                            updateDraft({
                              globalModules: {
                                ...draft.globalModules,
                                [mod.key]: e.target.checked,
                              },
                            })
                          }
                        />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{mod.label}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{mod.description}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-5 space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">Feature Flags &amp; Pilot Releases</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[
                      { key: 'pilotModeEnabled' as const, label: 'Pilot Program Mode', desc: 'Allows enrolling schools into the controlled pilot cohort.' },
                      { key: 'enableAutoExpiry' as const, label: 'Auto-Expire Invitations', desc: 'Enforces expiry timestamp checks across invitation acceptance.' },
                      { key: 'enableAdvancedAnalytics' as const, label: 'Advanced Analytics Charts', desc: 'Enables district and status charts in Academy Analytics.' },
                      { key: 'enableQrVerification' as const, label: 'QR Slip Verification (Pilot Flag)', desc: 'Marks QR verification capability ready for pilot rollout.' },
                      { key: 'enableBulkAttendance' as const, label: 'Bulk Attendance Mode (Pilot Flag)', desc: 'Marks bulk attendance rollout flag for pilot testing.' },
                    ].map((flag) => (
                      <label
                        key={flag.key}
                        className="flex items-start gap-3 p-3.5 border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={draft.featureFlags[flag.key]}
                          onChange={(e) =>
                            updateDraft({
                              featureFlags: {
                                ...draft.featureFlags,
                                [flag.key]: e.target.checked,
                              },
                            })
                          }
                        />
                        <div>
                          <p className="text-sm font-medium text-slate-900">{flag.label}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{flag.desc}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6. NOTIFICATIONS */}
            {category === 'notifications' && (
              <NotificationsAndAnnouncementsPanel
                systemStatus={systemStatus}
                templates={notificationTemplates}
                announcements={platformAnnouncements}
                actorUid={actorUid}
                onReload={onReloadAll}
              />
            )}

            {/* 7. WORKFLOWS */}
            {category === 'workflows' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-500">
                  Configure default approval routing, guardian notice preference, and validity window for each student permission category. Firestore Security Rules remain the authoritative RBAC gate.
                </p>
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5">Default Approver</th>
                        <th className="px-4 py-2.5">Valid Hours</th>
                        <th className="px-4 py-2.5">Guardian Notice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {PERM_CATEGORIES.map((cat) => {
                        const rule = draft.defaultPermissionWorkflows[cat];
                        return (
                          <tr key={cat}>
                            <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{cat}</td>
                            <td className="px-4 py-3">
                              <Select
                                value={rule.approverRole}
                                onChange={(e) =>
                                  updateDraft({
                                    defaultPermissionWorkflows: {
                                      ...draft.defaultPermissionWorkflows,
                                      [cat]: {
                                        ...rule,
                                        approverRole: e.target.value as typeof rule.approverRole,
                                      },
                                    },
                                  })
                                }
                              >
                                <option value="school_owner">School Owner</option>
                                <option value="academic_staff">Academic Staff</option>
                                <option value="discipline_officer">Discipline Officer</option>
                                <option value="health_officer">Health Officer</option>
                              </Select>
                            </td>
                            <td className="px-4 py-3 w-32">
                              <Input
                                type="number"
                                min={1}
                                max={720}
                                value={rule.defaultValidHours}
                                onChange={(e) =>
                                  updateDraft({
                                    defaultPermissionWorkflows: {
                                      ...draft.defaultPermissionWorkflows,
                                      [cat]: {
                                        ...rule,
                                        defaultValidHours: Math.max(1, Math.min(720, Number(e.target.value) || 4)),
                                      },
                                    },
                                  })
                                }
                              />
                            </td>
                            <td className="px-4 py-3">
                              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={rule.requireGuardianNotice}
                                  onChange={(e) =>
                                    updateDraft({
                                      defaultPermissionWorkflows: {
                                        ...draft.defaultPermissionWorkflows,
                                        [cat]: {
                                          ...rule,
                                          requireGuardianNotice: e.target.checked,
                                        },
                                      },
                                    })
                                  }
                                />
                                <span>Recommended</span>
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 8. DATA & RETENTION */}
            {category === 'data' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Field label="Audit Log Retention (Days)">
                    <Input
                      type="number"
                      min={30}
                      max={3650}
                      value={draft.auditRetentionDays}
                      onChange={(e) => updateDraft({ auditRetentionDays: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Permission Record Retention (Days)">
                    <Input
                      type="number"
                      min={30}
                      max={3650}
                      value={draft.permissionRetentionDays}
                      onChange={(e) => updateDraft({ permissionRetentionDays: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Health Event Retention (Days)">
                    <Input
                      type="number"
                      min={7}
                      max={3650}
                      value={draft.healthRetentionDays}
                      onChange={(e) => updateDraft({ healthRetentionDays: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Auto-Archive Suspended Schools (Days)">
                    <Input
                      type="number"
                      min={7}
                      max={3650}
                      value={draft.autoArchiveSuspendedDays}
                      onChange={(e) => updateDraft({ autoArchiveSuspendedDays: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Default Storage Quota / School (MB)">
                    <Input
                      type="number"
                      min={50}
                      max={50000}
                      value={draft.storageQuotaMbPerSchool}
                      onChange={(e) => updateDraft({ storageQuotaMbPerSchool: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Max Registered Schools Allowed">
                    <Input
                      type="number"
                      min={1}
                      max={10000}
                      value={draft.maxSchoolsAllowed}
                      onChange={(e) => updateDraft({ maxSchoolsAllowed: Number(e.target.value) })}
                    />
                  </Field>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Export Platform Configuration Backup</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Downloads global config, notification templates, and document templates as JSON (no student/medical/secret data included).
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadJsonFile(
                        `circa-config-v${globalConfig.configVersion || 1}-${new Date().toISOString().slice(0, 10)}.json`,
                        {
                          exportedAt: new Date().toISOString(),
                          globalConfig: toPlainSnapshot(globalConfig),
                          notificationTemplates: notificationTemplates.map(toPlainSnapshot),
                          documentTemplates: documentTemplates.map(toPlainSnapshot),
                        }
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export JSON
                  </Button>
                </div>
              </div>
            )}

            {/* 9. ANALYTICS */}
            {category === 'analytics' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Registered Schools</p>
                    <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">{schools.length}</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Active</p>
                    <p className="font-display text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
                      {schools.filter((s) => s.status === 'Active').length}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Suspended</p>
                    <p className="font-display text-2xl font-semibold text-red-700 tabular-nums mt-1">
                      {schools.filter((s) => s.status === 'Suspended').length}
                    </p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                    <p className="text-xs text-slate-500">Config Snapshots</p>
                    <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">{configHistory.length}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  Reports intentionally exclude private student, medical, and discipline records to maintain school data privacy.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadCsvFile(
                        `circa-schools-report-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['School ID', 'Name', 'Type', 'District', 'Sector', 'Owner', 'Official Email', 'Status'],
                        schools.map((s) => [s.id, s.name, s.schoolType, s.district, s.sector, s.ownerName, s.officialEmail, s.status])
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export Schools CSV
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadJsonFile(`circa-platform-summary-${new Date().toISOString().slice(0, 10)}.json`, {
                        generatedAt: new Date().toISOString(),
                        totalSchools: schools.length,
                        activeSchools: schools.filter((s) => s.status === 'Active').length,
                        suspendedSchools: schools.filter((s) => s.status === 'Suspended').length,
                        schools: schools.map((s) => ({
                          id: s.id,
                          name: s.name,
                          district: s.district,
                          status: s.status,
                          schoolType: s.schoolType,
                        })),
                      })
                    }
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export Summary JSON
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onJumpToTab('analytics')}>
                    Open Charts View
                  </Button>
                </div>
              </div>
            )}

            {/* 10. DOCUMENTS */}
            {category === 'documents' && (
              <DocumentTemplatesPanel
                templates={documentTemplates}
                actorUid={actorUid}
                onReload={onReloadAll}
              />
            )}

            {/* 11. ACADEMIC CONFIGURATION */}
            {category === 'academic' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Current Academic Year">
                    <Input
                      value={draft.currentAcademicYear}
                      onChange={(e) => updateDraft({ currentAcademicYear: e.target.value })}
                    />
                  </Field>
                  <Field label="Current Active Term">
                    <Select
                      value={draft.currentTerm}
                      onChange={(e) => updateDraft({ currentTerm: e.target.value })}
                    >
                      {draft.terms.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-900">Academic Term Calendar</h4>
                  {draft.terms.map((t, idx) => (
                    <div
                      key={t.id}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 border border-slate-200 rounded-md"
                    >
                      <Field label="Term Name">
                        <Input
                          value={t.name}
                          onChange={(e) => {
                            const next = [...draft.terms];
                            next[idx] = { ...t, name: e.target.value };
                            updateDraft({ terms: next });
                          }}
                        />
                      </Field>
                      <Field label="Start Date">
                        <Input
                          type="date"
                          value={t.startDate}
                          onChange={(e) => {
                            const next = [...draft.terms];
                            next[idx] = { ...t, startDate: e.target.value };
                            updateDraft({ terms: next });
                          }}
                        />
                      </Field>
                      <Field label="End Date">
                        <Input
                          type="date"
                          value={t.endDate}
                          onChange={(e) => {
                            const next = [...draft.terms];
                            next[idx] = { ...t, endDate: e.target.value };
                            updateDraft({ terms: next });
                          }}
                        />
                      </Field>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 12. MONITORING */}
            {category === 'monitoring' && (
              <MonitoringPanel
                healthEvents={healthEvents}
                systemStatus={systemStatus}
                onReload={onReloadAll}
              />
            )}

            {/* 13. SUBSCRIPTIONS / TIERS */}
            {category === 'subscriptions' && (
              <div className="space-y-5">
                <div className="max-w-xs">
                  <Field label="Default Plan Tier for New Schools">
                    <Select
                      value={draft.defaultTier}
                      onChange={(e) => updateDraft({ defaultTier: e.target.value as SubscriptionTier })}
                    >
                      <option value="Pilot">Pilot</option>
                      <option value="Standard">Standard</option>
                      <option value="Enterprise">Enterprise</option>
                    </Select>
                  </Field>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(['Pilot', 'Standard', 'Enterprise'] as SubscriptionTier[]).map((tier) => {
                    const lim = draft.tierLimits[tier];
                    return (
                      <div key={tier} className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/50">
                        <h4 className="font-display font-semibold text-slate-900">{tier} Plan</h4>
                        <Field label="Max Students">
                          <Input
                            type="number"
                            value={lim.maxStudents}
                            onChange={(e) =>
                              updateDraft({
                                tierLimits: {
                                  ...draft.tierLimits,
                                  [tier]: { ...lim, maxStudents: Number(e.target.value) },
                                },
                              })
                            }
                          />
                        </Field>
                        <Field label="Max Staff & Parents">
                          <Input
                            type="number"
                            value={lim.maxStaff}
                            onChange={(e) =>
                              updateDraft({
                                tierLimits: {
                                  ...draft.tierLimits,
                                  [tier]: { ...lim, maxStaff: Number(e.target.value) },
                                },
                              })
                            }
                          />
                        </Field>
                        <Field label="Max Classrooms">
                          <Input
                            type="number"
                            value={lim.maxClassrooms}
                            onChange={(e) =>
                              updateDraft({
                                tierLimits: {
                                  ...draft.tierLimits,
                                  [tier]: { ...lim, maxClassrooms: Number(e.target.value) },
                                },
                              })
                            }
                          />
                        </Field>
                        <Field label="Max Departments">
                          <Input
                            type="number"
                            value={lim.maxDepartments}
                            onChange={(e) =>
                              updateDraft({
                                tierLimits: {
                                  ...draft.tierLimits,
                                  [tier]: { ...lim, maxDepartments: Number(e.target.value) },
                                },
                              })
                            }
                          />
                        </Field>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 14. INTEGRATIONS */}
            {category === 'integrations' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Live non-secret integration status. API keys and SMTP credentials are managed strictly via server environment variables and are never exposed in the browser.
                </p>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-md">
                  {[
                    {
                      name: 'Firebase Auth & Cloud Firestore',
                      detail: `Project: ${systemStatus?.firebaseProjectId || 'Connected'}`,
                      status: 'Active',
                    },
                    {
                      name: `Transactional Email (${systemStatus?.emailProvider || 'Brevo'})`,
                      detail: `Endpoint: ${systemStatus?.smtpHost || 'smtp-relay.brevo.com'}`,
                      status: systemStatus?.emailConfigured ? 'Active' : 'Warning',
                    },
                    {
                      name: 'Vercel Serverless API (/api/*)',
                      detail: 'Token verification using Google public X.509 certificates (no Admin SDK keys in frontend).',
                      status: systemStatus ? 'Active' : 'Warning',
                    },
                    {
                      name: 'Firebase App Check (Readiness)',
                      detail: 'Recommended before multi-school expansion; configure in Firebase Console → App Check.',
                      status: 'Pending',
                    },
                  ].map((item) => (
                    <div key={item.name} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
                      </div>
                      <StatusText status={item.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 15. AUDIT LOGS */}
            {category === 'audit' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Input
                    value={auditFilter}
                    onChange={(e) => setAuditFilter(e.target.value)}
                    placeholder="Filter by action, actor, scope, or summary..."
                    className="max-w-sm"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      downloadCsvFile(
                        `circa-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['Timestamp', 'Scope', 'Actor', 'Action', 'Target', 'Summary', 'Outcome'],
                        filteredAudit.map((l) => [
                          formatTimestamp(l.createdAt),
                          l.scope,
                          l.actorEmail || l.actorRole,
                          l.action,
                          `${l.targetType}:${l.targetId}`,
                          l.summary,
                          l.outcome,
                        ])
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export CSV
                  </Button>
                </div>
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Time</th>
                        <th className="px-3 py-2.5">Actor</th>
                        <th className="px-3 py-2.5">Action</th>
                        <th className="px-3 py-2.5">Summary</th>
                        <th className="px-3 py-2.5">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAudit.slice(0, 50).map((l) => (
                        <tr key={l.id}>
                          <td className="px-3 py-2 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                            {formatTimestamp(l.createdAt)}
                          </td>
                          <td className="px-3 py-2 text-xs text-slate-700">{l.actorEmail || l.actorRole}</td>
                          <td className="px-3 py-2 font-mono text-xs text-slate-800">{l.action}</td>
                          <td className="px-3 py-2 text-xs text-slate-600 max-w-sm">{l.summary}</td>
                          <td className="px-3 py-2"><StatusText status={l.outcome} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 16. LOCALIZATION */}
            {category === 'localization' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Default Language">
                  <Select
                    value={draft.defaultLanguage}
                    onChange={(e) =>
                      updateDraft({ defaultLanguage: e.target.value as GlobalControlConfig['defaultLanguage'] })
                    }
                  >
                    <option value="en">English (en)</option>
                    <option value="fr">Français (fr)</option>
                    <option value="rw">Kinyarwanda (rw)</option>
                  </Select>
                </Field>
                <Field label="Timezone">
                  <Input
                    value={draft.timezone}
                    onChange={(e) => updateDraft({ timezone: e.target.value })}
                    placeholder="Africa/Kigali"
                  />
                </Field>
                <Field label="Date Format">
                  <Select
                    value={draft.dateFormat}
                    onChange={(e) =>
                      updateDraft({ dateFormat: e.target.value as GlobalControlConfig['dateFormat'] })
                    }
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="MMM D, YYYY">MMM D, YYYY</option>
                  </Select>
                </Field>
                <Field label="Country / Region">
                  <Input
                    value={draft.country}
                    onChange={(e) => updateDraft({ country: e.target.value })}
                  />
                </Field>
                <Field label="Currency Code">
                  <Input
                    value={draft.currency}
                    onChange={(e) => updateDraft({ currency: e.target.value.toUpperCase() })}
                  />
                </Field>
              </div>
            )}

            {/* Safe defaults reset note */}
            {GLOBAL_SAVE_CATEGORIES.has(category) && (
              <div className="border-t border-slate-100 pt-4 flex items-center justify-between text-xs text-slate-500">
                <span>Changes are audit-logged and snapshotted for rollback.</span>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(mergeGlobalConfig({ ...DEFAULT_GLOBAL_CONTROL_CONFIG, configVersion: draft.configVersion }));
                    setDirty(true);
                  }}
                  className="text-slate-600 hover:text-blue-700 underline cursor-pointer"
                >
                  Load safe defaults
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirmation modal for sensitive global settings */}
      <Modal
        open={confirmSaveOpen}
        title={`Confirm ${activeMeta.label} Changes`}
        onClose={() => setConfirmSaveOpen(false)}
      >
        <div className="space-y-4 text-sm">
          <Alert tone="warning">
            You are modifying sensitive global settings ({activeMeta.label}). These changes take effect immediately across all connected schools and will be recorded in the immutable audit log and version history.
          </Alert>
          {draft.maintenanceMode && category === 'general' && (
            <Alert tone="error" title="Maintenance Mode is ON">
              All school, staff, and parent dashboards will be temporarily blocked until Maintenance Mode is turned off.
            </Alert>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmSaveOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={saving}
              onClick={async () => {
                setConfirmSaveOpen(false);
                await persistGlobalConfig(draft, `Updated sensitive ${activeMeta.label} settings.`, activeMeta.id);
              }}
            >
              Confirm &amp; Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
