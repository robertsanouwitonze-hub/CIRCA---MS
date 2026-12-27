import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  HeartPulse,
  Megaphone,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import {
  DisciplineManagementModule,
  HealthManagementModule,
  PermissionManagementModule,
} from '../components/SchoolWelfareModules';
import { CaseManagementPanel } from '../components/school/CaseManagementPanel';
import { CaseReportForm } from '../components/school/CaseReportForm';
import { NotificationsPanel, useUnreadNotificationCount } from '../components/school/NotificationsPanel';
import { StudentActivityVerification } from '../components/school/StudentActivityVerification';
import { PlatformAnnouncementsBanner } from '../components/PlatformAnnouncementsBanner';
import { Alert, Button, EmptyState, Field, Input, Select, StatusText } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type AcademicRecord,
  type Announcement,
  type Attendance,
  type Classroom,
  type School,
  type SchoolUser,
  type Student,
} from '../types/circa';

export function StaffRoleDashboard({
  school,
  membership,
}: {
  school: School;
  membership: SchoolUser;
}) {
  const { user, globalConfig, schoolOverride, effectiveModules, platformAnnouncements } = useAuth();
  const isTeacherOrAcademic = membership.role === 'teacher' || membership.role === 'academic_staff';
  const isHealthOfficer = membership.role === 'health_officer';
  const isDisciplineOfficer = membership.role === 'discipline_officer';
  const { unreadCount, setUnreadCount } = useUnreadNotificationCount(
    school.id,
    user?.uid || '',
    membership.role
  );

  const navItems: NavItem[] = useMemo(() => {
    const list: NavItem[] = [
      { id: 'lookup', label: 'Student Lookup', icon: Search },
      { id: 'verify', label: 'Verify Activity', icon: ShieldCheck },
      { id: 'report', label: 'Report / Refer', icon: Send },
      { id: 'classrooms', label: 'Classrooms', icon: Building2 },
    ];
    if (isTeacherOrAcademic && effectiveModules.attendance) {
      list.push({ id: 'attendance', label: 'Attendance', icon: UserCheck });
    }
    if (isTeacherOrAcademic && effectiveModules.academics) {
      list.push({ id: 'academics', label: 'Academic Records', icon: BookOpen });
    }
    if (isHealthOfficer && effectiveModules.health) {
      list.push({ id: 'medical_cases', label: 'Medical Referrals', icon: Stethoscope });
      list.push({ id: 'health', label: 'Health Profiles', icon: HeartPulse });
    }
    if (isDisciplineOfficer && effectiveModules.discipline) {
      list.push({ id: 'discipline_cases', label: 'Discipline Cases', icon: ShieldAlert });
      list.push({ id: 'discipline', label: 'Incident Log', icon: ShieldAlert });
    }
    if (effectiveModules.permissions) {
      list.push({ id: 'permissions', label: 'Permissions', icon: ClipboardCheck });
    }
    if (effectiveModules.announcements) {
      list.push({ id: 'announcements', label: 'Announcements', icon: Megaphone });
    }
    list.push({
      id: 'notifications',
      label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
      icon: Bell,
    });
    return list;
  }, [isTeacherOrAcademic, isHealthOfficer, isDisciplineOfficer, effectiveModules, unreadCount]);

  const [tab, setTab] = useState(
    isHealthOfficer && effectiveModules.health
      ? 'medical_cases'
      : isDisciplineOfficer && effectiveModules.discipline
      ? 'discipline_cases'
      : 'lookup'
  );
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [academics, setAcademics] = useState<AcademicRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [sdmsQuery, setSdmsQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<Student | null | 'not_found'>(null);

  // Attendance form
  const [attStudentId, setAttStudentId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<Attendance['status']>('Present');
  const [attNotes, setAttNotes] = useState('');

  // Academics form
  const [acStudentId, setAcStudentId] = useState('');
  const [acSubject, setAcSubject] = useState('');
  const [acTerm, setAcTerm] = useState(schoolOverride?.customTerm || globalConfig.currentTerm || 'Term 1');
  const [acYear, setAcYear] = useState(schoolOverride?.customAcademicYear || globalConfig.currentAcademicYear || '2026');
  const [acScore, setAcScore] = useState('');
  const [acMaxScore, setAcMaxScore] = useState('100');
  const [acGrade, setAcGrade] = useState('');
  const [acRemarks, setAcRemarks] = useState('');

  const loadData = async () => {
    try {
      const promises: Promise<void>[] = [
        getDocs(query(collection(db, 'students'), where('schoolId', '==', school.id), limit(300))).then((s) =>
          setStudents(s.docs.map((d) => d.data() as Student))
        ),
        getDocs(query(collection(db, 'classrooms'), where('schoolId', '==', school.id), limit(100))).then((s) =>
          setClassrooms(s.docs.map((d) => d.data() as Classroom))
        ),
        getDocs(query(collection(db, 'announcements'), where('schoolId', '==', school.id), limit(100))).then((s) =>
          setAnnouncements(s.docs.map((d) => d.data() as Announcement))
        ),
      ];
      if (isTeacherOrAcademic) {
        promises.push(
          getDocs(query(collection(db, 'attendance'), where('schoolId', '==', school.id), limit(200))).then((s) =>
            setAttendance(s.docs.map((d) => d.data() as Attendance))
          ),
          getDocs(query(collection(db, 'academic_records'), where('schoolId', '==', school.id), limit(200))).then((s) =>
            setAcademics(s.docs.map((d) => d.data() as AcademicRecord))
          )
        );
      }
      await Promise.all(promises);
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.id, membership.role]);

  const handleSdmsLookup = async (e: FormEvent) => {
    e.preventDefault();
    const q = sdmsQuery.trim().toLowerCase();
    if (!q) return;
    const hit = students.find(
      (s) =>
        s.sdmsNumber.toLowerCase() === q ||
        s.studentNumber.toLowerCase() === q
    );
    setLookupResult(hit || 'not_found');
    if (hit) {
      await recordAuditLog({
        scope: 'school',
        schoolId: school.id,
        actorRole: membership.role,
        action: 'sdms_student_lookup',
        targetType: 'student',
        targetId: hit.id,
        summary: `Authorized SDMS/ID lookup performed for ${hit.studentNumber}.`,
        outcome: 'Success',
      });
    }
  };

  const handleLogAttendance = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === attStudentId);
    if (!stu || !user) return;
    try {
      const id = generateId('att');
      await setDoc(doc(db, 'attendance', id), {
        id,
        schoolId: school.id,
        classroomId: stu.classroomId || '',
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        parentUid: stu.parentUid || '',
        date: attDate,
        status: attStatus,
        notes: attNotes.trim().slice(0, 400),
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAttNotes('');
      setFeedback({ tone: 'success', text: 'Attendance recorded.' });
      await loadData();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleSaveAcademic = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === acStudentId);
    if (!stu || !user) return;
    try {
      const id = generateId('acad');
      await setDoc(doc(db, 'academic_records', id), {
        id,
        schoolId: school.id,
        classroomId: stu.classroomId || '',
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        parentUid: stu.parentUid || '',
        subject: acSubject.trim().slice(0, 100),
        term: acTerm,
        academicYear: acYear,
        score: Number(acScore),
        maxScore: Number(acMaxScore) || 100,
        grade: acGrade.trim().slice(0, 16),
        remarks: acRemarks.trim().slice(0, 400),
        recordedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAcSubject('');
      setAcScore('');
      setAcGrade('');
      setAcRemarks('');
      setFeedback({ tone: 'success', text: 'Academic record saved.' });
      await loadData();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  return (
    <DashboardShell
      brandSubtitle={school.name}
      headerTitle={navItems.find((n) => n.id === tab)?.label || 'Workspace'}
      headerMeta={`${SCHOOL_ROLE_LABELS[membership.role]} · ${school.district}`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="space-y-6">
        <PlatformAnnouncementsBanner announcements={platformAnnouncements} />
        {feedback && (
          <Alert tone={feedback.tone} onDismiss={() => setFeedback(null)}>
            {feedback.text}
          </Alert>
        )}

        {tab === 'lookup' && (
          <div className="space-y-6">
            <form onSubmit={handleSdmsLookup} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Authorized Student Lookup (SDMS / Student ID)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Search is strictly restricted to students enrolled in {school.name}. Lookups are audit logged.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Input
                  value={sdmsQuery}
                  onChange={(e) => setSdmsQuery(e.target.value)}
                  placeholder="Enter exact SDMS number or Student ID..."
                  required
                />
                <Button type="submit">Lookup Student</Button>
              </div>
            </form>

            {lookupResult === 'not_found' && (
              <Alert tone="warning">No student matching that identifier was found inside {school.name}.</Alert>
            )}

            {lookupResult && lookupResult !== 'not_found' && (
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  {lookupResult.firstName} {lookupResult.lastName}
                </h3>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div><dt className="text-xs text-slate-500">Student ID</dt><dd className="font-mono text-slate-900">{lookupResult.studentNumber}</dd></div>
                  <div><dt className="text-xs text-slate-500">SDMS Number</dt><dd className="font-mono text-slate-900">{lookupResult.sdmsNumber || '—'}</dd></div>
                  <div><dt className="text-xs text-slate-500">Classroom</dt><dd className="text-slate-900">{lookupResult.classroomName || lookupResult.gradeLevel || '—'}</dd></div>
                  <div><dt className="text-xs text-slate-500">Enrollment</dt><dd><StatusText status={lookupResult.enrollmentStatus} /></dd></div>
                </dl>
                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  Displaying only fields authorized for your role ({SCHOOL_ROLE_LABELS[membership.role]}).
                </p>
              </div>
            )}
          </div>
        )}

        {tab === 'classrooms' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Classroom</th>
                  <th className="px-4 py-3">Grade / Year</th>
                  <th className="px-4 py-3">Assigned Teacher</th>
                  <th className="px-4 py-3 text-right">Capacity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classrooms.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No classrooms configured yet.</td></tr>
                ) : classrooms.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.gradeLevel} · {c.academicYear}</td>
                    <td className="px-4 py-3 text-slate-600">{c.teacherName || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">{c.capacity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'attendance' && isTeacherOrAcademic && (
          <div className="space-y-6">
            <form onSubmit={handleLogAttendance} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900">Record Attendance</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Field label="Student">
                  <Select value={attStudentId} onChange={(e) => setAttStudentId(e.target.value)} required>
                    <option value="">Select student...</option>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                  </Select>
                </Field>
                <Field label="Date"><Input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} required /></Field>
                <Field label="Status">
                  <Select value={attStatus} onChange={(e) => setAttStatus(e.target.value as Attendance['status'])}>
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Late">Late</option>
                    <option value="Excused">Excused</option>
                  </Select>
                </Field>
                <Field label="Notes"><Input value={attNotes} onChange={(e) => setAttNotes(e.target.value)} placeholder="Optional" /></Field>
              </div>
              <Button type="submit">Save Attendance</Button>
            </form>

            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums">{a.date}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{a.studentName}</td>
                      <td className="px-4 py-2.5"><StatusText status={a.status} /></td>
                      <td className="px-4 py-2.5 text-slate-600">{a.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'academics' && isTeacherOrAcademic && (
          <div className="space-y-6">
            <form onSubmit={handleSaveAcademic} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900">Record Academic Assessment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Field label="Student">
                  <Select value={acStudentId} onChange={(e) => setAcStudentId(e.target.value)} required>
                    <option value="">Select student...</option>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
                  </Select>
                </Field>
                <Field label="Subject"><Input value={acSubject} onChange={(e) => setAcSubject(e.target.value)} required placeholder="Mathematics" /></Field>
                <Field label="Term">
                  <Select value={acTerm} onChange={(e) => setAcTerm(e.target.value)}>
                    <option value="Term 1">Term 1</option>
                    <option value="Term 2">Term 2</option>
                    <option value="Term 3">Term 3</option>
                  </Select>
                </Field>
                <Field label="Academic Year"><Input value={acYear} onChange={(e) => setAcYear(e.target.value)} required /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Field label="Score"><Input type="number" value={acScore} onChange={(e) => setAcScore(e.target.value)} required /></Field>
                <Field label="Max Score"><Input type="number" value={acMaxScore} onChange={(e) => setAcMaxScore(e.target.value)} required /></Field>
                <Field label="Grade"><Input value={acGrade} onChange={(e) => setAcGrade(e.target.value)} placeholder="A" /></Field>
                <Field label="Remarks"><Input value={acRemarks} onChange={(e) => setAcRemarks(e.target.value)} /></Field>
              </div>
              <Button type="submit">Save Assessment</Button>
            </form>

            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Term</th>
                    <th className="px-4 py-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {academics.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{r.studentName}</td>
                      <td className="px-4 py-2.5 text-slate-700">{r.subject}</td>
                      <td className="px-4 py-2.5 text-slate-600">{r.term} · {r.academicYear}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                        {r.score} / {r.maxScore} {r.grade ? `(${r.grade})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'verify' && (
          <StudentActivityVerification
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole={membership.role}
            canConfirmReturn={membership.role !== 'staff'}
          />
        )}

        {tab === 'report' && (
          <CaseReportForm
            schoolId={school.id}
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole={membership.role}
            defaultCategory={isDisciplineOfficer ? 'discipline' : 'medical'}
          />
        )}

        {tab === 'medical_cases' && isHealthOfficer && (
          <CaseManagementPanel
            schoolId={school.id}
            category="medical"
            title="Medical Referrals Queue"
            subtitle="Strictly confidential health referrals routed by teachers and staff. Isolated from all other school roles."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole="health_officer"
          />
        )}

        {tab === 'health' && isHealthOfficer && (
          <HealthManagementModule schoolId={school.id} actorUid={user?.uid || ''} students={students} />
        )}

        {tab === 'discipline_cases' && isDisciplineOfficer && (
          <CaseManagementPanel
            schoolId={school.id}
            category="discipline"
            title="Discipline Cases Queue"
            subtitle="Investigate submitted incidents, record decisions and follow-ups, and export authorized reports."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole="discipline_officer"
            allowExportCsv
          />
        )}

        {tab === 'discipline' && isDisciplineOfficer && (
          <DisciplineManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorRole="discipline_officer"
            students={students}
          />
        )}

        {tab === 'permissions' && (
          <PermissionManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole={membership.role}
            students={students}
            canApprove={membership.role === 'academic_staff' || membership.role === 'discipline_officer'}
            canApproveMedical={isHealthOfficer}
          />
        )}

        {tab === 'announcements' && (
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <EmptyState title="No announcements" description="School announcements appear here when published." />
            ) : announcements.map((a) => (
              <article key={a.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">{a.title}</h3>
                  <span className="text-xs text-slate-500">{a.audience}</span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{a.body}</p>
              </article>
            ))}
          </div>
        )}

        {tab === 'notifications' && (
          <NotificationsPanel
            schoolId={school.id}
            uid={user?.uid || ''}
            role={membership.role}
            onCountChange={setUnreadCount}
          />
        )}
      </div>
    </DashboardShell>
  );
}
