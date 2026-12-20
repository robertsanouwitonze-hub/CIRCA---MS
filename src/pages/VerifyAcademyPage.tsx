import { useEffect, useState } from 'react';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button } from '../components/ui';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { verifyAcademyChallenge } from '../lib/api';
import { recordAuditLog } from '../lib/firebase';

export function VerifyAcademyPage() {
  const { params, navigate } = useRouter();
  const { user, authReady, setAcademySession } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Validating single-use verification link...');

  const challengeId = params.get('challengeId') || '';
  const token = params.get('token') || '';

  useEffect(() => {
    if (!authReady) return;
    if (!challengeId || !token) {
      setStatus('error');
      setMessage('The verification link is incomplete or missing required parameters.');
      return;
    }
    if (!user) {
      setStatus('error');
      setMessage(
        'Please sign in as the authorized CIRCA Academy owner in this browser before verifying this login link.'
      );
      return;
    }

    let cancelled = false;
    verifyAcademyChallenge(challengeId, token)
      .then(async (res) => {
        if (cancelled) return;
        setAcademySession(res.academySessionToken, res.expiresAt);
        await recordAuditLog({
          scope: 'platform',
          actorRole: 'academy_owner',
          action: 'academy_login_verified',
          targetType: 'academy_session',
          targetId: challengeId,
          summary: 'Academy owner completed single-use email verification and started session.',
          outcome: 'Success',
        });
        setStatus('success');
        setMessage('Verification confirmed. Your secure CIRCA Academy session is now active.');
        setTimeout(() => navigate('/academy', true), 900);
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'Verification failed.');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, challengeId, token, setAcademySession, navigate]);

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-24">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-5">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Academy Session Verification
          </h1>
          {status === 'loading' && <Alert tone="info">{message}</Alert>}
          {status === 'success' && <Alert tone="success">{message}</Alert>}
          {status === 'error' && <Alert tone="error">{message}</Alert>}
          <div className="flex gap-3">
            {status === 'success' ? (
              <Button onClick={() => navigate('/academy', true)}>Open Academy Console</Button>
            ) : (
              <Button onClick={() => navigate('/login/academy')}>Return to Academy Login</Button>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
