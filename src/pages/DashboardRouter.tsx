import { useEffect, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Ban, Wrench } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { db } from '../lib/firebase';
import { SchoolOwnerDashboard } from './SchoolOwnerDashboard';
import { DirectorDashboard } from './DirectorDashboard';
import { AnimateurDashboard } from './AnimateurDashboard';
import { StaffRoleDashboard } from './StaffRoleDashboard';
import { ParentPortalDashboard } from './ParentPortalDashboard';
import { ACADEMY_OWNER_EMAIL, SCHOOL_ROLE_LABELS, type StaffInvitation } from '../types/circa';

export function DashboardRouter() {
  const {
    user,
    authReady,
    activeMembership,
    activeSchool,
    loadingMemberships,
    globalConfig,
    signOut,
  } = useAuth();
  const { navigate } = useRouter();

  const [pendingInvites, setPendingInvites] = useState<StaffInvitation[]>([]);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (authReady && !user) {
      navigate('/login/school', true);
    }
  }, [authReady, user, navigate]);

  useEffect(() => {
    if (!user?.email || activeMembership) return;
    getDocs(
      query(
        collection(db, 'staff_invitations'),
        where('email', '==', user.email.toLowerCase()),
        where('status', '==', 'Active'),
        limit(10)
      )
    )
      .then((snap) => setPendingInvites(snap.docs.map((d) => d.data() as StaffInvitation)))
      .catch(() => {});
  }, [user?.email, activeMembership]);

  if (!authReady || loadingMemberships) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading workspace...
      </div>
    );
  }

  if (!user) return null;

  // Platform-wide Maintenance Mode gate (Academy Owner bypasses via /academy)
  if (globalConfig.maintenanceMode && user.email?.toLowerCase() !== ACADEMY_OWNER_EMAIL) {
    return (
      <PublicLayout>
        <div className="max-w-lg mx-auto px-6 py-24">
          <div className="bg-white border border-amber-200 rounded-lg p-8 space-y-4">
            <Wrench className="w-10 h-10 text-amber-700" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Scheduled Maintenance
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {globalConfig.maintenanceMessage ||
                'CIRCA-Management System is undergoing scheduled maintenance. Please check back shortly.'}
            </p>
            <div className="flex gap-3 pt-2">
              <Button variant="secondary" onClick={() => navigate('/contact')}>
                Contact Support
              </Button>
              <Button variant="ghost" onClick={async () => { await signOut(); navigate('/'); }}>
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  // Suspended school gate (enforced on BOTH backend Firestore rules AND UI)
  if (activeSchool && activeSchool.status === 'Suspended') {
    return (
      <PublicLayout>
        <div className="max-w-lg mx-auto px-6 py-24">
          <div className="bg-white border border-red-200 rounded-lg p-8 space-y-4">
            <Ban className="w-10 h-10 text-red-700" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-slate-900">
              School Workspace Suspended
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Access to protected services for <strong>{activeSchool.name}</strong> has been suspended by CIRCA Academy. All existing school records remain preserved.
            </p>
            {activeSchool.suspensionReason && (
              <Alert tone="error" title="Recorded Reason">
                {activeSchool.suspensionReason}
              </Alert>
            )}
            <div className="flex gap-3 pt-2">
              <Button variant="secondary" onClick={() => navigate('/contact')}>
                Contact CIRCA Academy
              </Button>
              <Button variant="ghost" onClick={async () => { await signOut(); navigate('/'); }}>
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (!activeMembership || !activeSchool) {
    return (
      <PublicLayout>
        <div className="max-w-xl mx-auto px-6 py-20 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-5">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              No Active School Membership
            </h1>
            {!user.emailVerified && (
              <Alert tone="warning" title="Email verification pending">
                Please verify your email address ({user.email}) so CIRCA can unlock authorized database access.{' '}
                <button
                  type="button"
                  onClick={() => sendEmailVerification(user).then(() => setResent(true))}
                  className="underline font-semibold cursor-pointer"
                >
                  {resent ? 'Verification email resent' : 'Resend verification email'}
                </button>
              </Alert>
            )}
            <p className="text-sm text-slate-600 leading-relaxed">
              Your account (<strong>{user.email}</strong>) is authenticated, but it is not yet connected to an active school workspace.
            </p>

            {pendingInvites.length > 0 && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <h2 className="text-sm font-semibold text-slate-900">Pending Invitations For Your Email</h2>
                {pendingInvites.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between gap-4 border border-sky-200 bg-sky-50 rounded-md p-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{inv.schoolName}</p>
                      <p className="text-xs text-slate-600">{SCHOOL_ROLE_LABELS[inv.role]}</p>
                    </div>
                    <Button size="sm" onClick={() => navigate(`/accept-invite?id=${encodeURIComponent(inv.id)}`)}>
                      Accept
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button variant="secondary" onClick={() => navigate('/register-school')}>
                Register a School
              </Button>
              <Button variant="ghost" onClick={async () => { await signOut(); navigate('/'); }}>
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      </PublicLayout>
    );
  }

  if (activeMembership.role === 'school_owner') {
    return <SchoolOwnerDashboard school={activeSchool} />;
  }

  if (activeMembership.role === 'director') {
    return <DirectorDashboard school={activeSchool} membership={activeMembership} />;
  }

  if (activeMembership.role === 'animateur') {
    return <AnimateurDashboard school={activeSchool} membership={activeMembership} />;
  }

  if (activeMembership.role === 'parent') {
    return <ParentPortalDashboard school={activeSchool} membership={activeMembership} />;
  }

  return <StaffRoleDashboard school={activeSchool} membership={activeMembership} />;
}
