import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ClipboardCheck, Megaphone, UserCheck, Users } from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { PermissionManagementModule } from '../components/SchoolWelfareModules';
import { PlatformAnnouncementsBanner } from '../components/PlatformAnnouncementsBanner';
import { Alert, EmptyState, StatusText } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { db, parseFriendlyError } from '../lib/firebase';
import type {
  AcademicRecord,
  Announcement,
  Attendance,
  School,
  SchoolUser,
  Student,
} from '../types/circa';

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'children', label: 'My Children', icon: Users },
  { id: 'attendance', label: 'Attendance', icon: UserCheck },
  { id: 'academics', label: 'Academic Updates', icon: BookOpen },
  { id: 'permissions', label: 'Permissions', icon: ClipboardCheck },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
];

export function ParentPortalDashboard({
  school,
  membership,
}: {
  school: School;
  membership: SchoolUser;
}) {
  const { user, effectiveModules, platformAnnouncements } = useAuth();
  const navItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.id === 'attendance') return effectiveModules.attendance;
        if (item.id === 'academics') return effectiveModules.academics;
        if (item.id === 'permissions') return effectiveModules.permissions;
        if (item.id === 'announcements') return effectiveModules.announcements;
        return true;
      }),
    [effectiveModules]
  );
  const [tab, setTab] = useState('children');
  const [error, setError] = useState('');

  const [children, setChildren] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [academics, setAcademics] = useState<AcademicRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function loadParentData() {
      try {
        const [stuSnap, attSnap, acadSnap, annSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'students'),
              where('schoolId', '==', school.id),
              where('parentUid', '==', user!.uid),
              limit(20)
            )
          ),
          getDocs(
            query(
              collection(db, 'attendance'),
              where('schoolId', '==', school.id),
              where('parentUid', '==', user!.uid),
              limit(100)
            )
          ),
          getDocs(
            query(
              collection(db, 'academic_records'),
              where('schoolId', '==', school.id),
              where('parentUid', '==', user!.uid),
              limit(100)
            )
          ),
          getDocs(
            query(
              collection(db, 'announcements'),
              where('schoolId', '==', school.id),
              where('audience', 'in', ['All', 'Parents']),
              limit(50)
            )
          ),
        ]);
        if (!active) return;
        setChildren(stuSnap.docs.map((d) => d.data() as Student));
        setAttendance(attSnap.docs.map((d) => d.data() as Attendance));
        setAcademics(acadSnap.docs.map((d) => d.data() as AcademicRecord));
        setAnnouncements(annSnap.docs.map((d) => d.data() as Announcement));
      } catch (err) {
        if (active) setError(parseFriendlyError(err));
      }
    }
    loadParentData();
    return () => {
      active = false;
    };
  }, [school.id, user]);

  if (!effectiveModules.parentPortal) {
    return (
      <DashboardShell
        brandSubtitle={school.name}
        headerTitle="Parent Portal Unavailable"
        headerMeta="Module disabled by platform policy"
        navItems={[{ id: 'children', label: 'Notice', icon: Users }]}
        activeTab="children"
        onTabChange={() => {}}
      >
        <Alert tone="warning" title="Parent Portal currently disabled">
          Access to the Parent / Guardian Portal is temporarily disabled for {school.name}. Please contact your school administration.
        </Alert>
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      brandSubtitle={school.name}
      headerTitle={navItems.find((n) => n.id === tab)?.label || 'My Children'}
      headerMeta="Parent / Guardian Portal · Verified Family Access"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="space-y-6">
        <PlatformAnnouncementsBanner announcements={platformAnnouncements} />
        {error && <Alert tone="error">{error}</Alert>}

        {tab === 'children' && (
          children.length === 0 ? (
            <EmptyState
              title="No verified children linked yet"
              description="Ask your school administrator to verify and link your parent account to your child's student record. Parents cannot access unrelated students."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {children.map((c) => (
                <div key={c.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {c.firstName} {c.lastName}
                    </h3>
                    <StatusText status={c.enrollmentStatus} />
                  </div>
                  <p className="text-sm text-slate-600">
                    Classroom: {c.classroomName || c.gradeLevel || 'Unassigned'}
                  </p>
                  <p className="font-mono text-xs text-slate-500">ID: {c.studentNumber}</p>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'attendance' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Child</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No attendance records available.</td></tr>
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
        )}

        {tab === 'academics' && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3">Child</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Term</th>
                  <th className="px-4 py-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {academics.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No academic records shared yet.</td></tr>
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

        {tab === 'permissions' && (
          <PermissionManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorName={user?.displayName || membership.displayName}
            actorRole="parent"
            students={children}
            canApprove={false}
          />
        )}

        {tab === 'announcements' && (
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <EmptyState title="No announcements" description="School notices addressed to parents appear here." />
            ) : announcements.map((a) => (
              <article key={a.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
                <h3 className="font-semibold text-slate-900">{a.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{a.body}</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
