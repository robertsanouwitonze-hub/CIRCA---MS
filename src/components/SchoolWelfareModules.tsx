import { useEffect, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Alert, Button, EmptyState, Field, Input, Select, StatusText, Textarea } from './ui';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import type {
  DisciplineRecord,
  HealthRecord,
  HealthVisit,
  PermissionRequest,
  Student,
} from '../types/circa';

/* ---------------- HEALTH MANAGEMENT (STRICTLY health_officer) ---------------- */
export function HealthManagementModule({
  schoolId,
  actorUid,
  students,
}: {
  schoolId: string;
  actorUid: string;
  students: Student[];
}) {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [visits, setVisits] = useState<HealthVisit[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Profile form
  const [studentId, setStudentId] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState('');
  const [conditions, setConditions] = useState('');
  const [emergencyNotes, setEmergencyNotes] = useState('');

  // Visit form
  const [visitStudentId, setVisitStudentId] = useState('');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState(false);

  const loadHealth = async () => {
    setError('');
    try {
      const [recSnap, visSnap] = await Promise.all([
        getDocs(query(collection(db, 'health_records'), where('schoolId', '==', schoolId), limit(200))),
        getDocs(query(collection(db, 'health_visits'), where('schoolId', '==', schoolId), limit(200))),
      ]);
      setRecords(recSnap.docs.map((d) => d.data() as HealthRecord));
      setVisits(visSnap.docs.map((d) => d.data() as HealthVisit));
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  useEffect(() => {
    loadHealth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  const handleSaveRecord = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    if (!stu) {
      setError('Select a student from your school first.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const id = generateId('hlth');
      await setDoc(doc(db, 'health_records', id), {
        id,
        schoolId,
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        bloodGroup: bloodGroup.trim().slice(0, 16),
        allergies: allergies.trim().slice(0, 800),
        conditions: conditions.trim().slice(0, 1200),
        emergencyNotes: emergencyNotes.trim().slice(0, 1200),
        recordedByUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'school',
        schoolId,
        actorRole: 'health_officer',
        action: 'health_record_created',
        targetType: 'health_record',
        targetId: id,
        summary: `Recorded restricted health profile for ${stu.studentNumber}.`,
        outcome: 'Success',
      });
      setBloodGroup('');
      setAllergies('');
      setConditions('');
      setEmergencyNotes('');
      setNotice('Health profile saved securely.');
      await loadHealth();
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const handleSaveVisit = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === visitStudentId);
    if (!stu) {
      setError('Select a student for this clinic visit.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const id = generateId('hvis');
      await setDoc(doc(db, 'health_visits', id), {
        id,
        schoolId,
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        visitDate,
        reason: reason.trim().slice(0, 300),
        notes: notes.trim().slice(0, 1500),
        followUpRequired,
        followUpStatus: followUpRequired ? 'Pending' : 'None',
        recordedByUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReason('');
      setNotes('');
      setFollowUpRequired(false);
      setNotice('Health visit logged.');
      await loadHealth();
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Restricted Health Access">
        Medical records and visit notes are isolated strictly to authorized Health Officers in this school. Teachers, parents, and Academy staff cannot view this data.
      </Alert>
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveRecord} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Record Health Profile</h3>
          <Field label="Student">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentNumber})</option>
              ))}
            </Select>
          </Field>
          <Field label="Blood Group">
            <Input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="e.g. O+" />
          </Field>
          <Field label="Allergies">
            <Input value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Known allergies" />
          </Field>
          <Field label="Medical Conditions">
            <Textarea rows={2} value={conditions} onChange={(e) => setConditions(e.target.value)} />
          </Field>
          <Field label="Emergency Notes">
            <Textarea rows={2} value={emergencyNotes} onChange={(e) => setEmergencyNotes(e.target.value)} />
          </Field>
          <Button type="submit">Save Health Profile</Button>
        </form>

        <form onSubmit={handleSaveVisit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Log Health Visit</h3>
          <Field label="Student">
            <Select value={visitStudentId} onChange={(e) => setVisitStudentId(e.target.value)} required>
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentNumber})</option>
              ))}
            </Select>
          </Field>
          <Field label="Visit Date">
            <Input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} required />
          </Field>
          <Field label="Reason for Visit">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="Brief clinical reason" />
          </Field>
          <Field label="Clinical Notes">
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={followUpRequired} onChange={(e) => setFollowUpRequired(e.target.checked)} />
            <span>Follow-up action required</span>
          </label>
          <div>
            <Button type="submit">Record Visit</Button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
          Health Visits ({visits.length})
        </div>
        {visits.length === 0 ? (
          <div className="p-8"><EmptyState title="No health visits logged" description="Recorded clinic visits appear here." /></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Student</th>
                <th className="px-4 py-2.5">Reason</th>
                <th className="px-4 py-2.5">Follow-Up</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visits.map((v) => (
                <tr key={v.id}>
                  <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{v.visitDate}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{v.studentName}</td>
                  <td className="px-4 py-2.5 text-slate-600">{v.reason}</td>
                  <td className="px-4 py-2.5"><StatusText status={v.followUpStatus} /></td>
                  <td className="px-4 py-2.5 text-right">
                    {v.followUpStatus === 'Pending' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          setError('');
                          try {
                            await updateDoc(doc(db, 'health_visits', v.id), {
                              followUpStatus: 'Completed',
                              updatedAt: serverTimestamp(),
                            });
                            await recordAuditLog({
                              scope: 'school',
                              schoolId,
                              actorRole: 'health_officer',
                              action: 'health_followup_completed',
                              targetType: 'health_visit',
                              targetId: v.id,
                              summary: `Marked health follow-up completed for ${v.studentName}.`,
                              outcome: 'Success',
                            });
                            await loadHealth();
                          } catch (err) {
                            setError(parseFriendlyError(err));
                          }
                        }}
                      >
                        Mark Completed
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">
          Student Health Profiles ({records.length})
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
            <tr>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-4 py-2.5">Blood Group</th>
              <th className="px-4 py-2.5">Allergies</th>
              <th className="px-4 py-2.5">Emergency Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No health profiles stored yet.</td></tr>
            ) : records.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 font-medium text-slate-900">{r.studentName}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{r.bloodGroup || '—'}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.allergies || '—'}</td>
                <td className="px-4 py-2.5 text-slate-600">{r.emergencyNotes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- DISCIPLINE MANAGEMENT (discipline_officer & school_owner) ---------------- */
export function DisciplineManagementModule({
  schoolId,
  actorUid,
  actorRole,
  students,
}: {
  schoolId: string;
  actorUid: string;
  actorRole: string;
  students: Student[];
}) {
  const [records, setRecords] = useState<DisciplineRecord[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [studentId, setStudentId] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('Conduct');
  const [severity, setSeverity] = useState<'Low' | 'Moderate' | 'High' | 'Critical'>('Moderate');
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');

  const loadDiscipline = async () => {
    setError('');
    try {
      const snap = await getDocs(
        query(collection(db, 'discipline_records'), where('schoolId', '==', schoolId), limit(200))
      );
      setRecords(snap.docs.map((d) => d.data() as DisciplineRecord));
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  useEffect(() => {
    loadDiscipline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    if (!stu) {
      setError('Select a student first.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const id = generateId('disc');
      await setDoc(doc(db, 'discipline_records', id), {
        id,
        schoolId,
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        incidentDate,
        category,
        severity,
        description: description.trim().slice(0, 1500),
        actionTaken: actionTaken.trim().slice(0, 1000),
        followUpStatus: 'Open',
        recordedByUid: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'school',
        schoolId,
        actorRole,
        action: 'discipline_record_created',
        targetType: 'discipline_record',
        targetId: id,
        summary: `Logged ${severity} discipline incident for ${stu.studentNumber}.`,
        outcome: 'Success',
      });
      setDescription('');
      setActionTaken('');
      setNotice('Discipline incident recorded.');
      await loadDiscipline();
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  return (
    <div className="space-y-6">
      <Alert tone="info" title="Restricted Discipline Records">
        Visible strictly to authorized Discipline Officers and the School Owner. Teachers and parents cannot access these records.
      </Alert>
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900">Record Incident</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Field label="Student">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentNumber})</option>
              ))}
            </Select>
          </Field>
          <Field label="Date">
            <Input type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} required />
          </Field>
          <Field label="Category">
            <Input value={category} onChange={(e) => setCategory(e.target.value)} required />
          </Field>
          <Field label="Severity">
            <Select value={severity} onChange={(e) => setSeverity(e.target.value as DisciplineRecord['severity'])}>
              <option value="Low">Low</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </Select>
          </Field>
        </div>
        <Field label="Incident Description">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} required />
        </Field>
        <Field label="Action Taken">
          <Textarea rows={2} value={actionTaken} onChange={(e) => setActionTaken(e.target.value)} />
        </Field>
        <Button type="submit">Log Discipline Record</Button>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Category / Severity</th>
              <th className="px-4 py-3">Action Taken</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No discipline incidents recorded.</td></tr>
            ) : records.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">{r.incidentDate}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{r.studentName}</td>
                <td className="px-4 py-3">{r.category} · <StatusText status={r.severity} /></td>
                <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{r.actionTaken || r.description}</td>
                <td className="px-4 py-3"><StatusText status={r.followUpStatus} /></td>
                <td className="px-4 py-3 text-right">
                  {r.followUpStatus !== 'Resolved' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        setError('');
                        try {
                          await updateDoc(doc(db, 'discipline_records', r.id), {
                            followUpStatus: 'Resolved',
                            updatedAt: serverTimestamp(),
                          });
                          await recordAuditLog({
                            scope: 'school',
                            schoolId,
                            actorRole,
                            action: 'discipline_record_resolved',
                            targetType: 'discipline_record',
                            targetId: r.id,
                            summary: `Marked discipline incident resolved for ${r.studentName}.`,
                            outcome: 'Success',
                          });
                          await loadDiscipline();
                        } catch (err) {
                          setError(parseFriendlyError(err));
                        }
                      }}
                    >
                      Resolve
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- PERMISSION MANAGEMENT ---------------- */
export function PermissionManagementModule({
  schoolId,
  actorUid,
  actorName,
  actorRole,
  students,
  canApprove,
  canApproveMedical = false,
}: {
  schoolId: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  students: Student[];
  canApprove: boolean;
  canApproveMedical?: boolean;
}) {
  const [items, setItems] = useState<PermissionRequest[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [studentId, setStudentId] = useState('');
  const [category, setCategory] = useState<PermissionRequest['category']>('Exit Pass');
  const [validDate, setValidDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  const loadPermissions = async () => {
    setError('');
    try {
      const q =
        actorRole === 'parent'
          ? query(
              collection(db, 'permission_requests'),
              where('schoolId', '==', schoolId),
              where('parentUid', '==', actorUid),
              limit(100)
            )
          : query(
              collection(db, 'permission_requests'),
              where('schoolId', '==', schoolId),
              limit(150)
            );
      const snap = await getDocs(q);
      setItems(snap.docs.map((d) => d.data() as PermissionRequest));
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  useEffect(() => {
    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, actorRole, actorUid]);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    setError('');
    setNotice('');
    try {
      const id = generateId('perm');
      await setDoc(doc(db, 'permission_requests', id), {
        id,
        schoolId,
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        parentUid: actorRole === 'parent' ? actorUid : stu.parentUid || '',
        category,
        reason: reason.trim().slice(0, 1000),
        validDate,
        requestedByUid: actorUid,
        requestedByName: actorName,
        status: 'Pending',
        approvedByUid: '',
        approvedByName: '',
        decisionNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReason('');
      setNotice('Permission request submitted.');
      await loadPermissions();
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const handleDecision = async (req: PermissionRequest, status: 'Approved' | 'Rejected') => {
    try {
      await updateDoc(doc(db, 'permission_requests', req.id), {
        status,
        approvedByUid: actorUid,
        approvedByName: actorName,
        decisionNotes: status === 'Approved' ? 'Approved by authorized staff.' : 'Rejected by authorized staff.',
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'school',
        schoolId,
        actorRole,
        action: `permission_${status.toLowerCase()}`,
        targetType: 'permission_request',
        targetId: req.id,
        summary: `${status} ${req.category} for ${req.studentName}.`,
        outcome: 'Success',
      });
      await loadPermissions();
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  return (
    <div className="space-y-6">
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <form onSubmit={handleRequest} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900">New Permission Request</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Student">
            <Select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as PermissionRequest['category'])}>
              <option value="Exit Pass">Exit Pass</option>
              <option value="Medical Leave">Medical Leave</option>
              <option value="Event Participation">Event Participation</option>
              <option value="Parent Pickup">Parent Pickup</option>
              <option value="Other">Other</option>
            </Select>
          </Field>
          <Field label="Date">
            <Input type="date" value={validDate} onChange={(e) => setValidDate(e.target.value)} required />
          </Field>
        </div>
        <Field label="Reason">
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} required />
        </Field>
        <Button type="submit">Submit Request</Button>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Category / Reason</th>
              <th className="px-4 py-3">Requested By</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No permission requests yet.</td></tr>
            ) : items.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs tabular-nums">{p.validDate}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.studentName}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{p.category}</div>
                  <div className="text-xs text-slate-500">{p.reason}</div>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{p.requestedByName}</td>
                <td className="px-4 py-3"><StatusText status={p.status} /></td>
                <td className="px-4 py-3 text-right space-x-2">
                  {p.status === 'Pending' &&
                    (canApprove || (canApproveMedical && p.category === 'Medical Leave')) &&
                    (actorRole === 'school_owner' || p.requestedByUid !== actorUid) && (
                      <>
                        <Button size="sm" onClick={() => handleDecision(p, 'Approved')}>Approve</Button>
                        <Button size="sm" variant="danger" onClick={() => handleDecision(p, 'Rejected')}>Reject</Button>
                      </>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
