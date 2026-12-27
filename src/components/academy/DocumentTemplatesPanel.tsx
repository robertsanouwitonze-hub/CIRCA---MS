import { useState, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Printer } from 'lucide-react';
import { Alert, Button, Field, Input, Select, Textarea } from '../ui';
import { DEFAULT_DOCUMENT_TEMPLATES } from '../../lib/controlCenter';
import { db, parseFriendlyError, recordAuditLog } from '../../lib/firebase';
import type { DocumentTemplate, DocumentTemplateId } from '../../types/circa';

export function DocumentTemplatesPanel({
  templates,
  actorUid,
  onReload,
}: {
  templates: DocumentTemplate[];
  actorUid: string;
  onReload: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<DocumentTemplateId>('permission_slip');
  const current =
    templates.find((t) => t.id === selectedId) ||
    DEFAULT_DOCUMENT_TEMPLATES.find((t) => t.id === selectedId) ||
    DEFAULT_DOCUMENT_TEMPLATES[0];

  const [form, setForm] = useState<DocumentTemplate>({ ...current });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const handleSelect = (id: DocumentTemplateId) => {
    setSelectedId(id);
    const tpl =
      templates.find((t) => t.id === id) ||
      DEFAULT_DOCUMENT_TEMPLATES.find((t) => t.id === id) ||
      DEFAULT_DOCUMENT_TEMPLATES[0];
    setForm({ ...tpl });
    setFeedback(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await setDoc(doc(db, 'document_templates', selectedId), {
        id: selectedId,
        label: form.label,
        headerTitle: form.headerTitle.trim().slice(0, 200),
        headerSubtitle: form.headerSubtitle.trim().slice(0, 240),
        footerText: form.footerText.trim().slice(0, 500),
        verificationNotice: form.verificationNotice.trim().slice(0, 500),
        showSchoolId: Boolean(form.showSchoolId),
        showSignatureLine: Boolean(form.showSignatureLine),
        showTimestamp: Boolean(form.showTimestamp),
        updatedByUid: actorUid,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'document_template_updated',
        targetType: 'document_template',
        targetId: selectedId,
        summary: `Updated official document template "${form.label}".`,
        outcome: 'Success',
      });
      await onReload();
      setFeedback({ tone: 'success', text: `Document template "${form.label}" saved.` });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="w-72">
          <Field label="Document Format">
            <Select
              value={selectedId}
              onChange={(e) => handleSelect(e.target.value as DocumentTemplateId)}
            >
              {DEFAULT_DOCUMENT_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Print Preview
        </Button>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="Header Title">
            <Input
              value={form.headerTitle}
              onChange={(e) => setForm((p) => ({ ...p, headerTitle: e.target.value }))}
              required
            />
          </Field>
          <Field label="Header Subtitle">
            <Input
              value={form.headerSubtitle}
              onChange={(e) => setForm((p) => ({ ...p, headerSubtitle: e.target.value }))}
            />
          </Field>
          <Field label="Footer Text">
            <Textarea
              rows={2}
              value={form.footerText}
              onChange={(e) => setForm((p) => ({ ...p, footerText: e.target.value }))}
            />
          </Field>
          <Field label="Official Verification Notice">
            <Textarea
              rows={2}
              value={form.verificationNotice}
              onChange={(e) => setForm((p) => ({ ...p, verificationNotice: e.target.value }))}
            />
          </Field>
          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showSchoolId}
                onChange={(e) => setForm((p) => ({ ...p, showSchoolId: e.target.checked }))}
              />
              <span>Include School Workspace ID</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showSignatureLine}
                onChange={(e) => setForm((p) => ({ ...p, showSignatureLine: e.target.checked }))}
              />
              <span>Include Authorized Signature Line</span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showTimestamp}
                onChange={(e) => setForm((p) => ({ ...p, showTimestamp: e.target.checked }))}
              />
              <span>Include Generated Timestamp</span>
            </label>
          </div>
          <Button type="submit" disabled={busy}>
            Save Document Format
          </Button>
        </form>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-3">
            Live Confirmation Preview
          </p>
          <div className="bg-white border border-slate-300 rounded p-6 space-y-4 text-slate-900">
            <div className="border-b border-slate-200 pb-3 text-center">
              <p className="font-display text-sm font-bold tracking-wide">{form.headerTitle}</p>
              {form.headerSubtitle && (
                <p className="text-xs text-slate-500 mt-0.5">{form.headerSubtitle}</p>
              )}
            </div>
            <div className="text-xs space-y-1.5 text-slate-700">
              <p><strong>School:</strong> Sample Pilot School</p>
              {form.showSchoolId && <p><strong>School ID:</strong> <span className="font-mono">sch_demo001</span></p>}
              <p><strong>Document Type:</strong> {form.label}</p>
              {form.showTimestamp && <p><strong>Issued:</strong> {new Date().toLocaleString()}</p>}
            </div>
            {form.showSignatureLine && (
              <div className="pt-6 grid grid-cols-2 gap-6 text-[11px] text-slate-500">
                <div className="border-t border-slate-400 pt-1">Authorized Officer Signature</div>
                <div className="border-t border-slate-400 pt-1">Date &amp; Stamp</div>
              </div>
            )}
            <div className="border-t border-slate-200 pt-3 text-[11px] text-slate-500 space-y-1">
              {form.footerText && <p>{form.footerText}</p>}
              {form.verificationNotice && <p className="italic">{form.verificationNotice}</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
