import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  HeartPulse,
  History,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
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
} from '../ui';
import {
  CASE_CATEGORY_LABELS,
  VALID_STATUS_TRANSITIONS,
  createStudentCaseAtomic,
  updateStudentCaseStatusAtomic,
} from '../../lib/cases';
import { db, formatTimestamp, parseFriendlyError } from '../../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type CaseCategory,
  type CaseHistoryEntry,
  type CasePriority,
  type CaseStatus,
  type SchoolRole,
  type Student,
  type StudentCase,
} from '../../types/circa';

export function CaseManagementPanel({
  schoolId,
  category,
  title,
  subtitle,
  students,
  actorUid,
  actorEmail,
  actorName,
  actorRole,
  allowReferToHealth = false,
  allowExportCsv = false,
}: {
  schoolId: string;
  category: CaseCategory;
  title: string;
  subtitle: string;
  students: Student[];
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
  allowReferToHealth?: boolean;
  allowExportCsv?: boolean;
}) {
  const [cases, setCases] = useState<StudentCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [selectedCase, setSelectedCase] = useState<StudentCase | null>(null);
  const [history, setHistory] = useState<CaseHistoryEntry[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [nextStatus, setNextStatus] = useState<CaseStatus>('In Review');
  const [nextPriority, setNextPriority] = useState<CasePriority>('Normal');
  const [actionNote, setActionNote] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');
  const [notifyReporter, setNotifyReporter] = useState(true);
  const [saving, setSaving] = useState(false);

  // Refer to health modal (for Animateur on welfare cases)
  const [healthRefCase, setHealthRefCase] = useState<StudentCase | null>(null);
  const [healthRefPriority, setHealthRefPriority] = useState<CasePriority>('High');
  const [healthRefReason, setHealthRefReason] = useState('');
  const [referring, setReferring] = useState(false);

  const loadCases = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'student_cases'),
          where('schoolId', '==', schoolId),
          where('category', '==', category),
          limit(200)
        )
      );
      const list = snap.docs
        .map((d) => d.data() as StudentCase)
        .sort((a, b) => {
          const priorityRank: Record<CasePriority, number> = {
            Urgent: 0,
            High: 1,
            Normal: 2,
            Low: 3,
          };
          if (priorityRank[a.priority] !== priorityRank[b.priority]) {
            return priorityRank[a.priority] - priorityRank[b.priority];
          }
          const ta =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const tb =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return tb - ta;
        });
      setCases(list);
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, category]);

  const openCase = async (item: StudentCase) => {
    setSelectedCase(item);
    const allowed = VALID_STATUS_TRANSITIONS[item.status] || [];
    setNextStatus(allowed[0] || item.status);
    setNextPriority(item.priority);
    setActionNote('');
    setFollowUpNote('');
    setNotifyReporter(true);
    setLoadingHistory(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'case_history'),
          where('schoolId', '==', schoolId),
          where('caseId', '==', item.id),
          where('category', '==', category),
          limit(100)
        )
      );
      const entries = snap.docs
        .map((d) => d.data() as CaseHistoryEntry)
        .sort((a, b) => {
          const ta =
            a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const tb =
            b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return tb - ta;
        });
      setHistory(entries);
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSaveUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    setSaving(true);
    setFeedback(null);
    try {
      await updateStudentCaseStatusAtomic({
        caseItem: selectedCase,
        newStatus: nextStatus,
        newPriority: nextPriority,
        actionNote,
        followUpNote,
        actorUid,
        actorEmail,
        actorName,
        actorRole,
        notifyReporter,
      });
      setFeedback({
        tone: 'success',
        text: `Case ${selectedCase.verificationCode} updated to "${nextStatus}".`,
      });
      setSelectedCase(null);
      await loadCases();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleHealthReferral = async (e: FormEvent) => {
    e.preventDefault();
    if (!healthRefCase) return;
    const stu = students.find((s) => s.id === healthRefCase.studentId);
    if (!stu) {
      setFeedback({ tone: 'error', text: 'Student master record not found.' });
      return;
    }
    setReferring(true);
    try {
      const res = await createStudentCaseAtomic({
        schoolId,
        student: stu,
        category: 'medical',
        priority: healthRefPriority,
        description: healthRefReason,
        actorUid,
        actorEmail,
        actorName,
        actorRole,
        sourceWelfareCaseId: healthRefCase.id,
      });
      setFeedback({
        tone: 'success',
        text: `Medical referral sent to Health Personnel (Ref: ${res.verificationCode}). Clinical records remain strictly isolated.`,
      });
      setHealthRefCase(null);
      setHealthRefReason('');
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setReferring(false);
    }
  };

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        c.studentName.toLowerCase().includes(q) ||
        c.studentNumber.toLowerCase().includes(q) ||
        (c.sdmsNumber || '').toLowerCase().includes(q) ||
        c.verificationCode.toLowerCase().includes(q)
      );
    });
  }, [cases, statusFilter, priorityFilter, searchText]);

  const exportCsv = () => {
    const headers = ['VerificationRef', 'StudentName', 'StudentID', 'SDMS', 'Category', 'Priority', 'Status', 'ReportedBy', 'ActionsTaken'];
    const rows = filtered.map((c) => [
      c.verificationCode,
      c.studentName,
      c.studentNumber,
      c.sdmsNumber,
      c.category,
      c.priority,
      c.status,
      c.reportedByName,
      (c.actionsTaken || '').replace(/\r?\n/g, ' | '),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `circa-${category}-cases-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openCount = cases.filter((c) => c.status === 'Open' || c.status === 'Follow-Up Required').length;
  const urgentCount = cases.filter((c) => c.priority === 'Urgent' && c.status !== 'Closed' && c.status !== 'Resolved').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {allowExportCsv && filtered.length > 0 && (
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={loadCases} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Total Cases</p>
          <p className="font-display text-2xl font-semibold text-slate-900 tabular-nums mt-1">{cases.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Action Needed</p>
          <p className="font-display text-2xl font-semibold text-amber-700 tabular-nums mt-1">{openCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Urgent Open</p>
          <p className="font-display text-2xl font-semibold text-red-700 tabular-nums mt-1">{urgentCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Resolved / Closed</p>
          <p className="font-display text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
            {cases.filter((c) => c.status === 'Resolved' || c.status === 'Closed').length}
          </p>
        </div>
      </div>

      {feedback && (
        <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Alert>
      )}

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search student name, ID, SDMS, or VER-... ref..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Review">In Review</option>
            <option value="Action Taken">Action Taken</option>
            <option value="Follow-Up Required">Follow-Up Required</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </Select>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-36">
            <option value="All">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          Loading {CASE_CATEGORY_LABELS[category]} cases...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No cases found"
          description={`New ${CASE_CATEGORY_LABELS[category].toLowerCase()} reports routed to this department appear here automatically.`}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3">Ref</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Reported By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className={c.priority === 'Urgent' && c.status !== 'Closed' ? 'bg-red-50/40' : ''}>
                  <td className="px-4 py-3 font-mono text-xs text-sky-800 font-semibold whitespace-nowrap">
                    {c.verificationCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{c.studentName}</p>
                    <p className="text-xs font-mono text-slate-500">{c.studentNumber}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-semibold ${
                        c.priority === 'Urgent'
                          ? 'text-red-700'
                          : c.priority === 'High'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {c.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{c.reportedByName}</div>
                    <div className="text-slate-400">{formatTimestamp(c.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusText status={c.status} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                    {allowReferToHealth && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setHealthRefCase(c);
                          setHealthRefPriority('High');
                          setHealthRefReason('');
                        }}
                      >
                        <HeartPulse className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
                        Refer to Health
                      </Button>
                    )}
                    <Button size="sm" onClick={() => openCase(c)}>
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Manage Case & History Modal */}
      <Modal
        open={Boolean(selectedCase)}
        title={selectedCase ? `Manage Case · ${selectedCase.verificationCode}` : 'Manage Case'}
        onClose={() => setSelectedCase(null)}
        maxWidth="max-w-2xl"
      >
        {selectedCase && (
          <div className="space-y-6">
            <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900">{selectedCase.studentName}</p>
                  <p className="text-xs font-mono text-slate-500">
                    ID: {selectedCase.studentNumber}
                    {selectedCase.sdmsNumber ? ` · SDMS: ${selectedCase.sdmsNumber}` : ''}
                  </p>
                </div>
                <StatusText status={selectedCase.status} />
              </div>
              <p className="text-xs text-slate-500">
                Reported by {selectedCase.reportedByName} (
                {SCHOOL_ROLE_LABELS[selectedCase.reportedByRole as SchoolRole] || selectedCase.reportedByRole}) ·{' '}
                {formatTimestamp(selectedCase.createdAt)}
              </p>
              <div className="border-t border-slate-200 pt-2">
                <p className="text-xs font-semibold text-slate-700 mb-1">Reported Description (Confidential)</p>
                <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">{selectedCase.description}</p>
              </div>
              {selectedCase.actionsTaken && (
                <div className="border-t border-slate-200 pt-2">
                  <p className="text-xs font-semibold text-slate-700 mb-1">Recorded Actions Taken</p>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{selectedCase.actionsTaken}</p>
                </div>
              )}
              {selectedCase.followUpNotes && (
                <div className="border-t border-slate-200 pt-2">
                  <p className="text-xs font-semibold text-slate-700 mb-1">Follow-Up Notes</p>
                  <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{selectedCase.followUpNotes}</p>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveUpdate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Transition Status">
                  <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as CaseStatus)}>
                    <option value={selectedCase.status}>{selectedCase.status} (Keep current)</option>
                    {(VALID_STATUS_TRANSITIONS[selectedCase.status] || []).map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Priority">
                  <Select value={nextPriority} onChange={(e) => setNextPriority(e.target.value as CasePriority)}>
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </Select>
                </Field>
              </div>
              <Field label="Action / Observation Note (Department-Confidential)">
                <Textarea
                  rows={3}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Record assessment, intervention, or decision..."
                />
              </Field>
              <Field label="Follow-Up Plan (Optional)">
                <Input
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="Next check-in or coordination step..."
                />
              </Field>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyReporter}
                  onChange={(e) => setNotifyReporter(e.target.checked)}
                />
                <span>Send sanitized status notification to reporting staff member (no confidential details included)</span>
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setSelectedCase(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Update'}
                </Button>
              </div>
            </form>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Immutable Case History
              </div>
              {loadingHistory ? (
                <p className="text-xs text-slate-500">Loading timeline...</p>
              ) : history.length === 0 ? (
                <p className="text-xs text-slate-500">No history entries yet.</p>
              ) : (
                <ol className="space-y-2.5 border-l-2 border-slate-200 pl-4">
                  {history.map((h) => (
                    <li key={h.id} className="text-xs space-y-0.5">
                      <p className="font-semibold text-slate-900">
                        {h.action}
                        {h.newStatus && h.previousStatus && h.newStatus !== h.previousStatus
                          ? ` (${h.previousStatus} → ${h.newStatus})`
                          : ''}
                      </p>
                      <p className="text-slate-500">
                        {h.actorName} ({SCHOOL_ROLE_LABELS[h.actorRole as SchoolRole] || h.actorRole}) ·{' '}
                        {formatTimestamp(h.createdAt)}
                      </p>
                      {h.notes && <p className="text-slate-700">{h.notes}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Cross-Department Health Referral Modal (no medical read access granted!) */}
      <Modal
        open={Boolean(healthRefCase)}
        title="Refer Student to Health Personnel"
        onClose={() => setHealthRefCase(null)}
        maxWidth="max-w-lg"
      >
        {healthRefCase && (
          <form onSubmit={handleHealthReferral} className="space-y-4">
            <Alert tone="info">
              This creates a separate confidential referral for <strong>{healthRefCase.studentName}</strong> inside Health Personnel. You will retain only sanitized whereabouts verification status.
            </Alert>
            <Field label="Medical Referral Priority">
              <Select value={healthRefPriority} onChange={(e) => setHealthRefPriority(e.target.value as CasePriority)}>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Brief Reason for Health Referral">
              <Textarea
                rows={3}
                value={healthRefReason}
                onChange={(e) => setHealthRefReason(e.target.value)}
                required
                placeholder="Describe observed physical/health concern requiring clinical assessment..."
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setHealthRefCase(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={referring}>
                {referring ? 'Sending...' : 'Send Referral'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
