import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button } from '../components/ui';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { db, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import { SCHOOL_ROLE_LABELS, type StaffInvitation } from '../types/circa';

export function AcceptInvitePage() {
  const { params, navigate } = useRouter();
  const { user, authReady, refreshMemberships } = useAuth();
  const inviteId = (params.get('id') || '').trim();

  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<StaffInvitation | null>(null);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!authReady) return;
    if (!inviteId) {
      setError('Invitation identifier is missing.');
      setLoading(false);
      return;
    }
    if (!user) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    getDoc(doc(db, 'staff_invitations', inviteId))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setError('Invitation not found or your account does not match the invited email address.');
          return;
        }
        const data = snap.data() as StaffInvitation;
        if (data.status === 'Revoked') {
          setError('This invitation has been revoked by the school.');
        } else if (data.status === 'Accepted') {
          setError('This invitation has already been accepted.');
        } else if (data.expiresAtMs < Date.now()) {
          setError('This invitation has expired.');
        } else if (data.email.toLowerCase() !== (user.email || '').toLowerCase()) {
          setError(`This invitation is strictly bound to ${data.email}. Sign in with that account to accept.`);
        } else {
          setInvite(data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(parseFriendlyError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, inviteId]);

  const handleAccept = async () => {
    if (!user || !invite) return;
    setAccepting(true);
    setError('');
    try {
      const memberId = `${invite.schoolId}_${user.uid}`;
      const batch = writeBatch(db);
      batch.set(doc(db, 'school_users', memberId), {
        id: memberId,
        schoolId: invite.schoolId,
        uid: user.uid,
        email: (user.email || invite.email).toLowerCase(),
        displayName: user.displayName || invite.email.split('@')[0],
        role: invite.role,
        status: 'Active',
        departmentId: invite.departmentId || '',
        invitationId: invite.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'staff_invitations', invite.id), {
        status: 'Accepted',
        acceptedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();

      await recordAuditLog({
        scope: 'school',
        schoolId: invite.schoolId,
        actorRole: invite.role,
        action: 'invitation_accepted',
        targetType: 'staff_invitation',
        targetId: invite.id,
        summary: `Accepted school invitation for role ${invite.role}.`,
        outcome: 'Success',
      });

      await refreshMemberships();
      setAccepted(true);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setAccepting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-20">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-5">
          <h1 className="font-display text-2xl font-bold text-slate-900">Accept School Invitation</h1>

          {!user && (
            <>
              <Alert tone="info">
                Sign in using the invited email address before accepting this school invitation.
              </Alert>
              <Button onClick={() => navigate('/login/staff')}>Sign In to Continue</Button>
            </>
          )}

          {user && loading && <Alert tone="info">Validating invitation details...</Alert>}
          {error && <Alert tone="error">{error}</Alert>}

          {accepted && (
            <>
              <Alert tone="success" title="Invitation accepted">
                Your account is now connected to <strong>{invite?.schoolName}</strong>.
              </Alert>
              <Button onClick={() => navigate('/dashboard')}>Open Dashboard</Button>
            </>
          )}

          {user && invite && !accepted && !error && (
            <div className="space-y-4">
              <div className="text-sm text-slate-700 space-y-1.5 border border-slate-200 rounded-md p-4 bg-slate-50">
                <p><span className="font-semibold text-slate-900">School:</span> {invite.schoolName}</p>
                <p><span className="font-semibold text-slate-900">Assigned Role:</span> {SCHOOL_ROLE_LABELS[invite.role]}</p>
                <p><span className="font-semibold text-slate-900">Bound Email:</span> {invite.email}</p>
              </div>
              <Button onClick={handleAccept} disabled={accepting} className="w-full" size="lg">
                {accepting ? 'Activating Membership...' : 'Accept & Join School Workspace'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
