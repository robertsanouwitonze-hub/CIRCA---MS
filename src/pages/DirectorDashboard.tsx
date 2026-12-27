import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  ClipboardCheck,
  Download,
  HeartHandshake,
  LayoutGrid,
  Megaphone,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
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
import { PlatformAnnouncementsBanner } from '../components/PlatformAnnouncementsBanner';
import { PermissionManagementModule } from '../components/SchoolWelfareModules';
import { CaseManagementPanel } from '../components/school/CaseManagementPanel';
import { CaseReportForm } from '../components/school/CaseReportForm';
import { NotificationsPanel, useUnreadNotificationCount } from '../components/school/NotificationsPanel';
import { StudentActivityVerification } from '../components/school/StudentActivityVerification';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  Select,
  StatusText,
  Textarea,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type AcademicRecord,
  type Announcement,
  type Attendance,
  type Classroom,
  type Department,
  type School,
  type SchoolUser,
  type Student,
} from '../types/circa';

export function DirectorDashboard({
  school,
  membership,
}: {
  school: School;
  membership: SchoolUser;
}) {
  const { user, effectiveModules, platformAnnouncements } = useAuth();
  const { unreadCount, setUnreadCount } = useUnreadNotificationCount(
    school.id,
    user?.uid || '',
    membership.role
  );

  const navItems: NavItem[] = useMemo(() => {
    const items: NavItem[] = [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'verify', label: 'Verify Activity', icon: ShieldCheck },
      { id: 'welfare', label: 'Welfare Cases', icon: HeartHandshake },
    ];
    if (effectiveModules.discipline) {
      items.push({ id: 'discipline', label: 'Discipline Cases', icon: ShieldAlert });
    }
    items.push({ id: 'report', label: 'Report / Refer', icon: Send });
    if (effectiveModules.permissions) {
      items.push({ id: 'permissions', label: 'Permissions', icon: ClipboardCheck });
    }
    if (effectiveModules.attendance) {
      items.push({ id: 'attendance', label: 'Attendance', icon: UserCheck });
    }
    if (effectiveModules.academics) {
      items.push({ id: 'academics', label: 'Academics', icon: BookOpen });
    }
    items.push({ id: 'directory', label: 'Staff & Classes', icon: Users });
    if (effectiveModules.announcements) {
      items.push({ id: 'announcements', label: 'Announcements', icon: Megaphone });
    }
    items.push({
      id: 'notifications',
      label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
      icon: Bell,
    });
    return items;
  }, [effectiveModules, unreadCount]);

  const [tab, setTab] = useState('overview');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<SchoolUser[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [academics, setAcademics] = useState<AcademicRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'All' | 'Staff' | 'Parents'>('All');

  const loadData = async () => {
    try {
      const [sSnap, mSnap, cSnap, dSnap, attSnap, acSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'students'), where('schoolId', '==', school.id), limit(300))),
        getDocs(query(collection(db, 'school_users'), where('schoolId', '==', school.id), limit(150))),
        getDocs(query(collection(db, 'classrooms'), where('schoolId', '==', school.id), limit(100))),
        getDocs(query(collection(db, 'departments'), where('schoolId', '==', school.id), limit(100))),
        getDocs(query(collection(db, 'attendance'), where('schoolId', '==', school.id), limit(250))),
        getDocs(query(collection(db, 'academic_records'), where('schoolId', '==', school.id), limit(250))),
        getDocs(query(collection(db, 'announcements'), where('schoolId', '==', school.id), limit(100))),
      ]);
      setStudents(sSnap.docs.map((d) => d.data() as Student));
      setStaff(mSnap.docs.map((d) => d.data() as SchoolUser));
      setClassrooms(cSnap.docs.map((d) => d.data() as Classroom));
      setDepartments(dSnap.docs.map((d) => d.data() as Department));
      setAttendance(attSnap.docs.map((d) => d.data() as Attendance));
      setAcademics(acSnap.docs.map((d) => d.data() as AcademicRecord));
      setAnnouncements(aSnap.docs.map((d) => d.data() as Announcement));
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.id]);

  const handlePostAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      const id = generateId('ann');
      await setDoc(doc(db, 'announcements', id), {
        id,
        schoolId: school.id,
        title: annTitle.trim().slice(0, 180),
        body: annBody.trim().slice(0, 2500),
        audience: annAudience,
        authorUid: user.uid,
        authorName: (user.displayName || membership.displayName || 'Director').slice(0, 140),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog({
        scope: 'school',
        schoolId: school.id,
        actorRole: 'director',
        action: 'announcement_published',
        targetType: 'announcement',
        targetId: id,
        summary: `Published announcement "${annTitle.trim().slice(0, 80)}" (${annAudience}).`,
        outcome: 'Success',
      });
      setAnnTitle('');
      setAnnBody('');
      setFeedback({ tone: 'success', text: 'Announcement published.' });
      await loadData();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const exportAttendanceCsv = () => {
    const rows = [
      ['Date', 'Student', 'Status', 'Notes'],
      ...attendance.map((a) => [a.date, a.studentName, a.status, a.notes || '']),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `circa-attendance-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const actorName = user?.displayName || membership.displayName || 'Director';

  return (
    <DashboardShell
      brandSubtitle={school.name}
      headerTitle={navItems.find((n) => n.id === tab)?.label || 'Director Dashboard'}
      headerMeta={`${SCHOOL_ROLE_LABELS.director} · ${school.district}`}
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

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Enrolled Students', value: students.length, sub: 'No student logins' },
                { label: 'Active Staff & Parents', value: staff.length, sub: `${departments.length} departments` },
                { label: 'Classrooms', value: classrooms.length, sub: 'Operational classes' },
                { label: 'Unread Alerts', value: unreadCount, sub: 'Role-routed notices' },
              ].map((k) => (
                <div key={k.label} className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">{k.label}</p>
                  <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-2">{k.value}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{k.sub}</p>
                </div>
              ))}
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
              <strong className="text-slate-900">Confidentiality Boundary:</strong> As Director / Head Teacher, you have full operational, academic, welfare, and discipline oversight. Confidential medical records and clinic visit notes remain strictly isolated with Health Personnel.
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => setTab('verify')}
                className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-lg p-5 space-y-1 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-5 h-5 text-sky-700" aria-hidden="true" />
                <p className="font-semibold text-slate-900 text-sm pt-1">Verify Student Activity</p>
                <p className="text-xs text-slate-500">Check current whereabouts and return confirmations.</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('welfare')}
                className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-lg p-5 space-y-1 transition-colors cursor-pointer"
              >
                <HeartHandshake className="w-5 h-5 text-sky-700" aria-hidden="true" />
                <p className="font-semibold text-slate-900 text-sm pt-1">Welfare Oversight</p>
                <p className="text-xs text-slate-500">Review active student welfare cases and follow-ups.</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('discipline')}
                className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-lg p-5 space-y-1 transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-5 h-5 text-sky-700" aria-hidden="true" />
                <p className="font-semibold text-slate-900 text-sm pt-1">Discipline Cases</p>
                <p className="text-xs text-slate-500">Monitor investigations, decisions, and CSV reports.</p>
              </button>
            </div>
          </div>
        )}

        {tab === 'verify' && (
          <StudentActivityVerification
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="director"
            canConfirmReturn
          />
        )}

        {tab === 'welfare' && (
          <CaseManagementPanel
            schoolId={school.id}
            category="welfare"
            title="Student Welfare Cases (Oversight)"
            subtitle="Track welfare concerns coordinated by the Animateur / Animatrice and verify follow-up completion."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="director"
            allowExportCsv
          />
        )}

        {tab === 'discipline' && effectiveModules.discipline && (
          <CaseManagementPanel
            schoolId={school.id}
            category="discipline"
            title="Discipline Cases (Oversight)"
            subtitle="Review escalated discipline incidents, recorded decisions, and immutable case timelines."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="director"
            allowExportCsv
          />
        )}

        {tab === 'report' && (
          <CaseReportForm
            schoolId={school.id}
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="director"
            defaultCategory="welfare"
          />
        )}

        {tab === 'permissions' && effectiveModules.permissions && (
          <PermissionManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorName={actorName}
            actorRole="director"
            students={students}
            canApprove
          />
        )}

        {tab === 'attendance' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                School Attendance Log ({attendance.length})
              </h2>
              {attendance.length > 0 && (
                <Button size="sm" variant="secondary" onClick={exportAttendanceCsv}>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </Button>
              )}
            </div>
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
                  {attendance.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No attendance records logged yet.</td></tr>
                  ) : attendance.map((a) => (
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

        {tab === 'academics' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
              Academic Assessments ({academics.length})
            </div>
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
                {academics.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No academic records logged yet.</td></tr>
                ) : academics.map((r) => (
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
        )}

        {tab === 'directory' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
                School Members ({staff.length})
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Name / Email</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{m.displayName}</div>
                        <div className="text-xs text-slate-500">{m.email}</div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-700">{SCHOOL_ROLE_LABELS[m.role]}</td>
                      <td className="px-4 py-2.5"><StatusText status={m.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
                Classrooms ({classrooms.length})
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Classroom</th>
                    <th className="px-4 py-2.5">Teacher</th>
                    <th className="px-4 py-2.5 text-right">Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classrooms.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">No classrooms configured.</td></tr>
                  ) : classrooms.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{c.name}</div>
                        <div className="text-xs text-slate-500">{c.gradeLevel} · {c.academicYear}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{c.teacherName || 'Unassigned'}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">{c.capacity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handlePostAnnouncement} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start">
              <h2 className="font-display text-base font-semibold text-slate-900">Publish Announcement</h2>
              <Field label="Title"><Input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required /></Field>
              <Field label="Audience">
                <Select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as Announcement['audience'])}>
                  <option value="All">All School Members</option>
                  <option value="Staff">Staff Only</option>
                  <option value="Parents">Parents Only</option>
                </Select>
              </Field>
              <Field label="Message"><Textarea rows={4} value={annBody} onChange={(e) => setAnnBody(e.target.value)} required /></Field>
              <Button type="submit" className="w-full">Publish</Button>
            </form>
            <div className="lg:col-span-7 space-y-3">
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
          </div>
        )}

        {tab === 'notifications' && (
          <NotificationsPanel
            schoolId={school.id}
            uid={user?.uid || ''}
            role="director"
            onCountChange={setUnreadCount}
          />
        )}
      </div>
    </DashboardShell>
  );
}
