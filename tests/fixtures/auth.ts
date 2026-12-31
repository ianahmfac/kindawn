import { ok, type Result } from '@/lib/result';
import type { AuthErrorCode, AuthService, AuthSession } from '@/services/auth';

export const TEST_SESSION: AuthSession = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  user: { id: '11111111-1111-7111-8111-111111111111', email: 'siti@example.test' },
};

export type FakeAuthService = AuthService & {
  getSession: jest.Mock<Promise<Result<AuthSession | null, AuthErrorCode>>, []>;
  signInWithApple: jest.Mock<Promise<Result<AuthSession, AuthErrorCode>>, []>;
  signInWithGoogle: jest.Mock<Promise<Result<AuthSession, AuthErrorCode>>, []>;
  requestEmailOtp: jest.Mock<Promise<Result<{ sent: true }, AuthErrorCode>>, [string]>;
  requestEmailLink: jest.Mock<Promise<Result<{ sent: true }, AuthErrorCode>>, [string, string]>;
  completeEmailLink: jest.Mock<Promise<Result<AuthSession, AuthErrorCode>>, [string]>;
  verifyEmailOtp: jest.Mock<Promise<Result<AuthSession, AuthErrorCode>>, [string, string]>;
  signOut: jest.Mock<Promise<Result<void, AuthErrorCode>>, []>;
  subscribe: jest.Mock<() => void, [(session: AuthSession | null) => void]>;
};

export function createFakeAuthService(
  overrides: Partial<{
    session: AuthSession | null;
    getSession: FakeAuthService['getSession'];
    signInWithApple: FakeAuthService['signInWithApple'];
    signInWithGoogle: FakeAuthService['signInWithGoogle'];
    requestEmailOtp: FakeAuthService['requestEmailOtp'];
    requestEmailLink: FakeAuthService['requestEmailLink'];
    completeEmailLink: FakeAuthService['completeEmailLink'];
    verifyEmailOtp: FakeAuthService['verifyEmailOtp'];
    signOut: FakeAuthService['signOut'];
  }> = {},
): FakeAuthService {
  const initialSession = 'session' in overrides ? overrides.session : null;
  return {
    getSession: overrides.getSession ?? jest.fn(async () => ok(initialSession ?? null)),
    signInWithApple: overrides.signInWithApple ?? jest.fn(async () => ok(TEST_SESSION)),
    signInWithGoogle: overrides.signInWithGoogle ?? jest.fn(async () => ok(TEST_SESSION)),
    requestEmailOtp:
      overrides.requestEmailOtp ??
      jest.fn(async (email: string) =>
        email.includes('@') ? ok({ sent: true as const }) : ok({ sent: true as const }),
      ),
    requestEmailLink:
      overrides.requestEmailLink ??
      jest.fn(async (email: string) =>
        email.includes('@') ? ok({ sent: true as const }) : ok({ sent: true as const }),
      ),
    completeEmailLink: overrides.completeEmailLink ?? jest.fn(async () => ok(TEST_SESSION)),
    verifyEmailOtp: overrides.verifyEmailOtp ?? jest.fn(async () => ok(TEST_SESSION)),
    signOut: overrides.signOut ?? jest.fn(async () => ok(undefined)),
    subscribe: jest.fn(() => () => undefined),
  } as unknown as FakeAuthService;
}
