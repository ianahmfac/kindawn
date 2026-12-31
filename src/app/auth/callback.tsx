import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import type { AuthErrorCode } from '@/services/auth';
import { AuthErrorNotice } from '@/features/auth/AuthErrorNotice';
import { useSession } from '@/features/auth/SessionProvider';

/** Completes the Supabase magic-link PKCE exchange when the app opens the email link. */
export default function AuthCallbackRoute() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, typography } = theme;
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const code = Array.isArray(params.code) ? params.code[0] : params.code;
  const session = useSession();
  const started = useRef(false);
  const [error, setError] = useState<AuthErrorCode | null>(code ? null : 'invalid_code');

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!code) return;
    void session.completeEmailLink(code).then((result) => {
      if (result) setError(result);
      else router.replace('/(onboarding)/profile');
    });
  }, [code, router, session]);

  return (
    <Screen testID="auth-callback-screen" title={t('auth.callbackTitle')} scroll>
      {error ? (
        <AuthErrorNotice error={error} />
      ) : (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: colors.muted,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t('common.loading')}
        </Text>
      )}
      {error ? (
        <>
          <Text
            style={{
              color: colors.ink,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('auth.callbackErrorBody')}
          </Text>
          <Button
            testID="auth-callback-back"
            label={t('auth.backToSignIn')}
            onPress={() => router.replace('/(auth)/sign-in')}
          />
        </>
      ) : null}
    </Screen>
  );
}
