import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Download,
  KeyRound,
  Loader2,
  LogIn,
  UserPlus,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { downloadBackupFile, exportDatabaseBackup } from '@/db/backup';
import { useAuth } from '@/sync/AuthContext';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthGatePageProps {
  onContinueLocal?: () => void;
}

export function AuthGatePage({ onContinueLocal }: AuthGatePageProps) {
  const { status, signIn, signUp, sendPasswordReset, updatePassword } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleExportLocal = async () => {
    setBusy(true);
    setError(null);
    try {
      const backup = await exportDatabaseBackup();
      downloadBackupFile(backup);
      setMessage('Local backup downloaded as a JSON file.');
    } catch {
      setError('Unable to export local backup right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (status === 'password-recovery') {
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      const res = await updatePassword(password);
      setBusy(false);
      if (res.error) setError(res.error);
      return;
    }

    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setBusy(true);
      const res = await sendPasswordReset(email);
      setBusy(false);
      if (res.error) setError(res.error);
      else setMessage('Password reset email sent. Check your inbox to choose a new password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    if (mode === 'login') {
      const res = await signIn(email, password);
      setBusy(false);
      if (res.error) setError(res.error);
    } else {
      const res = await signUp(email, password);
      setBusy(false);
      if (res.error) {
        setError(res.error);
      } else if (res.needsEmailConfirmation) {
        setMessage(
          'Account created! Check your email to confirm your address, then sign in on your laptop and phone.',
        );
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      }
    }
  };

  if (status === 'unconfigured') {
    return (
      <main className="flex min-h-dvh items-center justify-center p-4 sm:p-6">
        <div className="card-surface flex w-full max-w-lg flex-col gap-5 rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10 shrink-0" />
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-text-primary">
                Connect LifeOS Cloud Sync
              </h1>
              <p className="text-xs text-text-secondary">
                Supabase credentials are not configured yet
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl bg-warning-bg p-4 text-sm text-warning-text">
            <CloudOff className="mt-0.5 h-4.5 w-4.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <p className="text-pretty leading-relaxed">
              Your existing local records are safe on this device. Cross-device sync activates as
              soon as your Supabase project URL and publishable key are configured.
            </p>
          </div>

          <ol className="flex flex-col gap-2.5 text-sm text-text-secondary">
            <li className="rounded-xl bg-subtle px-3.5 py-2.5">
              <strong className="text-text-primary">1. Create a free Supabase project</strong> at{' '}
              <span className="font-medium text-text-primary">supabase.com</span>.
            </li>
            <li className="rounded-xl bg-subtle px-3.5 py-2.5">
              <strong className="text-text-primary">2. Run the SQL migration:</strong> paste{' '}
              <code className="rounded bg-surface px-1.5 py-0.5 text-xs text-text-primary">
                supabase/migrations/0001_lifeos_cloud_sync.sql
              </code>{' '}
              into Supabase SQL Editor.
            </li>
            <li className="rounded-xl bg-subtle px-3.5 py-2.5">
              <strong className="text-text-primary">3. Add environment variables</strong> in{' '}
              <code className="rounded bg-surface px-1.5 py-0.5 text-xs text-text-primary">
                .env.local
              </code>{' '}
              (and your hosting dashboard):{' '}
              <code className="text-xs text-text-primary">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-xs text-text-primary">VITE_SUPABASE_PUBLISHABLE_KEY</code>.
            </li>
          </ol>

          {error ? (
            <p role="alert" className="text-sm font-medium text-danger-text">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="text-sm font-medium text-success-text">{message}</p>
          ) : null}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportLocal()}
              className="pressable inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-subtle px-4 text-sm font-semibold text-text-primary hover:bg-accent-soft"
            >
              <Download className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Export local backup
            </button>

            {onContinueLocal ? (
              <button
                type="button"
                onClick={onContinueLocal}
                className="pressable inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
              >
                Open local preview
              </button>
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  const heading =
    status === 'password-recovery'
      ? 'Set a new password'
      : mode === 'register'
        ? 'Create your LifeOS account'
        : mode === 'forgot'
          ? 'Reset your password'
          : 'Sign in to LifeOS';

  const subtitle =
    status === 'password-recovery'
      ? 'Choose a strong password to secure your account across devices.'
      : mode === 'register'
        ? 'One private account keeps your goals, habits, content, income, and notes in sync.'
        : mode === 'forgot'
          ? 'Enter your email and we will send a secure reset link.'
          : 'Access the same LifeOS workspace across your laptop and phone.';

  return (
    <main className="flex min-h-dvh items-center justify-center p-4 sm:p-6">
      <div className="card-surface flex w-full max-w-md flex-col gap-6 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9 shrink-0" />
            <span className="text-lg font-semibold tracking-tight text-text-primary">LifeOS</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">
            {heading}
          </h1>
          <p className="text-pretty text-sm leading-relaxed text-text-secondary">{subtitle}</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          {status !== 'password-recovery' ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
              Email address
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </label>
          ) : null}

          {mode !== 'forgot' || status === 'password-recovery' ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
              {status === 'password-recovery' ? 'New password' : 'Password'}
              <input
                type="password"
                autoComplete={
                  mode === 'register' || status === 'password-recovery'
                    ? 'new-password'
                    : 'current-password'
                }
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </label>
          ) : null}

          {mode === 'register' || status === 'password-recovery' ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium text-text-primary">
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-11 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text-primary placeholder:text-text-muted sm:text-sm"
              />
            </label>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-danger-bg px-3.5 py-2.5 text-sm text-danger-text"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {message ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl bg-success-bg px-3.5 py-2.5 text-sm text-success-text"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{message}</span>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="pressable inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : status === 'password-recovery' || mode === 'forgot' ? (
              <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : mode === 'register' ? (
              <UserPlus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {status === 'password-recovery'
              ? 'Update password'
              : mode === 'register'
                ? 'Create account'
                : mode === 'forgot'
                  ? 'Send reset link'
                  : 'Sign in'}
          </button>
        </form>

        {status !== 'password-recovery' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4 text-xs">
            {mode === 'login' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                    setMessage(null);
                  }}
                  className="cursor-pointer font-medium text-text-secondary hover:text-text-primary hover:underline"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setMessage(null);
                  }}
                  className="cursor-pointer font-semibold text-accent-text hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setMessage(null);
                }}
                className="cursor-pointer font-semibold text-accent-text hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        ) : null}
      </div>
    </main>
  );
}
