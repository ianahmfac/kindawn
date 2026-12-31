import {
  createAuthService,
  mapAuthError,
  normalizeEmail,
  type AuthClientLike,
  type AuthSession,
  type SessionLike,
} from './auth';
import { ok, err } from '@/lib/result';

const session: SessionLike = {
  access_token: 'access-token-1',
  refresh_token: 'refresh-token-1',
  user: { id: 'user-1', email: 'siti@example.test' },
};

const mappedSession: AuthSession = {
  accessToken: 'access-token-1',
  refreshToken: 'refresh-token-1',
  user: { id: 'user-1', email: 'siti@example.test' },
};

function createFakeClient() {
  const auth = {
    signInWithIdToken: jest.fn(async () => ({
      data: { session, user: session.user },
      error: null,
    })),
    signInWithOtp: jest.fn(async () => ({ error: null })),
    verifyOtp: jest.fn(async () => ({
      data: { session, user: session.user },
      error: null,
    })),
    signOut: jest.fn(async () => ({ error: null })),
    exchangeCodeForSession: jest.fn(async () => ({
      data: { session, user: session.user },
      error: null,
    })),
    getSession: jest.fn(async () => ({ data: { session }, error: null })),
    onAuthStateChange: jest.fn((_callback: (event: string, next: SessionLike | null) => void) => ({
      data: { subscription: { unsubscribe: jest.fn() } },
    })),
  };
  return { client: { auth } as unknown as AuthClientLike, auth };
}

function createService(
  client: AuthClientLike | null,
  overrides: Partial<Parameters<typeof createAuthService>[0]> = {},
) {
  const appleProvider = jest.fn(async () =>
    ok({ idToken: 'apple-id-token', rawNonce: 'raw-nonce' }),
  );
  const googleProvider = jest.fn(async () => ok({ idToken: 'google-id-token' }));
  const wipeDeviceData = jest.fn(async () => undefined);
  return {
    appleProvider,
    googleProvider,
    wipeDeviceData,
    service: createAuthService({
      getClient: async () => client,
      appleProvider,
      googleProvider,
      wipeDeviceData,
      ...overrides,
    }),
  };
}

describe('auth service', () => {
  it('exchanges native Apple credentials for a Supabase session with the raw nonce', async () => {
    const { client, auth } = createFakeClient();
    const { service, appleProvider } = createService(client);

    const result = await service.signInWithApple();

    expect(result).toEqual(ok(mappedSession));
    expect(appleProvider).toHaveBeenCalledTimes(1);
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'apple',
      token: 'apple-id-token',
      nonce: 'raw-nonce',
    });
  });

  it('exchanges Google ID tokens without a nonce and maps provider errors', async () => {
    const { client, auth } = createFakeClient();
    const { service, googleProvider } = createService(client);

    expect(await service.signInWithGoogle()).toEqual(ok(mappedSession));
    expect(googleProvider).toHaveBeenCalledTimes(1);
    expect(auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'google',
      token: 'google-id-token',
    });

    const cancelled = createService(client, {
      appleProvider: async () => err('cancelled'),
    });
    expect(await cancelled.service.signInWithApple()).toEqual(err('cancelled'));
    expect(auth.signInWithIdToken).toHaveBeenCalledTimes(1);
  });

  it('returns missing config errors without calling auth providers', async () => {
    const { service } = createService(null);
    const result = await service.signInWithApple({
      idToken: 'token',
      rawNonce: 'nonce',
    });
    expect(result).toEqual(err('missing_supabase_config'));
    expect(await service.requestEmailOtp('siti@example.test')).toEqual(
      err('missing_supabase_config'),
    );
  });

  it('validates and normalizes email before requesting an OTP', async () => {
    const { client, auth } = createFakeClient();
    const { service } = createService(client);

    expect(normalizeEmail('  Siti@Example.TEST ')).toBe('siti@example.test');
    expect(await service.requestEmailOtp('not an email')).toEqual(err('invalid_email'));
    expect(auth.signInWithOtp).not.toHaveBeenCalled();

    expect(await service.requestEmailOtp('  Siti@Example.TEST ')).toEqual(ok({ sent: true }));
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'siti@example.test',
      options: { shouldCreateUser: true },
    });

    (auth.signInWithOtp as jest.Mock).mockResolvedValueOnce({
      error: { message: 'Email rate limit exceeded', status: 429 },
    });
    expect(await service.requestEmailOtp('siti@example.test')).toEqual(err('rate_limited'));
  });

  it('requests a magic link with redirect and completes the PKCE code exchange', async () => {
    const { client, auth } = createFakeClient();
    const { service } = createService(client);

    expect(await service.requestEmailLink('Siti@Example.TEST', 'kindawn://auth/callback')).toEqual(
      ok({ sent: true }),
    );
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'siti@example.test',
      options: { shouldCreateUser: true, emailRedirectTo: 'kindawn://auth/callback' },
    });
    expect(await service.requestEmailLink('bad', 'kindawn://auth/callback')).toEqual(
      err('invalid_email'),
    );

    expect(await service.completeEmailLink(' code-123 ')).toEqual(ok(mappedSession));
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('code-123');
    expect(await service.completeEmailLink('  ')).toEqual(err('invalid_code'));

    (auth.exchangeCodeForSession as jest.Mock).mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'invalid flow state', status: 400 },
    });
    expect(await service.completeEmailLink('expired-code')).toEqual(err('invalid_code'));
  });

  it('verifies six-digit OTP codes and maps expired codes to invalid_code', async () => {
    const { client, auth } = createFakeClient();
    const { service } = createService(client);

    expect(await service.verifyEmailOtp('siti@example.test', '12345')).toEqual(err('invalid_code'));
    expect(await service.verifyEmailOtp('siti@example.test', 'abcdef')).toEqual(
      err('invalid_code'),
    );
    expect(auth.verifyOtp).not.toHaveBeenCalled();

    expect(await service.verifyEmailOtp('Siti@Example.test', ' 123456 ')).toEqual(
      ok(mappedSession),
    );
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      email: 'siti@example.test',
      token: '123456',
      type: 'email',
    });

    (auth.verifyOtp as jest.Mock).mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: 'Token has expired or is invalid', status: 403 },
    });
    expect(await service.verifyEmailOtp('siti@example.test', '000000')).toEqual(
      err('invalid_code'),
    );
  });

  it('maps auth errors without leaking raw provider messages', () => {
    expect(mapAuthError({ message: 'Email rate limit exceeded' })).toBe('rate_limited');
    expect(mapAuthError({ message: 'Invalid email address' })).toBe('invalid_email');
    expect(mapAuthError({ message: 'Invalid login credentials' })).toBe('unknown');
    expect(mapAuthError({ message: 'OTP expired' })).toBe('invalid_code');
    expect(mapAuthError({ message: 'Provider is not enabled' })).toBe('provider_unavailable');
    expect(mapAuthError({ message: 'Failed to fetch' })).toBe('network');
    expect(mapAuthError({ status: 503 })).toBe('network');
    expect(mapAuthError({ status: 429 })).toBe('rate_limited');
    expect(mapAuthError(null, 'invalid_code')).toBe('invalid_code');
  });

  it('reads the current session and subscribes to auth state changes', async () => {
    const { client, auth } = createFakeClient();
    const { service } = createService(client);

    expect(await service.getSession()).toEqual(ok(mappedSession));

    const listener = jest.fn();
    const unsubscribe = service.subscribe(listener);
    await Promise.resolve();
    await Promise.resolve();
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1);

    const callback = auth.onAuthStateChange.mock.calls[0][0] as (
      event: string,
      next: SessionLike | null,
    ) => void;
    callback('SIGNED_IN', session);
    expect(listener).toHaveBeenLastCalledWith(mappedSession);
    callback('SIGNED_OUT', null);
    expect(listener).toHaveBeenLastCalledWith(null);
    unsubscribe();
    expect(
      auth.onAuthStateChange.mock.results[0].value.data.subscription.unsubscribe,
    ).toHaveBeenCalled();
  });

  it('always wipes device data after calling server sign-out, even on error', async () => {
    const { client, auth } = createFakeClient();
    const { service, wipeDeviceData } = createService(client);

    expect(await service.signOut()).toEqual(ok(undefined));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
    expect(wipeDeviceData).toHaveBeenCalledTimes(1);

    (auth.signOut as jest.Mock).mockResolvedValueOnce({
      error: { message: 'Network request failed', status: 503 },
    });
    const result = await service.signOut();
    expect(result).toEqual(err('network'));
    expect(wipeDeviceData).toHaveBeenCalledTimes(2);
  });
});
