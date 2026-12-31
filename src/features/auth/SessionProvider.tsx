import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as Linking from 'expo-linking';

import {
  authService,
  type AuthErrorCode,
  type AuthService,
  type AuthSession,
} from '@/services/auth';

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable';

export type SessionContextValue = {
  status: SessionStatus;
  session: AuthSession | null;
  error: AuthErrorCode | null;
  signInWithApple: () => Promise<boolean>;
  signInWithGoogle: () => Promise<boolean>;
  requestEmailOtp: (email: string) => Promise<AuthErrorCode | null>;
  requestEmailLink: (email: string) => Promise<AuthErrorCode | null>;
  completeEmailLink: (code: string) => Promise<AuthErrorCode | null>;
  verifyEmailOtp: (email: string, token: string) => Promise<AuthErrorCode | null>;
  signOut: () => Promise<AuthErrorCode | null>;
  clearError: () => void;
};

export const SessionContext = createContext<SessionContextValue | null>(null);

export type SessionProviderProps = {
  children: ReactNode;
  service?: AuthService;
  /** Clears local database, cached photos, and reminders after sign-out. */
  onDeviceWipe?: () => Promise<void> | void;
};

export function SessionProvider({
  children,
  service = authService,
  onDeviceWipe,
}: SessionProviderProps) {
  const [status, setStatus] = useState<SessionStatus>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    let mounted = true;
    void service.getSession().then((result) => {
      if (!mounted) return;
      if (!result.ok) {
        setError(result.error);
        setStatus(result.error === 'missing_supabase_config' ? 'unavailable' : 'signedOut');
        return;
      }
      setSession(result.value);
      setStatus(result.value ? 'signedIn' : 'signedOut');
    });

    const unsubscribe = service.subscribe((nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setStatus(nextSession ? 'signedIn' : 'signedOut');
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [service]);

  const signInWithApple = useCallback(async () => {
    setError(null);
    const result = await service.signInWithApple();
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setSession(result.value);
    setStatus('signedIn');
    return true;
  }, [service]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    const result = await service.signInWithGoogle();
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setSession(result.value);
    setStatus('signedIn');
    return true;
  }, [service]);

  const requestEmailOtp = useCallback(
    async (email: string) => {
      setError(null);
      const result = await service.requestEmailOtp(email);
      if (!result.ok) {
        setError(result.error);
        return result.error;
      }
      return null;
    },
    [service],
  );

  const requestEmailLink = useCallback(
    async (email: string) => {
      setError(null);
      const redirectTo = Linking.createURL('auth/callback');
      const result = await service.requestEmailLink(email, redirectTo);
      if (!result.ok) {
        setError(result.error);
        return result.error;
      }
      return null;
    },
    [service],
  );

  const completeEmailLink = useCallback(
    async (code: string) => {
      setError(null);
      const result = await service.completeEmailLink(code);
      if (!result.ok) {
        setError(result.error);
        return result.error;
      }
      setSession(result.value);
      setStatus('signedIn');
      return null;
    },
    [service],
  );

  const verifyEmailOtp = useCallback(
    async (email: string, token: string) => {
      setError(null);
      const result = await service.verifyEmailOtp(email, token);
      if (!result.ok) {
        setError(result.error);
        return result.error;
      }
      setSession(result.value);
      setStatus('signedIn');
      return null;
    },
    [service],
  );

  const signOut = useCallback(async () => {
    setError(null);
    const result = await service.signOut();
    let errorCode: AuthErrorCode | null = result.ok ? null : result.error;
    if (onDeviceWipe) {
      try {
        await onDeviceWipe();
      } catch {
        if (!errorCode) errorCode = 'unknown';
      }
    }
    setSession(null);
    setStatus('signedOut');
    if (errorCode) {
      setError(errorCode);
      return errorCode;
    }
    return null;
  }, [service, onDeviceWipe]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      error,
      signInWithApple,
      signInWithGoogle,
      requestEmailOtp,
      requestEmailLink,
      completeEmailLink,
      verifyEmailOtp,
      signOut,
      clearError,
    }),
    [
      status,
      session,
      error,
      signInWithApple,
      signInWithGoogle,
      requestEmailOtp,
      requestEmailLink,
      completeEmailLink,
      verifyEmailOtp,
      signOut,
      clearError,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside SessionProvider');
  return context;
}
