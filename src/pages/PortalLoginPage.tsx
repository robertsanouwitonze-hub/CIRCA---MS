import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { PublicLayout } from '../components/PublicLayout';
import { Alert, Button, Field, Input } from '../components/ui';
import { useRouter } from '../context/RouterContext';
import { auth, googleProvider, parseFriendlyError } from '../lib/firebase';

export type PortalVariant = 'school' | 'staff' | 'parent';

const PORTAL_COPY: Record<
  PortalVariant,
  { kicker: string; title: string; subtitle: string; note: string }
> = {
  school: {
    kicker: 'School Owner Workspace',
    title: 'School Login',
    subtitle:
      'Sign in with your approved school owner account to manage departments, classrooms, staff invitations, and student records.',
    note: 'If your school application was just approved, sign in using your official school email to activate your workspace.',
  },
  staff: {
    kicker: 'Authorized Faculty & Officers',
    title: 'Teacher & Staff Login',
    subtitle:
      'Access your assigned classrooms, attendance logs, authorized student lookup, permissions, or designated welfare module.',
    note: 'Staff access requires an active school-bound invitation from your School Owner. Knowing a student ID never grants access.',
  },
  parent: {
    kicker: 'Family Access',
    title: 'Parent Portal Login',
    subtitle:
      'View attendance, permitted academic updates, announcements, and permission requests exclusively for your verified children.',
    note: 'Parents cannot create access to unrelated families. Your school links verified parent-child relationships.',
  },
};

export function PortalLoginPage({ variant }: { variant: PortalVariant }) {
  const { navigate } = useRouter();
  const copy = PORTAL_COPY[variant];

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setNotice(
          'If an account exists for this email address, a password reset link has been sent by Firebase Authentication.'
        );
        return;
      }

      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await sendEmailVerification(cred.user);
        setNotice(
          'Account created. Please check your inbox to verify your email address before opening restricted school records.'
        );
        navigate('/dashboard');
        return;
      }

      await signInWithEmailAndPassword(auth, email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      navigate('/dashboard');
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
            <p className="text-xs font-medium text-blue-800">{copy.kicker}</p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              {copy.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{copy.subtitle}</p>
          </div>

          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(''); setNotice(''); }}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'signin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(''); setNotice(''); }}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Activate Invited Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <Field label="Full Name">
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  placeholder="Enter your full name"
                />
              </Field>
            )}

            <Field label="Email Address">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="name@school.rw"
              />
            </Field>

            {mode !== 'reset' && (
              <Field label="Password">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Enter password"
                />
              </Field>
            )}

            <Button type="submit" disabled={busy} className="w-full" size="lg">
              {busy
                ? 'Processing...'
                : mode === 'reset'
                ? 'Send Password Reset Link'
                : mode === 'signup'
                ? 'Create Account'
                : 'Sign In'}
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
            onClick={handleGoogleSignIn}
            className="w-full"
            size="lg"
          >
            Continue with Google
          </Button>

          <div className="flex items-center justify-between text-xs text-slate-600 pt-2">
            <button
              type="button"
              onClick={() => setMode(mode === 'reset' ? 'signin' : 'reset')}
              className="hover:text-blue-700 underline underline-offset-2 cursor-pointer"
            >
              {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/register-school')}
              className="hover:text-blue-700 underline underline-offset-2 cursor-pointer"
            >
              Register a school
            </button>
          </div>

          <p className="text-xs text-slate-500 border-t border-slate-100 pt-4 leading-relaxed">
            {copy.note}
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
