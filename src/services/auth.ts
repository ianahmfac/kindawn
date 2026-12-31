import { z } from 'zod';

import { err, ok, type Result } from '@/lib/result';

export type AuthErrorCode =
  | 'missing_supabase_config'
  | 'cancelled'
  | 'invalid_email'
  | 'invalid_code'
  | 'rate_limited'
  | 'network'
  | 'provider_unavailable'
  | 'missing_identity_token'
  | 'unknown';

export type AuthUser = {
  id: string;
  email: string | null;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string | null;
  user: AuthUser;
};

export type AuthErrorLike = {
  message?: string | null;
  code?: string | null;
  status?: number | null;
};

export type SessionLike = {
  access_token: string;
  refresh_token?: string | null;
  user?: {
    id?: string;
    email?: string | null;
  } | null;
};

export type AuthClientLike = {
  auth: {
    signInWithIdToken(params: {
      provider: 'apple' | 'google';
      token: string;
      nonce?: string;
    }): Promise<{
      data: { session: SessionLike | null; user?: unknown };
      error: AuthErrorLike | null;
    }>;
    signInWithOtp(params: {
      email: string;
      options?: { shouldCreateUser?: boolean; emailRedirectTo?: string };
    }): Promise<{ error: AuthErrorLike | null }>;
    exchangeCodeForSession(code: string): Promise<{
      data: { session: SessionLike | null; user?: unknown };
      error: AuthErrorLike | null;
    }>;
    verifyOtp(params: { email: string; token: string; type: 'email' }): Promise<{
      data: { session: SessionLike | null; user?: unknown };
      error: AuthErrorLike | null;
    }>;
    signOut(): Promise<{ error: AuthErrorLike | null }>;
    getSession(): Promise<{ data: { session: SessionLike | null }; error: AuthErrorLike | null }>;
    onAuthStateChange(callback: (event: string, session: SessionLike | null) => void): {
      data: { subscription: { unsubscribe(): void } };
    };
  };
};

export type AuthServiceDeps = {
  getClient: () => Promise<AuthClientLike | null> | AuthClientLike | null;
  appleProvider: () => Promise<Result<{ idToken: string; rawNonce: string }, AuthErrorCode>>;
  googleProvider: () => Promise<Result<{ idToken: string }, AuthErrorCode>>;
  wipeDeviceData?: () => Promise<void>;
};

const emailSchema = z.email();
const otpPattern = /^\d{6}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return emailSchema.safeParse(normalizeEmail(email)).success;
}

export function mapAuthError(
  error: AuthErrorLike | null | undefined,
  fallback: AuthErrorCode = 'unknown',
): AuthErrorCode {
  if (!error) return fallback;
  const message = (error.message ?? '').toLowerCase();
  const status = error.status ?? undefined;

  if (message.includes('cancel')) return 'cancelled';
  if (message.includes('rate limit') || message.includes('too many') || status === 429) {
    return 'rate_limited';
  }
  if (message.includes('provider is not enabled') || message.includes('provider_disabled')) {
    return 'provider_unavailable';
  }
  if (message.includes('invalid email') || message.includes('unable to validate email')) {
    return 'invalid_email';
  }
  if (
    message.includes('expired') ||
    (message.includes('invalid') &&
      (message.includes('token') || message.includes('otp') || message.includes('code')))
  ) {
    return 'invalid_code';
  }
  if (
    (typeof status === 'number' && status >= 500) ||
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('timeout')
  ) {
    return 'network';
  }
  return fallback;
}

function mapSession(session: SessionLike | null): AuthSession | null {
  if (!session?.user?.id) return null;
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token ?? null,
    user: {
      id: session.user.id,
      email: session.user.email ?? null,
    },
  };
}

export function createAuthService(deps: AuthServiceDeps) {
  async function clientOrError(): Promise<Result<AuthClientLike, AuthErrorCode>> {
    try {
      const client = await deps.getClient();
      if (!client) return err('missing_supabase_config');
      return ok(client);
    } catch {
      return err('missing_supabase_config');
    }
  }

  async function exchangeApple(credentials?: {
    idToken: string;
    rawNonce: string;
  }): Promise<Result<AuthSession, AuthErrorCode>> {
    const providerResult = credentials ? ok(credentials) : await deps.appleProvider();
    if (!providerResult.ok) return providerResult;
    const clientResult = await clientOrError();
    if (!clientResult.ok) return clientResult;

    const { data, error } = await clientResult.value.auth.signInWithIdToken({
      provider: 'apple',
      token: providerResult.value.idToken,
      nonce: providerResult.value.rawNonce,
    });
    if (error) return err(mapAuthError(error));
    const session = mapSession(data.session);
    return session ? ok(session) : err('unknown');
  }

  async function exchangeGoogle(credentials?: {
    idToken: string;
  }): Promise<Result<AuthSession, AuthErrorCode>> {
    const providerResult = credentials ? ok(credentials) : await deps.googleProvider();
    if (!providerResult.ok) return providerResult;
    const clientResult = await clientOrError();
    if (!clientResult.ok) return clientResult;

    const { data, error } = await clientResult.value.auth.signInWithIdToken({
      provider: 'google',
      token: providerResult.value.idToken,
    });
    if (error) return err(mapAuthError(error));
    const session = mapSession(data.session);
    return session ? ok(session) : err('unknown');
  }

  return {
    signInWithApple(credentials?: {
      idToken: string;
      rawNonce: string;
    }): Promise<Result<AuthSession, AuthErrorCode>> {
      return exchangeApple(credentials);
    },

    signInWithGoogle(credentials?: {
      idToken: string;
    }): Promise<Result<AuthSession, AuthErrorCode>> {
      return exchangeGoogle(credentials);
    },

    async requestEmailOtp(email: string): Promise<Result<{ sent: true }, AuthErrorCode>> {
      const normalized = normalizeEmail(email);
      if (!isValidEmail(normalized)) return err('invalid_email');
      const clientResult = await clientOrError();
      if (!clientResult.ok) return clientResult;

      try {
        const { error } = await clientResult.value.auth.signInWithOtp({
          email: normalized,
          options: { shouldCreateUser: true },
        });
        if (error) return err(mapAuthError(error));
        return ok({ sent: true });
      } catch {
        return err('network');
      }
    },

    async verifyEmailOtp(
      email: string,
      token: string,
    ): Promise<Result<AuthSession, AuthErrorCode>> {
      const normalized = normalizeEmail(email);
      if (!isValidEmail(normalized)) return err('invalid_email');
      const trimmed = token.trim();
      if (!otpPattern.test(trimmed)) return err('invalid_code');
      const clientResult = await clientOrError();
      if (!clientResult.ok) return clientResult;

      try {
        const { data, error } = await clientResult.value.auth.verifyOtp({
          email: normalized,
          token: trimmed,
          type: 'email',
        });
        if (error) return err(mapAuthError(error, 'invalid_code'));
        const session = mapSession(data.session);
        return session ? ok(session) : err('invalid_code');
      } catch {
        return err('network');
      }
    },

    async requestEmailLink(
      email: string,
      redirectTo: string,
    ): Promise<Result<{ sent: true }, AuthErrorCode>> {
      const normalized = normalizeEmail(email);
      if (!isValidEmail(normalized)) return err('invalid_email');
      if (!redirectTo) return err('unknown');
      const clientResult = await clientOrError();
      if (!clientResult.ok) return clientResult;
      try {
        const { error } = await clientResult.value.auth.signInWithOtp({
          email: normalized,
          options: { shouldCreateUser: true, emailRedirectTo: redirectTo },
        });
        if (error) return err(mapAuthError(error));
        return ok({ sent: true });
      } catch {
        return err('network');
      }
    },

    async completeEmailLink(code: string): Promise<Result<AuthSession, AuthErrorCode>> {
      const trimmed = code.trim();
      if (!trimmed) return err('invalid_code');
      const clientResult = await clientOrError();
      if (!clientResult.ok) return clientResult;
      try {
        const { data, error } = await clientResult.value.auth.exchangeCodeForSession(trimmed);
        if (error) return err(mapAuthError(error, 'invalid_code'));
        const session = mapSession(data.session);
        return session ? ok(session) : err('invalid_code');
      } catch {
        return err('network');
      }
    },

    async getSession(): Promise<Result<AuthSession | null, AuthErrorCode>> {
      const clientResult = await clientOrError();
      if (!clientResult.ok) return clientResult;
      try {
        const { data, error } = await clientResult.value.auth.getSession();
        if (error) return err(mapAuthError(error));
        return ok(mapSession(data.session));
      } catch {
        return err('network');
      }
    },

    async signOut(): Promise<Result<void, AuthErrorCode>> {
      const clientResult = await clientOrError();
      let result: Result<void, AuthErrorCode> = ok(undefined);
      if (clientResult.ok) {
        try {
          const { error } = await clientResult.value.auth.signOut();
          if (error) result = err(mapAuthError(error));
        } catch {
          result = err('network');
        }
      } else {
        result = clientResult;
      }
      try {
        await deps.wipeDeviceData?.();
      } catch {
        // Local wipe failure must still surface as an error to the caller.
        if (result.ok) result = err('unknown');
      }
      return result;
    },

    subscribe(listener: (session: AuthSession | null) => void): () => void {
      let active = true;
      let subscription: { unsubscribe(): void } | null = null;
      void Promise.resolve(deps.getClient())
        .then((client) => {
          if (!client || !active) return;
          const response = client.auth.onAuthStateChange((_event, session) => {
            listener(mapSession(session));
          });
          subscription = response.data.subscription;
          if (!active) subscription.unsubscribe();
        })
        .catch(() => undefined);

      return () => {
        active = false;
        subscription?.unsubscribe();
      };
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

/**
 * Default app auth service. Supabase and native providers are loaded lazily so unit
 * tests importing auth.ts never touch native modules or the network.
 */
export const authService = createAuthService({
  getClient: async () => {
    const { getSupabaseClient } = await import('./supabase');
    return getSupabaseClient() as unknown as AuthClientLike | null;
  },
  appleProvider: async () => {
    const { signInWithApplePlatform } = await import('./auth-platform');
    return signInWithApplePlatform();
  },
  googleProvider: async () => {
    const { signInWithGooglePlatform } = await import('./auth-platform');
    return signInWithGooglePlatform();
  },
});
