import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Alert, Button, EmptyState, Input, Select, StatusText } from '../ui';
import { confirmStudentReturnAtomic } from '../../lib/cases';
import { db, formatTimestamp, parseFriendlyError } from '../../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type SchoolRole,
  type StudentActivity,
} from '../../types/circa';

export function StudentActivityVerification({
  schoolId,
  actorUid,
  actorEmail,
  actorName,
  actorRole,
  canConfirmReturn = true,
  initialQuery = '',
}: {
  schoolId: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
  canConfirmReturn?: boolean;
  initialQuery?: string;
}) {
  const [activities, setActivities] = useState<StudentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [confirmingId, setConfirmingId] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadActivities = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'student_activities'), where('schoolId', '==', schoolId), limit(250))
      );
      const list = snap.docs
        .map((d) => d.data() as StudentActivity)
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
      setActivities(list);
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return activities.filter((a) => {
      if (categoryFilter !== 'All' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && a.currentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        a.studentName.toLowerCase().includes(q) ||
        a.studentNumber.toLowerCase().includes(q) ||
        (a.sdmsNumber || '').toLowerCase().includes(q) ||
        a.verificationCode.toLowerCase().includes(q)
      );
    });
  }, [activities, searchText, categoryFilter, statusFilter]);

  const handleConfirmReturn = async (item: StudentActivity) => {
    setConfirmingId(item.id);
    setFeedback(null);
    try {
      const ts = await confirmStudentReturnAtomic({
        schoolId,
        activityId: item.id,
        studentId: item.studentId,
        studentName: item.studentName,
        verificationCode: item.verificationCode,
        linkedCaseId: undefined,
        actorUid,
        actorEmail,
        actorName,
        actorRole,
      });
      setActivities((prev) =>
        prev.map((a) =>
          a.id === item.id
            ? {
                ...a,
                currentStatus: 'Returned',
                returnedConfirmed: true,
                returnConfirmedByName: actorName || actorEmail,
                returnConfirmedAtMs: ts,
              }
            : a
        )
      );
      setFeedback({
        tone: 'success',
        text: `Return confirmed for ${item.studentName} (${item.verificationCode}).`,
      });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    } finally {
      setConfirmingId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-slate-700 leading-relaxed">
          <p className="font-semibold text-slate-900 text-sm">Student Activity Verification</p>
          <p className="mt-0.5">
            Displays verified whereabouts, recorded timestamps, responsible department, and real return confirmations only. Confidential medical observations and discipline details are strictly excluded.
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
            placeholder="Search by Student ID, SDMS number, name, or VER-... reference..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-44"
          >
            <option value="All">All Categories</option>
            <option value="Illness / Health">Illness / Health</option>
            <option value="Welfare">Welfare</option>
            <option value="Discipline">Discipline</option>
            <option value="Permission">Permission</option>
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-44"
          >
            <option value="All">All Statuses</option>
            <option value="Reported">Reported</option>
            <option value="In Progress">In Progress</option>
            <option value="Cleared to Return">Cleared to Return</option>
            <option value="Returned">Returned</option>
            <option value="Closed">Closed</option>
          </Select>
          <Button variant="secondary" onClick={loadActivities} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          Loading recorded student activities...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No recorded activities match"
          description="Submitted student referrals, welfare follow-ups, and verified whereabouts appear here."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3">Verification Ref</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Category / Dept</th>
                <th className="px-4 py-3">Recorded</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Return Verification</th>
                {canConfirmReturn && <th className="px-4 py-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-mono text-xs text-sky-800 font-semibold whitespace-nowrap">
                    {a.verificationCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{a.studentName}</p>
                    <p className="text-xs font-mono text-slate-500">
                      {a.studentNumber}
                      {a.sdmsNumber && a.sdmsNumber !== a.studentNumber ? ` · SDMS ${a.sdmsNumber}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-slate-900 font-medium">{a.category}</p>
                    <p className="text-xs text-slate-500">
                      {SCHOOL_ROLE_LABELS[a.responsibleRole as SchoolRole] || a.responsibleRole}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    <div className="font-mono">{a.date}</div>
                    <div className="text-slate-400">{formatTimestamp(a.createdAt)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusText status={a.currentStatus} />
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {a.returnedConfirmed && a.returnConfirmedAtMs > 0 ? (
                      <div className="flex items-start gap-1.5 text-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                        <div>
                          <div className="font-medium">Confirmed Returned</div>
                          <div className="text-emerald-700">
                            {formatTimestamp(a.returnConfirmedAtMs)}
                          </div>
                          {a.returnConfirmedByName && (
                            <div className="text-slate-500">By {a.returnConfirmedByName}</div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Not yet confirmed</span>
                      </div>
                    )}
                  </td>
                  {canConfirmReturn && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {!a.returnedConfirmed && a.currentStatus !== 'Closed' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={confirmingId === a.id}
                          onClick={() => handleConfirmReturn(a)}
                        >
                          {confirmingId === a.id ? 'Saving...' : 'Confirm Return'}
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
