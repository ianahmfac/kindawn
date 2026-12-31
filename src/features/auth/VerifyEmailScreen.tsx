import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import type { AuthErrorCode } from '@/services/auth';

import { AuthErrorNotice } from './AuthErrorNotice';
import { useSession } from './SessionProvider';

export function VerifyEmailScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const emailParam = Array.isArray(params.email) ? params.email[0] : params.email;
  const email = (emailParam ?? '').trim().toLowerCase();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<AuthErrorCode | null>(null);
  const [resent, setResent] = useState(false);
  const error = localError ?? session.error;

  if (!email) {
    return (
      <Screen testID="verify-email-missing" title={t('auth.verifyTitle')} scroll>
        <AuthErrorNotice error="invalid_email" />
        <Button
          label={t('auth.changeEmail')}
          variant="secondary"
          onPress={() => router.replace('/(auth)/sign-in')}
        />
      </Screen>
    );
  }

  const handleResend = async () => {
    setLocalError(null);
    setResent(false);
    setBusy(true);
    const result = await session.requestEmailLink(email);
    setBusy(false);
    if (!result) setResent(true);
    else setLocalError(result);
  };

  return (
    <Screen
      testID="verify-email-screen"
      title={t('auth.verifyTitle')}
      subtitle={t('auth.verifySubtitle', { email })}
      scroll
    >
      <View style={{ gap: spacing[4] }}>
        <AuthErrorNotice error={error} />
        {resent ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: colors.success,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('auth.codeResent')}
          </Text>
        ) : null}
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.card,
            borderWidth: 1,
            padding: spacing[4],
          }}
        >
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('auth.linkHelp')}
          </Text>
        </View>
        <Button
          testID="verify-email-resend"
          label={t('auth.resend')}
          variant="secondary"
          loadingLabel={t('auth.sendingCode')}
          loading={busy}
          disabled={busy}
          onPress={() => void handleResend()}
        />
        <Button
          testID="verify-email-change"
          label={t('auth.changeEmail')}
          variant="ghost"
          disabled={busy}
          onPress={() => router.replace('/(auth)/sign-in')}
        />
      </View>
    </Screen>
  );
}
