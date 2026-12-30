import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import type { AuthErrorCode } from '@/services/auth';

import { AuthErrorNotice } from './AuthErrorNotice';
import { useSession } from './SessionProvider';

export function VerifyEmailScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { spacing } = theme;
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const emailParam = Array.isArray(params.email) ? params.email[0] : params.email;
  const email = (emailParam ?? '').trim().toLowerCase();
  const session = useSession();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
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

  const handleVerify = async () => {
    setLocalError(null);
    setBusy('verify');
    const result = await session.verifyEmailOtp(email, code);
    setBusy(null);
    if (!result) router.replace('/(onboarding)/profile');
    else setLocalError(result);
  };

  const handleResend = async () => {
    setLocalError(null);
    setResent(false);
    setBusy('resend');
    const result = await session.requestEmailOtp(email);
    setBusy(null);
    if (!result) setResent(true);
    else setLocalError(result);
  };

  return (
    <Screen
      testID="verify-email-screen"
      title={t('auth.verifyTitle')}
      subtitle={t('auth.verifySubtitle', { email })}
      scroll
      keyboardAvoiding
    >
      <View style={{ gap: spacing[4] }}>
        <AuthErrorNotice error={error} />
        {resent ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: theme.colors.success,
              fontFamily: theme.typography.body.fontFamily,
              fontSize: theme.typography.body.fontSize,
              lineHeight: theme.typography.body.lineHeight,
            }}
          >
            {t('auth.codeResent')}
          </Text>
        ) : null}
        <Field
          label={t('auth.codeLabel')}
          value={code}
          onChangeText={setCode}
          placeholder={t('auth.codePlaceholder')}
          keyboardType="number-pad"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={6}
          editable={busy === null}
          testID="verify-email-code-field"
          inputTestID="verify-email-code-input"
        />
        <Button
          testID="verify-email-submit"
          label={t('auth.verify')}
          loadingLabel={t('auth.verifying')}
          loading={busy === 'verify'}
          disabled={busy !== null}
          onPress={() => void handleVerify()}
        />
        <Button
          testID="verify-email-resend"
          label={t('auth.resend')}
          variant="secondary"
          loadingLabel={t('auth.sendingCode')}
          loading={busy === 'resend'}
          disabled={busy !== null}
          onPress={() => void handleResend()}
        />
        <Button
          testID="verify-email-change"
          label={t('auth.changeEmail')}
          variant="ghost"
          disabled={busy !== null}
          onPress={() => router.replace('/(auth)/sign-in')}
        />
      </View>
    </Screen>
  );
}
