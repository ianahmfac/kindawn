import type { OnboardingStatus } from '@/features/onboarding/OnboardingProvider';

import type { SessionStatus } from './SessionProvider';

export type RouteRedirect =
  | '/(auth)/sign-in'
  | '/(auth)/verify-email'
  | '/(onboarding)/profile'
  | '/(onboarding)/create-space'
  | '/(onboarding)/child'
  | '/(onboarding)/ready'
  | '/(tabs)'
  | null;

export type RouteGatingInput = {
  authStatus: SessionStatus;
  onboardingStatus: OnboardingStatus;
  segments: string[];
};

function groupOf(segments: string[]): string | null {
  return segments[0] ?? null;
}

/**
 * Single source of truth for route protection:
 * - signed out or server unavailable -> auth group only
 * - signed in and onboarding incomplete -> onboarding group only
 * - signed in and onboarding complete -> app tabs only
 */
export function resolveRouteRedirect({
  authStatus,
  onboardingStatus,
  segments,
}: RouteGatingInput): RouteRedirect {
  const group = groupOf(segments);

  if (authStatus === 'loading') return null;
  if (authStatus === 'unavailable' || authStatus === 'signedOut') {
    return group === '(auth)' || group === 'auth' ? null : '/(auth)/sign-in';
  }

  if (onboardingStatus === 'loading') return null;

  if (onboardingStatus === 'incomplete') {
    return group === '(onboarding)' ? null : '/(onboarding)/profile';
  }

  if (group === '(auth)' || group === '(onboarding)') {
    return '/(tabs)';
  }
  return null;
}

export function isAuthGroup(segments: string[]): boolean {
  return groupOf(segments) === '(auth)';
}

export function isOnboardingGroup(segments: string[]): boolean {
  return groupOf(segments) === '(onboarding)';
}
