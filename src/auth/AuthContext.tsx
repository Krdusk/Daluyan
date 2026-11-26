import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppUser } from '../types';
import { DEMO_MODE } from '../services/runtime';
import { authApi, clearSession, readSession, saveSession, type AuthSession } from '../services/http';

interface AuthState {
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  error: string | null;
}

const DEMO_KEY = 'daluyan-demo-user';
const AuthContext = createContext<AuthState | null>(null);

function demoUser(email: string, name = 'Demo Customer'): AppUser {
  return { id: 'demo', email, name, role: 'customer' };
}

function appUser(user: AuthSession['user']): AppUser {
  return { ...user };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO_MODE) {
      const saved = sessionStorage.getItem(DEMO_KEY);
      const fallback = demoUser('demo@daluyan.test', 'Demo Customer');
      try {
        setUser(saved ? (JSON.parse(saved) as AppUser) : fallback);
      } catch {
        sessionStorage.removeItem(DEMO_KEY);
        setUser(fallback);
      }
      setLoading(false);
      return;
    }
    const session = readSession();
    if (!session) {
      setLoading(false);
      return;
    }
    void authApi.me().then((current) => {
      setUser(appUser(current));
      saveSession({ ...session, user: current });
    }).catch((e: unknown) => {
      const status = e && typeof e === 'object' && 'status' in e ? e.status : undefined;
      if (status === 401) clearSession();
      else setError(e instanceof Error ? e.message : 'Could not verify your session.');
      setUser(null);
    }).finally(() => setLoading(false));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    if (DEMO_MODE) {
      const u = demoUser(email);
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(u));
      setUser(u);
      return;
    }
    const session = await authApi.login(email, password);
    saveSession(session);
    setUser(appUser(session.user));
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setError(null);
    if (DEMO_MODE) {
      const u = demoUser(email, name);
      sessionStorage.setItem(DEMO_KEY, JSON.stringify(u));
      setUser(u);
      return { needsConfirmation: false };
    }
    const session = await authApi.register(name, email, password);
    saveSession(session);
    setUser(appUser(session.user));
    return { needsConfirmation: false };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (DEMO_MODE) throw new Error('Password-reset email is not available in demo mode.');
    await authApi.requestPasswordReset(email);
  }, []);

  const signOut = useCallback(async () => {
    sessionStorage.removeItem(DEMO_KEY);
    clearSession();
    setUser(null);
    setError(null);
  }, []);

  const value = useMemo(() => ({ user, loading, signIn, signUp, resetPassword, signOut, error }), [user, loading, signIn, signUp, resetPassword, signOut, error]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider.');
  return ctx;
}
