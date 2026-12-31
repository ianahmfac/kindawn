import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import type { AuthErrorCode } from '@/services/auth';

import { AuthErrorNotice } from './AuthErrorNotice';
import { useSession } from './SessionProvider';

export function SignInScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  const router = useRouter();
  const session = useSession();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'apple' | 'google' | 'email' | null>(null);
  const [localError, setLocalError] = useState<AuthErrorCode | null>(null);
  const error = localError ?? session.error;

  if (session.status === 'loading') {
    return (
      <Screen testID="sign-in-loading">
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
      </Screen>
    );
  }

  if (session.status === 'unavailable') {
    return (
      <Screen testID="sign-in-unavailable" title={t('auth.unavailableTitle')} scroll>
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.card,
            borderWidth: 1,
            gap: spacing[2],
            padding: spacing[5],
          }}
        >
          <Text
            style={{
              color: colors.ink,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('auth.unavailableBody')}
          </Text>
        </View>
        <AuthErrorNotice error={session.error ?? 'missing_supabase_config'} />
      </Screen>
    );
  }

  const handleApple = async () => {
    setLocalError(null);
    setBusy('apple');
    const ok = await session.signInWithApple();
    setBusy(null);
    if (ok) router.replace('/(onboarding)/profile');
  };

  const handleGoogle = async () => {
    setLocalError(null);
    setBusy('google');
    const ok = await session.signInWithGoogle();
    setBusy(null);
    if (ok) router.replace('/(onboarding)/profile');
  };

  const handleSendCode = async () => {
    setLocalError(null);
    setBusy('email');
    const normalizedEmail = email.trim().toLowerCase();
    const result = await session.requestEmailLink(normalizedEmail);
    setBusy(null);
    if (!result) {
      router.push({
        pathname: '/(auth)/verify-email',
        params: { email: normalizedEmail },
      });
    }
  };

  return (
    <Screen
      testID="sign-in-screen"
      title={t('app.name')}
      subtitle={t('app.tagline')}
      scroll
      keyboardAvoiding
    >
      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.card,
          borderWidth: 1,
          gap: spacing[4],
          padding: spacing[5],
        }}
      >
        <View style={{ gap: spacing[2] }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.ink,
              fontFamily: typography.section.fontFamily,
              fontSize: typography.section.fontSize,
              lineHeight: typography.section.lineHeight,
            }}
          >
            {t('auth.title')}
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('auth.subtitle')}
          </Text>
        </View>

        <AuthErrorNotice error={error} />

        {Platform.OS === 'ios' ? (
          <Button
            testID="sign-in-apple"
            label={t('auth.apple')}
            loadingLabel={t('common.loading')}
            loading={busy === 'apple'}
            disabled={busy !== null}
            onPress={() => void handleApple()}
          />
        ) : null}

        <Button
          testID="sign-in-google"
          label={t('auth.google')}
          variant={Platform.OS === 'ios' ? 'secondary' : 'primary'}
          loadingLabel={t('common.loading')}
          loading={busy === 'google'}
          disabled={busy !== null}
          onPress={() => void handleGoogle()}
        />

        <View style={[styles.dividerRow, { gap: spacing[3] }]}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.caption.fontFamily,
              fontSize: typography.caption.fontSize,
              lineHeight: typography.caption.lineHeight,
            }}
          >
            {t('auth.orEmail')}
          </Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <Field
          label={t('auth.emailLabel')}
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          editable={busy === null}
          testID="sign-in-email-field"
          inputTestID="sign-in-email-input"
        />

        <Button
          testID="sign-in-send-code"
          label={t('auth.sendCode')}
          loadingLabel={t('auth.sendingCode')}
          variant="secondary"
          loading={busy === 'email'}
          disabled={busy !== null}
          onPress={() => void handleSendCode()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
});
