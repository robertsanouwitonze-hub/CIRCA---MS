import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ClipboardCheck,
  HeartHandshake,
  LayoutGrid,
  Megaphone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { PlatformAnnouncementsBanner } from '../components/PlatformAnnouncementsBanner';
import { PermissionManagementModule } from '../components/SchoolWelfareModules';
import { CaseManagementPanel } from '../components/school/CaseManagementPanel';
import { CaseReportForm } from '../components/school/CaseReportForm';
import { NotificationsPanel, useUnreadNotificationCount } from '../components/school/NotificationsPanel';
import { StudentActivityVerification } from '../components/school/StudentActivityVerification';
import { Alert, EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { db, parseFriendlyError } from '../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type Announcement,
  type School,
  type SchoolUser,
  type Student,
} from '../types/circa';

export function AnimateurDashboard({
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
      { id: 'welfare', label: 'Welfare Cases', icon: HeartHandshake },
      { id: 'verify', label: 'Verify Activity', icon: ShieldCheck },
      { id: 'report', label: 'Report / Refer', icon: Send },
    ];
    if (effectiveModules.permissions) {
      items.push({ id: 'permissions', label: 'Permissions', icon: ClipboardCheck });
    }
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

  const [tab, setTab] = useState('welfare');
  const [students, setStudents] = useState<Student[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      getDocs(query(collection(db, 'students'), where('schoolId', '==', school.id), limit(300))).then((s) =>
        setStudents(s.docs.map((d) => d.data() as Student))
      ),
      getDocs(query(collection(db, 'announcements'), where('schoolId', '==', school.id), limit(100))).then((s) =>
        setAnnouncements(s.docs.map((d) => d.data() as Announcement))
      ),
    ]).catch((err) => setError(parseFriendlyError(err)));
  }, [school.id]);

  const actorName = user?.displayName || membership.displayName || 'Animateur';

  return (
    <DashboardShell
      brandSubtitle={school.name}
      headerTitle={navItems.find((n) => n.id === tab)?.label || 'Welfare Workspace'}
      headerMeta={`${SCHOOL_ROLE_LABELS.animateur} · ${school.district}`}
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="space-y-6">
        <PlatformAnnouncementsBanner announcements={platformAnnouncements} />
        {error && <Alert tone="error" onDismiss={() => setError('')}>{error}</Alert>}

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Enrolled Students</p>
                <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums mt-2">{students.length}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Unread Welfare Alerts</p>
                <p className="font-display text-3xl font-semibold text-sky-700 tabular-nums mt-2">{unreadCount}</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <p className="text-xs font-medium text-slate-500">Department Scope</p>
                <p className="font-display text-lg font-semibold text-slate-900 mt-3">Student Welfare</p>
              </div>
            </div>

            <div className="bg-sky-50 border border-sky-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed">
              <strong className="text-slate-900">Role Separation:</strong> Your workspace manages student welfare cases, follow-ups, supervision, and return confirmations. You may refer students to Health Personnel when clinical assessment is required without gaining unrestricted access to medical or discipline records.
            </div>
          </div>
        )}

        {tab === 'welfare' && (
          <CaseManagementPanel
            schoolId={school.id}
            category="welfare"
            title="Student Welfare Cases"
            subtitle="Receive welfare referrals, record support actions and follow-ups, and escalate clinical concerns to Health Personnel."
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="animateur"
            allowReferToHealth
          />
        )}

        {tab === 'verify' && (
          <StudentActivityVerification
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="animateur"
            canConfirmReturn
          />
        )}

        {tab === 'report' && (
          <CaseReportForm
            schoolId={school.id}
            students={students}
            actorUid={user?.uid || ''}
            actorEmail={user?.email || ''}
            actorName={actorName}
            actorRole="animateur"
            defaultCategory="welfare"
          />
        )}

        {tab === 'permissions' && effectiveModules.permissions && (
          <PermissionManagementModule
            schoolId={school.id}
            actorUid={user?.uid || ''}
            actorName={actorName}
            actorRole="animateur"
            students={students}
            canApprove={false}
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
            role="animateur"
            onCountChange={setUnreadCount}
          />
        )}
      </div>
    </DashboardShell>
  );
}
