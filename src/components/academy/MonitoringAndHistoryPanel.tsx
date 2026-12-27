import { useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Input, Modal, Select, StatusText } from '../ui';
import { formatTimestamp, parseFriendlyError, recordHealthEvent } from '../../lib/firebase';
import type { ConfigHistoryEntry, PlatformHealthEvent, SystemServiceStatus } from '../../types/circa';

export function MonitoringPanel({
  healthEvents,
  systemStatus,
  onReload,
}: {
  healthEvents: PlatformHealthEvent[];
  systemStatus: SystemServiceStatus | null;
  onReload: () => Promise<void>;
}) {
  const [comp, setComp] = useState('control_center');
  const [severity, setSeverity] = useState<PlatformHealthEvent['severity']>('Info');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const errorCount = healthEvents.filter((e) => e.severity === 'Error').length;
  const warnCount = healthEvents.filter((e) => e.severity === 'Warning').length;

  const handleRecordEvent = async () => {
    if (!msg.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await recordHealthEvent(comp.trim() || 'platform', severity, msg.trim());
      setMsg('');
      await onReload();
      setFeedback({ tone: 'success', text: 'Health event logged to Firestore.' });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
          <p className="text-xs text-slate-500">Logged Health Events</p>
          <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {healthEvents.length}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
          <p className="text-xs text-slate-500">Warnings</p>
          <p className="font-display text-2xl font-semibold text-amber-700 tabular-nums mt-1">
            {warnCount}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
          <p className="text-xs text-slate-500">Errors</p>
          <p className="font-display text-2xl font-semibold text-red-700 tabular-nums mt-1">
            {errorCount}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <div>
          <p className="font-semibold text-slate-900">Backend &amp; Email Connectivity</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Firebase: {systemStatus?.firebaseProjectId || 'Connected'} · Email ({systemStatus?.emailProvider || 'Brevo'}):{' '}
            {systemStatus?.emailConfigured ? 'Configured' : 'Needs credentials'}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={onReload}>
          Refresh Status
        </Button>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
        <p className="text-sm font-semibold text-slate-900">Record Diagnostic Health Event</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Field label="Component">
            <Input value={comp} onChange={(e) => setComp(e.target.value)} />
          </Field>
          <Field label="Severity">
            <Select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as PlatformHealthEvent['severity'])}
            >
              <option value="Info">Info</option>
              <option value="Warning">Warning</option>
              <option value="Error">Error</option>
            </Select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Message">
              <Input
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder="Describe check or incident..."
              />
            </Field>
          </div>
        </div>
        <Button size="sm" onClick={handleRecordEvent} disabled={busy || !msg.trim()}>
          Log Health Event
        </Button>
      </div>

      {healthEvents.length === 0 ? (
        <EmptyState
          title="No health events recorded"
          description="Operational checks and runtime error reports appear here."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Component</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5">Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {healthEvents.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {formatTimestamp(e.createdAt)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-800">{e.component}</td>
                  <td className="px-4 py-2.5">
                    <StatusText status={e.severity === 'Error' ? 'Denied' : e.severity} />
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{e.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ConfigHistoryPanel({
  history,
  onRestore,
  busy,
}: {
  history: ConfigHistoryEntry[];
  onRestore: (entry: ConfigHistoryEntry) => Promise<void>;
  busy: boolean;
}) {
  const [confirmEntry, setConfirmEntry] = useState<ConfigHistoryEntry | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <History className="w-4 h-4 text-blue-700" aria-hidden="true" />
        <span>Immutable Configuration Version History</span>
      </div>
      <p className="text-xs text-slate-500">
        Every global and school-specific configuration save creates an immutable snapshot so you can safely roll back previous settings.
      </p>

      {history.length === 0 ? (
        <EmptyState
          title="No configuration snapshots yet"
          description="Save any setting in the Control Center to record your first rollback snapshot."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Version</th>
                <th className="px-4 py-2.5">Scope</th>
                <th className="px-4 py-2.5">Summary</th>
                <th className="px-4 py-2.5">Saved By</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">
                    <div>{h.versionLabel}</div>
                    <div className="text-[11px] text-slate-400">{formatTimestamp(h.createdAt)}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700 capitalize">
                    {h.scope} · {h.category}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700 max-w-sm">{h.changeSummary}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{h.actorEmail || h.actorUid}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => setConfirmEntry(h)}
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restore
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(confirmEntry)}
        title="Confirm Configuration Restore"
        onClose={() => setConfirmEntry(null)}
      >
        {confirmEntry && (
          <div className="space-y-4 text-sm">
            <Alert tone="warning">
              You are about to restore <strong>{confirmEntry.versionLabel}</strong> ({confirmEntry.scope} — {confirmEntry.category}). A new snapshot will be recorded automatically for audit safety.
            </Alert>
            <p className="text-slate-700 text-xs">{confirmEntry.changeSummary}</p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmEntry(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  const target = confirmEntry;
                  setConfirmEntry(null);
                  await onRestore(target);
                }}
              >
                Confirm Restore
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
