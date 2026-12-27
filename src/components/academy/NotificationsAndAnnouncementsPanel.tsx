import { useState, type FormEvent } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Alert, Button, EmptyState, Field, Input, Select, StatusText, Textarea } from '../ui';
import { DEFAULT_NOTIFICATION_TEMPLATES, renderTemplateText } from '../../lib/controlCenter';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../../lib/firebase';
import type {
  NotificationTemplate,
  NotificationTemplateId,
  PlatformAnnouncement,
  SystemServiceStatus,
} from '../../types/circa';

export function NotificationsAndAnnouncementsPanel({
  systemStatus,
  templates,
  announcements,
  actorUid,
  onReload,
}: {
  systemStatus: SystemServiceStatus | null;
  templates: NotificationTemplate[];
  announcements: PlatformAnnouncement[];
  actorUid: string;
  onReload: () => Promise<void>;
}) {
  const [selectedTplId, setSelectedTplId] = useState<NotificationTemplateId>('school_approved');
  const existingTpl =
    templates.find((t) => t.id === selectedTplId) ||
    DEFAULT_NOTIFICATION_TEMPLATES.find((t) => t.id === selectedTplId) ||
    DEFAULT_NOTIFICATION_TEMPLATES[0];

  const [subject, setSubject] = useState(existingTpl.subject);
  const [heading, setHeading] = useState(existingTpl.heading);
  const [body, setBody] = useState(existingTpl.body);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annScope, setAnnScope] = useState<PlatformAnnouncement['targetScope']>('all');
  const [annSeverity, setAnnSeverity] = useState<PlatformAnnouncement['severity']>('info');

  const handleSelectTemplate = (id: NotificationTemplateId) => {
    setSelectedTplId(id);
    const tpl =
      templates.find((t) => t.id === id) ||
      DEFAULT_NOTIFICATION_TEMPLATES.find((t) => t.id === id) ||
      DEFAULT_NOTIFICATION_TEMPLATES[0];
    setSubject(tpl.subject);
    setHeading(tpl.heading);
    setBody(tpl.body);
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const base = DEFAULT_NOTIFICATION_TEMPLATES.find((t) => t.id === selectedTplId)!;
      await setDoc(doc(db, 'notification_templates', selectedTplId), {
        id: selectedTplId,
        label: base.label,
        subject: subject.trim().slice(0, 200),
        heading: heading.trim().slice(0, 200),
        body: body.trim().slice(0, 2500),
        updatedByUid: actorUid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'notification_template_updated',
        targetType: 'notification_template',
        targetId: selectedTplId,
        summary: `Updated notification template "${base.label}".`,
        outcome: 'Success',
      });
      await onReload();
      setFeedback({ tone: 'success', text: `Template "${base.label}" saved.` });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const id = generateId('pann');
      await setDoc(doc(db, 'platform_announcements', id), {
        id,
        title: annTitle.trim().slice(0, 180),
        body: annBody.trim().slice(0, 2000),
        targetScope: annScope,
        severity: annSeverity,
        active: true,
        authorUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'platform_announcement_created',
        targetType: 'platform_announcement',
        targetId: id,
        summary: `Published platform announcement "${annTitle.trim()}" (${annScope}).`,
        outcome: 'Success',
      });
      setAnnTitle('');
      setAnnBody('');
      await onReload();
      setFeedback({ tone: 'success', text: 'Platform announcement published.' });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAnnouncement = async (a: PlatformAnnouncement) => {
    setBusy(true);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'platform_announcements', a.id), {
        active: !a.active,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'platform_announcement_toggled',
        targetType: 'platform_announcement',
        targetId: a.id,
        summary: `${a.active ? 'Paused' : 'Activated'} platform announcement "${a.title}".`,
        outcome: 'Success',
      });
      await onReload();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAnnouncement = async (a: PlatformAnnouncement) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteDoc(doc(db, 'platform_announcements', a.id));
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'platform_announcement_deleted',
        targetType: 'platform_announcement',
        targetId: a.id,
        summary: `Deleted platform announcement "${a.title}".`,
        outcome: 'Success',
      });
      await onReload();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  const previewVars = {
    schoolName: 'Sample Pilot School',
    platformName: 'CIRCA-Management System',
    email: 'headteacher@school.rw',
    role: 'Teacher',
    status: 'Approved',
    expiryDays: 14,
    notes: 'Notes: Welcome to the CIRCA pilot cohort.',
    studentName: 'Jane Doe',
    category: 'Exit Pass',
    validDate: '2026-05-12',
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-md p-4 text-sm">
        <div>
          <p className="font-semibold text-slate-900">
            Email Delivery Provider: {systemStatus?.emailProvider || 'Brevo'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Endpoint: {systemStatus?.smtpHost || 'smtp-relay.brevo.com'} · Credentials stay server-side only.
          </p>
        </div>
        <span
          className={`text-xs font-semibold ${
            systemStatus?.emailConfigured ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          {systemStatus?.emailConfigured ? 'Ready' : 'Needs Brevo Credentials'}
        </span>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      {/* Notification Templates */}
      <form onSubmit={handleSaveTemplate} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">Notification Email Templates</h4>
            <p className="text-xs text-slate-500">
              Tokens supported: {'{{schoolName}}'}, {'{{platformName}}'}, {'{{email}}'}, {'{{role}}'}, {'{{status}}'}, {'{{expiryDays}}'}, {'{{notes}}'}.
            </p>
          </div>
          <div className="w-64">
            <Select
              value={selectedTplId}
              onChange={(e) => handleSelectTemplate(e.target.value as NotificationTemplateId)}
            >
              {DEFAULT_NOTIFICATION_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <Field label="Email Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </Field>
            <Field label="Email Heading">
              <Input value={heading} onChange={(e) => setHeading(e.target.value)} required />
            </Field>
            <Field label="Message Body">
              <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} required />
            </Field>
            <Button type="submit" disabled={busy}>
              Save Notification Template
            </Button>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2 text-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Live Preview
            </p>
            <p className="text-xs text-slate-500">
              Subject: <span className="text-slate-900 font-medium">{renderTemplateText(subject, previewVars)}</span>
            </p>
            <div className="bg-white border border-slate-200 rounded p-4 space-y-2 mt-2">
              <p className="font-display font-semibold text-slate-900">
                {renderTemplateText(heading, previewVars)}
              </p>
              <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                {renderTemplateText(body, previewVars)}
              </p>
            </div>
          </div>
        </div>
      </form>

      {/* Platform Announcements */}
      <div className="border-t border-slate-200 pt-6 space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Platform Announcements</h4>
          <p className="text-xs text-slate-500">
            Active announcements display immediately inside authorized school, staff, and parent dashboards.
          </p>
        </div>

        <form onSubmit={handleCreateAnnouncement} className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <Field label="Announcement Title">
                <Input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required placeholder="e.g. Term 2 Rollout Notice" />
              </Field>
            </div>
            <Field label="Target Audience">
              <Select
                value={annScope}
                onChange={(e) => setAnnScope(e.target.value as PlatformAnnouncement['targetScope'])}
              >
                <option value="all">All Schools</option>
                <option value="active">Active Schools Only</option>
                <option value="pilot">Pilot Schools Only</option>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <Field label="Message">
                <Textarea rows={2} value={annBody} onChange={(e) => setAnnBody(e.target.value)} required />
              </Field>
            </div>
            <Field label="Severity">
              <Select
                value={annSeverity}
                onChange={(e) => setAnnSeverity(e.target.value as PlatformAnnouncement['severity'])}
              >
                <option value="info">Info (Blue)</option>
                <option value="warning">Warning (Amber)</option>
                <option value="critical">Critical (Red)</option>
              </Select>
            </Field>
          </div>
          <Button type="submit" disabled={busy}>
            Publish Announcement
          </Button>
        </form>

        {announcements.length === 0 ? (
          <EmptyState
            title="No platform announcements"
            description="Create an announcement above to notify schools inside their dashboards."
          />
        ) : (
          <div className="space-y-2">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-md p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">{a.title}</p>
                    <StatusText status={a.active ? 'Active' : 'Archived'} />
                    <span className="text-[11px] text-slate-500">
                      Target: {a.targetScope} · {a.severity}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleToggleAnnouncement(a)}>
                    {a.active ? 'Pause' : 'Activate'}
                  </Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => handleDeleteAnnouncement(a)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
