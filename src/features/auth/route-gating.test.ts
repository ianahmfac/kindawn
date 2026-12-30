import { resolveRouteRedirect } from './route-gating';

describe('route gating', () => {
  it('keeps signed-out and unavailable users in the auth group', () => {
    expect(
      resolveRouteRedirect({
        authStatus: 'signedOut',
        onboardingStatus: 'incomplete',
        segments: ['(tabs)'],
      }),
    ).toBe('/(auth)/sign-in');
    expect(
      resolveRouteRedirect({
        authStatus: 'unavailable',
        onboardingStatus: 'incomplete',
        segments: ['(auth)', 'sign-in'],
      }),
    ).toBeNull();
    expect(
      resolveRouteRedirect({
        authStatus: 'loading',
        onboardingStatus: 'loading',
        segments: ['(tabs)'],
      }),
    ).toBeNull();
  });

  it('sends signed-in users without onboarding to the profile step', () => {
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'incomplete',
        segments: ['(tabs)'],
      }),
    ).toBe('/(onboarding)/profile');
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'incomplete',
        segments: ['(onboarding)', 'child'],
      }),
    ).toBeNull();
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'loading',
        segments: ['(tabs)'],
      }),
    ).toBeNull();
  });

  it('sends completed users to the tabs and blocks auth or onboarding routes', () => {
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'complete',
        segments: ['(auth)', 'sign-in'],
      }),
    ).toBe('/(tabs)');
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'complete',
        segments: ['(onboarding)', 'ready'],
      }),
    ).toBe('/(tabs)');
    expect(
      resolveRouteRedirect({
        authStatus: 'signedIn',
        onboardingStatus: 'complete',
        segments: ['(tabs)', 'more'],
      }),
    ).toBeNull();
  });
});
