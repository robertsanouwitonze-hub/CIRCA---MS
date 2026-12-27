import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutGrid,
  Megaphone,
  School as SchoolIcon,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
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
  updateDoc,
  where,
} from 'firebase/firestore';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { StudentExcelImport } from '../components/StudentExcelImport';
import {
  DisciplineManagementModule,
  PermissionManagementModule,
} from '../components/SchoolWelfareModules';
import { CaseManagementPanel } from '../components/school/CaseManagementPanel';
import { NotificationsPanel, useUnreadNotificationCount } from '../components/school/NotificationsPanel';
import { StudentActivityVerification } from '../components/school/StudentActivityVerification';
import { PlatformAnnouncementsBanner } from '../components/PlatformAnnouncementsBanner';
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
import { sendBrevoEmail } from '../lib/api';
import { getNotificationTemplate, renderTemplateText } from '../lib/controlCenter';
import {
  SCHOOL_ROLE_LABELS,
  type Announcement,
  type Classroom,
  type Department,
  type School,
  type SchoolRole,
  type SchoolUser,
  type StaffInvitation,
  type Student,
} from '../types/circa';

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'profile', label: 'School Profile', icon: SchoolIcon },
  { id: 'staff', label: 'Staff & Invitations', icon: UserPlus },
  { id: 'departments', label: 'Departments', icon: Layers },
  { id: 'classrooms', label: 'Classrooms', icon: Building2 },
  { id: 'students', label: 'Students & Import', icon: GraduationCap },
  { id: 'parents', label: 'Parent Links', icon: Users },
  { id: 'verify', label: 'Verify Activity', icon: ShieldCheck },
  { id: 'welfare_cases', label: 'Welfare Cases', icon: HeartHandshake },
  { id: 'permissions', label: 'Permissions', icon: ClipboardCheck },
  { id: 'discipline', label: 'Discipline', icon: ShieldAlert },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export function SchoolOwnerDashboard({ school }: { school: School }) {
  const {
    user,
    refreshMemberships,
    globalConfig,
    schoolOverride,
    effectiveModules,
    effectiveLimits,
    platformAnnouncements,
    notificationTemplates,
  } = useAuth();
  const { unreadCount, setUnreadCount } = useUnreadNotificationCount(
    school.id,
    user?.uid || '',
    'school_owner'
  );
  const navItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.id === 'permissions') return effectiveModules.permissions;
        if (item.id === 'discipline') return effectiveModules.discipline;
        if (item.id === 'announcements') return effectiveModules.announcements;
        if (item.id === 'parents') return effectiveModules.parentPortal;
        return true;
      }).map((item) =>
        item.id === 'notifications' && unreadCount > 0
          ? { ...item, label: `Notifications (${unreadCount})` }
          : item
      ),
    [effectiveModules, unreadCount]
  );
  const [tab, setTab] = useState('overview');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);

  const [staffMembers, setStaffMembers] = useState<SchoolUser[]>([]);
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  // Profile form
  const [schoolName, setSchoolName] = useState(school.name);
  const [schoolLocation, setSchoolLocation] = useState(school.location);
  const [schoolPhone, setSchoolPhone] = useState(school.contactPhone);

  // Staff Invite form
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<SchoolRole>('teacher');
  const [invDept, setInvDept] = useState('');
  const [lastInviteLink, setLastInviteLink] = useState('');
  const [inviteEmailStatus, setInviteEmailStatus] = useState<{ sent: boolean; message: string } | null>(null);

  // Department form
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  // Classroom form
  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState('');
  const [clsYear, setClsYear] = useState(
    schoolOverride?.customAcademicYear || globalConfig.currentAcademicYear || '2026'
  );
  const [clsDeptId, setClsDeptId] = useState('');
  const [clsTeacherName, setClsTeacherName] = useState('');
  const [clsCapacity, setClsCapacity] = useState(40);

  // Student form
  const [stuSearch, setStuSearch] = useState('');
  const [stuNumber, setStuNumber] = useState('');
  const [stuSdms, setStuSdms] = useState('');
  const [stuFirst, setStuFirst] = useState('');
  const [stuLast, setStuLast] = useState('');
  const [stuClassId, setStuClassId] = useState('');
  const [stuParentName, setStuParentName] = useState('');
  const [stuParentPhone, setStuParentPhone] = useState('');

  // Parent link form
  const [linkStudentId, setLinkStudentId] = useState('');
  const [linkParentUid, setLinkParentUid] = useState('');
  const [linkParentEmail, setLinkParentEmail] = useState('');
  const [linkRelation, setLinkRelation] = useState('Guardian');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'All' | 'Staff' | 'Parents'>('All');

  const loadWorkspace = async () => {
    try {
      const [mSnap, iSnap, dSnap, cSnap, sSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'school_users'), where('schoolId', '==', school.id), limit(150))),
        getDocs(query(collection(db, 'staff_invitations'), where('schoolId', '==', school.id), limit(150))),
        getDocs(query(collection(db, 'departments'), where('schoolId', '==', school.id), limit(100))),
        getDocs(query(collection(db, 'classrooms'), where('schoolId', '==', school.id), limit(100))),
        getDocs(query(collection(db, 'students'), where('schoolId', '==', school.id), limit(300))),
        getDocs(query(collection(db, 'announcements'), where('schoolId', '==', school.id), limit(100))),
      ]);
      setStaffMembers(mSnap.docs.map((d) => d.data() as SchoolUser));
      setInvitations(iSnap.docs.map((d) => d.data() as StaffInvitation));
      setDepartments(dSnap.docs.map((d) => d.data() as Department));
      setClassrooms(cSnap.docs.map((d) => d.data() as Classroom));
      setStudents(sSnap.docs.map((d) => d.data() as Student));
      setAnnouncements(aSnap.docs.map((d) => d.data() as Announcement));
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  useEffect(() => {
    loadWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [school.id]);

  const filteredStudents = useMemo(() => {
    const q = stuSearch.trim().toLowerCase();
    return students.filter(
      (s) =>
        !q ||
        s.studentNumber.toLowerCase().includes(q) ||
        s.sdmsNumber.toLowerCase().includes(q) ||
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q)
    );
  }, [students, stuSearch]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await updateDoc(doc(db, 'schools', school.id), {
        name: schoolName.trim().slice(0, 160),
        location: schoolLocation.trim().slice(0, 200),
        contactPhone: schoolPhone.trim().slice(0, 40),
        updatedAt: serverTimestamp(),
      });
      await refreshMemberships();
      setFeedback({ tone: 'success', text: 'School profile updated.' });
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleInviteStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLastInviteLink('');
    setInviteEmailStatus(null);
    if (staffMembers.length >= effectiveLimits.maxStaff) {
      setFeedback({
        tone: 'error',
        text: `Staff account limit reached (${effectiveLimits.maxStaff}). Contact CIRCA Academy to increase your school plan limit.`,
      });
      return;
    }
    const cleanEmail = invEmail.trim().toLowerCase();
    const expiryDays = Math.max(1, Math.min(365, globalConfig.defaultInvitationExpiryDays || 14));
    try {
      const id = generateId('sinv');
      await setDoc(doc(db, 'staff_invitations', id), {
        id,
        schoolId: school.id,
        schoolName: school.name,
        email: cleanEmail,
        role: invRole,
        departmentId: invDept,
        status: 'Active',
        expiresAtMs: Date.now() + expiryDays * 24 * 60 * 60 * 1000,
        createdByUid: user.uid,
        acceptedByUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const url = `${window.location.origin}/accept-invite?id=${encodeURIComponent(id)}`;
      setLastInviteLink(url);
      await recordAuditLog({
        scope: 'school',
        schoolId: school.id,
        actorRole: 'school_owner',
        action: 'staff_invited',
        targetType: 'staff_invitation',
        targetId: id,
        summary: `Invited ${cleanEmail} as ${invRole}.`,
        outcome: 'Success',
      });
      const tpl = getNotificationTemplate('staff_invited', notificationTemplates);
      const vars = {
        schoolName: school.name,
        platformName: globalConfig.platformName || 'CIRCA-Management System',
        email: cleanEmail,
        role: SCHOOL_ROLE_LABELS[invRole],
        expiryDays,
      };
      const emailResult = await sendBrevoEmail({
        to: cleanEmail,
        subject: renderTemplateText(tpl.subject, vars),
        heading: renderTemplateText(tpl.heading, vars),
        message: renderTemplateText(tpl.body, vars),
        actionLabel: 'Accept Invitation',
        actionUrl: url,
      });
      setInviteEmailStatus({
        sent: emailResult.sent,
        message: emailResult.sent
          ? `Invitation email sent to ${cleanEmail} via Brevo.`
          : `Invitation saved, but email was not sent (${emailResult.error || 'Brevo SMTP unavailable'}). Share the link below directly.`,
      });
      setInvEmail('');
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleAddDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (departments.length >= effectiveLimits.maxDepartments) {
      setFeedback({
        tone: 'error',
        text: `Department limit reached (${effectiveLimits.maxDepartments}). Contact CIRCA Academy to raise this limit.`,
      });
      return;
    }
    try {
      const id = generateId('dept');
      await setDoc(doc(db, 'departments', id), {
        id,
        schoolId: school.id,
        name: deptName.trim().slice(0, 120),
        code: deptCode.trim().toUpperCase().slice(0, 32),
        headName: deptHead.trim().slice(0, 120),
        description: deptDesc.trim().slice(0, 600),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDeptName('');
      setDeptCode('');
      setDeptHead('');
      setDeptDesc('');
      setFeedback({ tone: 'success', text: 'Department created.' });
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleAddClassroom = async (e: FormEvent) => {
    e.preventDefault();
    if (classrooms.length >= effectiveLimits.maxClassrooms) {
      setFeedback({
        tone: 'error',
        text: `Classroom limit reached (${effectiveLimits.maxClassrooms}). Contact CIRCA Academy to raise this limit.`,
      });
      return;
    }
    try {
      const id = generateId('cls');
      await setDoc(doc(db, 'classrooms', id), {
        id,
        schoolId: school.id,
        departmentId: clsDeptId,
        name: clsName.trim().slice(0, 100),
        gradeLevel: clsGrade.trim().slice(0, 60),
        academicYear: clsYear.trim().slice(0, 20),
        teacherUid: '',
        teacherName: clsTeacherName.trim().slice(0, 120),
        capacity: Math.max(1, Math.min(500, Number(clsCapacity))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setClsName('');
      setClsGrade('');
      setClsTeacherName('');
      setFeedback({ tone: 'success', text: 'Classroom created.' });
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (students.length >= effectiveLimits.maxStudents) {
      setFeedback({
        tone: 'error',
        text: `Student limit reached (${effectiveLimits.maxStudents}). Contact CIRCA Academy to raise your school limit.`,
      });
      return;
    }
    if (students.some((s) => s.studentNumber.toUpperCase() === stuNumber.trim().toUpperCase())) {
      setFeedback({ tone: 'error', text: 'A student with this Student ID already exists in this school.' });
      return;
    }
    try {
      const cls = classrooms.find((c) => c.id === stuClassId);
      const id = generateId('stu');
      await setDoc(doc(db, 'students', id), {
        id,
        schoolId: school.id,
        studentNumber: stuNumber.trim().slice(0, 64),
        sdmsNumber: (stuSdms.trim() || stuNumber.trim()).slice(0, 64),
        firstName: stuFirst.trim().slice(0, 100),
        lastName: stuLast.trim().slice(0, 100),
        classroomId: cls?.id || '',
        classroomName: cls?.name || '',
        gradeLevel: cls?.gradeLevel || '',
        parentName: stuParentName.trim().slice(0, 140),
        parentPhone: stuParentPhone.trim().slice(0, 40),
        parentUid: '',
        enrollmentStatus: 'Active',
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setStuNumber('');
      setStuSdms('');
      setStuFirst('');
      setStuLast('');
      setStuParentName('');
      setStuParentPhone('');
      setFeedback({ tone: 'success', text: 'Student registered.' });
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  const handleLinkParent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const stu = students.find((s) => s.id === linkStudentId);
    if (!stu || !linkParentUid.trim()) return;
    try {
      const relId = `${school.id}_${linkParentUid.trim()}_${stu.id}`;
      await setDoc(doc(db, 'parent_student_relationships', relId), {
        id: relId,
        schoolId: school.id,
        parentUid: linkParentUid.trim(),
        parentEmail: linkParentEmail.trim().toLowerCase(),
        studentId: stu.id,
        studentName: `${stu.firstName} ${stu.lastName}`,
        relationship: linkRelation,
        verified: true,
        verifiedByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'students', stu.id), {
        parentUid: linkParentUid.trim(),
        updatedAt: serverTimestamp(),
      });
      setLinkParentUid('');
      setLinkParentEmail('');
      setFeedback({ tone: 'success', text: 'Verified parent-child relationship linked.' });
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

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
        authorName: user.displayName || school.ownerName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnBody('');
      setFeedback({ tone: 'success', text: 'Announcement published.' });
      await loadWorkspace();
    } catch (err) {
      setFeedback({ tone: 'error', text: parseFriendlyError(err) });
    }
  };

  return (
    <DashboardShell
      brandSubtitle={school.name}
      headerTitle={navItems.find((n) => n.id === tab)?.label || 'Overview'}
      headerMeta={`${school.district}, ${school.sector} · School Owner · Plan: ${schoolOverride?.tier || globalConfig.defaultTier}`}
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
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Students Enrolled', value: students.length, limit: effectiveLimits.maxStudents },
                { label: 'Staff & Parent Accounts', value: staffMembers.length, limit: effectiveLimits.maxStaff },
                { label: 'Departments', value: departments.length, limit: effectiveLimits.maxDepartments },
                { label: 'Classrooms', value: classrooms.length, limit: effectiveLimits.maxClassrooms },
              ].map((k) => (
                <div key={k.label} className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">{k.label}</p>
                  <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-2">
                    {k.value}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">Limit: {k.limit}</p>
                </div>
              ))}
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <span>
                Academic Session:{' '}
                <strong className="text-slate-900">
                  {schoolOverride?.customAcademicYear || globalConfig.currentAcademicYear} ·{' '}
                  {schoolOverride?.customTerm || globalConfig.currentTerm}
                </strong>
              </span>
              <span>
                Plan Tier:{' '}
                <strong className="text-slate-900">
                  {schoolOverride?.tier || globalConfig.defaultTier}
                </strong>
              </span>
            </div>
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-xl bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-slate-900">School Profile</h2>
              <StatusText status={school.status} />
            </div>
            <Field label="Official School Name">
              <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} required />
            </Field>
            <Field label="District & Sector">
              <Input value={`${school.district} · ${school.sector}`} disabled />
            </Field>
            <Field label="Location">
              <Input value={schoolLocation} onChange={(e) => setSchoolLocation(e.target.value)} required />
            </Field>
            <Field label="Contact Phone">
              <Input value={schoolPhone} onChange={(e) => setSchoolPhone(e.target.value)} required />
            </Field>
            <Button type="submit">Save Changes</Button>
          </form>
        )}

        {tab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleInviteStaff} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start">
              <h2 className="font-display text-base font-semibold text-slate-900">Invite Staff or Parent</h2>
              <Field label="Email Address">
                <Input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} required />
              </Field>
              <Field label="Role">
                <Select value={invRole} onChange={(e) => setInvRole(e.target.value as SchoolRole)}>
                  <option value="director">Director / Head Teacher</option>
                  <option value="teacher">Teacher</option>
                  <option value="academic_staff">Academic Staff</option>
                  <option value="animateur">Animateur / Animatrice</option>
                  <option value="health_officer">Health Personnel</option>
                  <option value="discipline_officer">Discipline Officer</option>
                  <option value="staff">General Staff</option>
                  <option value="parent">Parent / Guardian</option>
                </Select>
              </Field>
              <Field label="Department (Optional)">
                <Select value={invDept} onChange={(e) => setInvDept(e.target.value)}>
                  <option value="">None</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </Field>
              <Button type="submit" className="w-full">Send School Invitation</Button>
              {lastInviteLink && (
                <Alert
                  tone={inviteEmailStatus?.sent ? 'success' : 'warning'}
                  title={
                    inviteEmailStatus?.sent
                      ? 'Invitation emailed via Brevo'
                      : 'Invitation link created (email not sent)'
                  }
                >
                  {inviteEmailStatus && <p className="mb-2">{inviteEmailStatus.message}</p>}
                  <div className="break-all font-mono text-xs">{lastInviteLink}</div>
                </Alert>
              )}
            </form>

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
                  Active Members ({staffMembers.length})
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
                    {staffMembers.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{m.displayName}</div>
                          <div className="text-xs text-slate-500">{m.email}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">{SCHOOL_ROLE_LABELS[m.role]}</td>
                        <td className="px-4 py-2.5"><StatusText status={m.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                <div className="px-4 py-3 border-b border-slate-200 text-sm font-semibold text-slate-900">
                  Invitations ({invitations.length})
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invitations.map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-4 py-2.5 text-slate-800">{inv.email}</td>
                        <td className="px-4 py-2.5 text-slate-600">{SCHOOL_ROLE_LABELS[inv.role]}</td>
                        <td className="px-4 py-2.5"><StatusText status={inv.status} /></td>
                        <td className="px-4 py-2.5 text-right">
                          {inv.status === 'Active' && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={async () => {
                                setFeedback(null);
                                try {
                                  await updateDoc(doc(db, 'staff_invitations', inv.id), {
                                    status: 'Revoked',
                                    updatedAt: serverTimestamp(),
                                  });
                                  await recordAuditLog({
                                    scope: 'school',
                                    schoolId: school.id,
                                    actorRole: 'school_owner',
                                    action: 'staff_invitation_revoked',
                                    targetType: 'staff_invitation',
                                    targetId: inv.id,
                                    summary: `Revoked invitation for ${inv.email}.`,
                                    outcome: 'Success',
                                  });
                                  setFeedback({ tone: 'success', text: `Invitation for ${inv.email} revoked.` });
                                  await loadWorkspace();
                                } catch (err) {
                                  setFeedback({ tone: 'error', text: parseFriendlyError(err) });
                                }
                              }}
                            >
                              Revoke
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'departments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddDepartment} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start">
              <h2 className="font-display text-base font-semibold text-slate-900">Create Department</h2>
              <Field label="Department Name"><Input value={deptName} onChange={(e) => setDeptName(e.target.value)} required placeholder="e.g. Sciences" /></Field>
              <Field label="Code"><Input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} required placeholder="SCI" /></Field>
              <Field label="Head of Department"><Input value={deptHead} onChange={(e) => setDeptHead(e.target.value)} /></Field>
              <Field label="Description"><Textarea rows={3} value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} /></Field>
              <Button type="submit" className="w-full">Add Department</Button>
            </form>
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Head</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">No departments created yet.</td></tr>
                  ) : departments.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 font-mono text-xs">{d.code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{d.name}</td>
                      <td className="px-4 py-3 text-slate-600">{d.headName || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'classrooms' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleAddClassroom} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4 self-start">
              <h2 className="font-display text-base font-semibold text-slate-900">Create Classroom</h2>
              <Field label="Classroom Name"><Input value={clsName} onChange={(e) => setClsName(e.target.value)} required placeholder="e.g. S4 MCB A" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Grade / Level"><Input value={clsGrade} onChange={(e) => setClsGrade(e.target.value)} required placeholder="S4" /></Field>
                <Field label="Academic Year"><Input value={clsYear} onChange={(e) => setClsYear(e.target.value)} required /></Field>
              </div>
              <Field label="Department (Optional)">
                <Select value={clsDeptId} onChange={(e) => setClsDeptId(e.target.value)}>
                  <option value="">None</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Assigned Teacher"><Input value={clsTeacherName} onChange={(e) => setClsTeacherName(e.target.value)} /></Field>
                <Field label="Capacity"><Input type="number" min={1} max={500} value={clsCapacity} onChange={(e) => setClsCapacity(Number(e.target.value))} /></Field>
              </div>
              <Button type="submit" className="w-full">Add Classroom</Button>
            </form>
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Classroom</th>
                    <th className="px-4 py-3">Grade / Year</th>
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3 text-right">Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classrooms.length === 0 ? (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No classrooms created yet.</td></tr>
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
          </div>
        )}

        {tab === 'students' && (
          <div className="space-y-6">
            {effectiveModules.excelImport ? (
              <StudentExcelImport
                schoolId={school.id}
                actorUid={user?.uid || ''}
                existingStudents={students}
                onImported={loadWorkspace}
              />
            ) : (
              <Alert tone="warning" title="Excel import disabled">
                Bulk spreadsheet import is currently disabled by CIRCA Academy platform settings.
              </Alert>
            )}

            <form onSubmit={handleAddStudent} className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <h3 className="font-display text-base font-semibold text-slate-900">Register Individual Student (No Login Created)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <Field label="Student ID"><Input value={stuNumber} onChange={(e) => setStuNumber(e.target.value)} required /></Field>
                <Field label="SDMS Number"><Input value={stuSdms} onChange={(e) => setStuSdms(e.target.value)} placeholder="Optional" /></Field>
                <Field label="First Name"><Input value={stuFirst} onChange={(e) => setStuFirst(e.target.value)} required /></Field>
                <Field label="Last Name"><Input value={stuLast} onChange={(e) => setStuLast(e.target.value)} required /></Field>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Classroom">
                  <Select value={stuClassId} onChange={(e) => setStuClassId(e.target.value)}>
                    <option value="">Unassigned</option>
                    {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </Field>
                <Field label="Parent / Guardian Name"><Input value={stuParentName} onChange={(e) => setStuParentName(e.target.value)} /></Field>
                <Field label="Parent Phone"><Input value={stuParentPhone} onChange={(e) => setStuParentPhone(e.target.value)} /></Field>
              </div>
              <Button type="submit">Register Student</Button>
            </form>

            <div className="space-y-3">
              <Input
                value={stuSearch}
                onChange={(e) => setStuSearch(e.target.value)}
                placeholder="Search students by name, Student ID, or SDMS number..."
                className="max-w-md"
              />
              {filteredStudents.length === 0 ? (
                <EmptyState title="No students found" description="Add students individually or import via Excel template." />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Student ID / SDMS</th>
                        <th className="px-4 py-3">Full Name</th>
                        <th className="px-4 py-3">Classroom</th>
                        <th className="px-4 py-3">Parent / Guardian</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => (
                        <tr key={s.id}>
                          <td className="px-4 py-3 font-mono text-xs">
                            <div>{s.studentNumber}</div>
                            {s.sdmsNumber && s.sdmsNumber !== s.studentNumber && (
                              <div className="text-slate-500">SDMS: {s.sdmsNumber}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">{s.firstName} {s.lastName}</td>
                          <td className="px-4 py-3 text-slate-600">{s.classroomName || s.gradeLevel || '—'}</td>
                          <td className="px-4 py-3 text-slate-600">{s.parentName ? `${s.parentName} ${s.parentPhone}` : '—'}</td>
                          <td className="px-4 py-3"><StatusText status={s.enrollmentStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'parents' && (
          <form onSubmit={handleLinkParent} className="max-w-xl bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">Link Verified Parent to Student</h2>
            <p className="text-xs text-slate-500">
              Parents can only view students explicitly linked to their verified account by the school owner.
            </p>
            <Field label="Student">
              <Select value={linkStudentId} onChange={(e) => setLinkStudentId(e.target.value)} required>
                <option value="">Select student...</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentNumber})</option>
                ))}
              </Select>
            </Field>
            <Field label="Parent Firebase Auth UID">
              <Select value={linkParentUid} onChange={(e) => {
                setLinkParentUid(e.target.value);
                const found = staffMembers.find((m) => m.uid === e.target.value);
                if (found) setLinkParentEmail(found.email);
              }} required>
                <option value="">Select registered parent member...</option>
                {staffMembers.filter((m) => m.role === 'parent').map((p) => (
                  <option key={p.uid} value={p.uid}>{p.displayName} ({p.email})</option>
                ))}
              </Select>
            </Field>
            <Field label="Relationship">
              <Input value={linkRelation} onChange={(e) => setLinkRelation(e.target.value)} required />
            </Field>
            <Button type="submit">Verify &amp; Link Parent</Button>
          </form>
        )}

        {tab === 'verify' && (
          <StudentActivityVerification
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || school.ownerName}
            actorRole="school_owner"
            canConfirmReturn
          />
        )}

        {tab === 'welfare_cases' && (
          <CaseManagementPanel
            schoolId={school.id}
            category="welfare"
            title="Student Welfare Cases (Oversight)"
            subtitle="Monitor student welfare concerns coordinated by the Animateur / Animatrice. Medical records remain strictly isolated."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={user?.displayName || school.ownerName}
            actorRole="school_owner"
            allowExportCsv
          />
        )}

        {tab === 'permissions' && (
          <PermissionManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorName={user?.displayName || school.ownerName}
            actorRole="school_owner"
            students={students}
            canApprove
          />
        )}

        {tab === 'discipline' && (
          <div className="space-y-8">
            <CaseManagementPanel
              schoolId={school.id}
              category="discipline"
              title="Discipline Cases Queue"
              subtitle="Track submitted discipline referrals, decisions, and immutable case history."
              students={students}
              actorUid={user?.uid || ''}
              actorEmail={user?.email || ''}
              actorName={user?.displayName || school.ownerName}
              actorRole="school_owner"
              allowExportCsv
            />
            <DisciplineManagementModule
              schoolId={school.id}
              actorUid={user?.uid || ''}
              actorRole="school_owner"
              students={students}
            />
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
                <EmptyState title="No announcements yet" description="Published announcements appear for your chosen school audience." />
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
            role="school_owner"
            onCountChange={setUnreadCount}
          />
        )}
      </div>
    </DashboardShell>
  );
}
