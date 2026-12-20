import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button, Field, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { checkAcademyOwnerEmail, createAcademySession } from '../lib/api';
import { auth, db, googleProvider, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import { ACADEMY_OWNER_EMAIL } from '../types/circa';

export function AcademyLoginPage() {
  const { navigate } = useRouter();
  const { setAcademySession, refreshMemberships } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [ownerClaimed, setOwnerClaimed] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'setup' | 'signin'>('setup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  // Check whether the single authorized Academy owner has already been claimed
  useEffect(() => {
    let active = true;
    getDoc(doc(db, 'platform_settings', 'owner_claim'))
      .then((snap) => {
        if (!active) return;
        const claimed = snap.exists() && snap.data()?.claimed === true;
        setOwnerClaimed(claimed);
        setAuthMode(claimed ? 'signin' : 'setup');
      })
      .catch(() => {
        if (active) {
          setOwnerClaimed(false);
          setAuthMode('setup');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Step 1 — Authorized email check
  const handleEmailCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const res = await checkAcademyOwnerEmail(email.trim());
      if (!res.authorized) {
        setError(
          res.error || 'Access denied. This email address is not authorized for CIRCA Academy.'
        );
        return;
      }
      setStep(2);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  // Step 2 — Initial Owner Setup (only while unclaimed) OR Password Sign-In -> Academy Session
  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const isSetup = authMode === 'setup' && !ownerClaimed;
    if (isSetup) {
      if (password.length < 8) {
        setError('Please choose a strong password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      const cred = isSetup
        ? await createUserWithEmailAndPassword(auth, email.trim(), password)
        : await signInWithEmailAndPassword(auth, email.trim(), password);

      if (cred.user.email?.toLowerCase() !== ACADEMY_OWNER_EMAIL) {
        await auth.signOut();
        setError('Access denied. Unauthorized account.');
        return;
      }

      const session = await createAcademySession();
      setAcademySession(session.academySessionToken, session.expiresAt);
      await refreshMemberships();

      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: isSetup ? 'academy_owner_setup_login' : 'academy_login_success',
        targetType: 'academy_session',
        targetId: cred.user.uid,
        summary: isSetup
          ? 'Authorized Academy owner completed initial setup and signed in.'
          : 'Academy owner authenticated via email and password.',
        outcome: 'Success',
      });

      navigate('/academy', true);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/email-already-in-use')) {
        setAuthMode('signin');
        setError('An account for this email already exists. Switch to Sign In and enter your password.');
      } else {
        setError(parseFriendlyError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleOwnerAuth = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email?.toLowerCase() !== ACADEMY_OWNER_EMAIL) {
        await auth.signOut();
        setError('Access denied. Only the authorized CIRCA Academy owner account may proceed.');
        return;
      }
      const session = await createAcademySession();
      setAcademySession(session.academySessionToken, session.expiresAt);
      await refreshMemberships();

      await recordAuditLog({
        scope: 'platform',
        actorRole: 'academy_owner',
        action: 'academy_login_google',
        targetType: 'academy_session',
        targetId: cred.user.uid,
        summary: 'Academy owner authenticated via Google Sign-In.',
        outcome: 'Success',
      });

      navigate('/academy', true);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo('If the Academy owner account exists in Firebase Auth, a password reset link has been sent.');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-6 py-16 lg:py-24">
        <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-800">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Central Platform Administration</span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              CIRCA Academy Login
            </h1>
            <p className="text-sm text-slate-600">
              Step {step} of 2 —{' '}
              {step === 1
                ? 'Authorized email check'
                : authMode === 'setup' && !ownerClaimed
                ? 'Initial owner password setup'
                : 'Password authentication'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className={`h-1.5 rounded-full ${n <= step ? 'bg-blue-700' : 'bg-slate-200'}`}
              />
            ))}
          </div>

          {error && <Alert tone="error">{error}</Alert>}
          {info && <Alert tone="success">{info}</Alert>}

          {step === 1 && (
            <form onSubmit={handleEmailCheck} className="space-y-4">
              <Field
                label="Authorized Academy Owner Email"
                hint="Only the authorized Academy owner email may proceed to password authentication."
              >
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="Enter authorized Academy email"
                />
              </Field>
              <Button type="submit" disabled={busy} className="w-full" size="lg">
                {busy ? 'Checking Email...' : 'Continue to Password'}
              </Button>
            </form>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {!ownerClaimed && (
                <div className="space-y-3">
                  <Alert tone="info" title="First-run owner setup">
                    Create your Academy owner password below, or sign in with Google. Once claimed, this setup option locks permanently.
                  </Alert>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('setup'); setError(''); }}
                      className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        authMode === 'setup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Initial Owner Setup
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('signin'); setError(''); }}
                      className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                        authMode === 'signin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <Field label="Authorized Email">
                  <Input type="email" value={email} disabled />
                </Field>
                <Field
                  label={authMode === 'setup' && !ownerClaimed ? 'Create Owner Password' : 'Password'}
                  hint={authMode === 'setup' && !ownerClaimed ? 'Minimum 8 characters' : undefined}
                >
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={authMode === 'setup' && !ownerClaimed ? 8 : 1}
                    placeholder={authMode === 'setup' && !ownerClaimed ? 'Choose a strong password' : 'Enter your password'}
                  />
                </Field>
                {authMode === 'setup' && !ownerClaimed && (
                  <Field label="Confirm Password">
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="Re-enter your password"
                    />
                  </Field>
                )}
                <Button type="submit" disabled={busy} className="w-full" size="lg">
                  {busy
                    ? 'Signing In...'
                    : authMode === 'setup' && !ownerClaimed
                    ? 'Create Account & Enter Academy'
                    : 'Sign In to Academy'}
                </Button>
              </form>

              <div className="relative py-1">
                <div className="border-t border-slate-200" />
                <span className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-xs text-slate-500">
                  or
                </span>
              </div>

              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={handleGoogleOwnerAuth}
                className="w-full"
                size="lg"
              >
                Continue with Google
              </Button>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <button
                  type="button"
                  onClick={() => { setStep(1); setError(''); }}
                  className="hover:text-blue-700 underline underline-offset-2 cursor-pointer"
                >
                  Change email
                </button>
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  className="hover:text-blue-700 underline underline-offset-2 cursor-pointer"
                >
                  Reset password
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Return to public website
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
