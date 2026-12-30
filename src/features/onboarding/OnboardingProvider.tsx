import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { err, type Result } from '@/lib/result';

import {
  createDefaultOnboardingBackend,
  type OnboardingActionError,
  type OnboardingBackend,
} from './onboarding-service';

export type OnboardingStatus = 'loading' | 'complete' | 'incomplete';

export type OnboardingContextValue = {
  status: OnboardingStatus;
  backend: OnboardingBackend;
  markComplete: () => Promise<Result<void, OnboardingActionError>>;
  reload: () => Promise<void>;
};

export const OnboardingContext = createContext<OnboardingContextValue | null>(null);

const defaultBackend = createDefaultOnboardingBackend(async () => {
  const { getDatabase } = await import('@/db/client');
  return getDatabase();
});

export type OnboardingProviderProps = {
  children: ReactNode;
  backend?: OnboardingBackend;
};

export function OnboardingProvider({
  children,
  backend = defaultBackend,
}: OnboardingProviderProps) {
  const [status, setStatus] = useState<OnboardingStatus>('loading');

  const reload = useCallback(async () => {
    try {
      const complete = await backend.isComplete();
      setStatus(complete ? 'complete' : 'incomplete');
    } catch {
      setStatus('incomplete');
    }
  }, [backend]);

  useEffect(() => {
    let mounted = true;
    void backend
      .isComplete()
      .then((complete) => {
        if (mounted) setStatus(complete ? 'complete' : 'incomplete');
      })
      .catch(() => {
        if (mounted) setStatus('incomplete');
      });
    return () => {
      mounted = false;
    };
  }, [backend]);

  const markComplete = useCallback(async () => {
    const result = await backend.markComplete();
    if (!result.ok) return err(result.error);
    setStatus('complete');
    return result;
  }, [backend]);

  const value = useMemo<OnboardingContextValue>(
    () => ({ status, backend, markComplete, reload }),
    [status, backend, markComplete, reload],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used inside OnboardingProvider');
  return context;
}
