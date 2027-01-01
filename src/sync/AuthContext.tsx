import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { onSyncState } from './events';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { syncEngine } from './syncEngine';
import type { SyncSnapshot } from './types';

export type AuthStatus =
  | 'unconfigured'
  | 'loading'
  | 'signed-out'
  | 'signed-in'
  | 'password-recovery';

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  session: Session | null;
  syncSnapshot: SyncSnapshot;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
}

const DEFAULT_SYNC_SNAPSHOT: SyncSnapshot = {
  status: 'idle',
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  pendingCount: 0,
  conflictCount: 0,
  lastSyncedAt: null,
  error: null,
  userId: null,
  migrationNeededCount: 0,
  lastMigrationReport: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(
    isSupabaseConfigured ? 'loading' : 'unconfigured',
  );
  const [session, setSession] = useState<Session | null>(null);
  const [syncSnapshot, setSyncSnapshot] = useState<SyncSnapshot>(DEFAULT_SYNC_SNAPSHOT);

  useEffect(() => onSyncState(setSyncSnapshot), []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setStatus('unconfigured');
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error || !data.session) {
        setSession(null);
        setStatus('signed-out');
        return;
      }
      setSession(data.session);
      setStatus('signed-in');
      void syncEngine.start(data.session.user.id);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setSession(nextSession);
        setStatus('password-recovery');
        return;
      }
      if (nextSession) {
        setSession(nextSession);
        setStatus('signed-in');
        void syncEngine.start(nextSession.user.id);
      } else {
        setSession(null);
        setStatus('signed-out');
        void syncEngine.stop();
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Cloud backend is not configured.' };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      return { error: 'Cloud backend is not configured.', needsEmailConfirmation: false };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      return { error: error.message, needsEmailConfirmation: false };
    }
    return {
      error: null,
      needsEmailConfirmation: Boolean(data.user && !data.session),
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await syncEngine.stop();
    await supabase.auth.signOut();
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Cloud backend is not configured.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/`,
    });
    return { error: error ? error.message : null };
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!supabase) return { error: 'Cloud backend is not configured.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (!error) {
      setStatus('signed-in');
    }
    return { error: error ? error.message : null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      session,
      syncSnapshot,
      signIn,
      signUp,
      signOut,
      sendPasswordReset,
      updatePassword,
    }),
    [status, session, syncSnapshot, signIn, signUp, signOut, sendPasswordReset, updatePassword],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
