import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { PressableScale } from '@/components/PressableScale';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import { validateProfileInput, type FieldErrors } from '@/domain/onboarding/validation';
import { useSession } from '@/features/auth/SessionProvider';

import { useOnboarding } from './OnboardingProvider';
import type { OnboardingActionError } from './onboarding-service';

export function ProfileScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const router = useRouter();
  const { backend } = useOnboarding();
  const { session } = useSession();
  const [displayName, setDisplayName] = useState('');
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<'displayName' | 'adultConfirmed'>>({});
  const [submitError, setSubmitError] = useState<OnboardingActionError | null>(null);
  const [busy, setBusy] = useState(false);

  const readOnly = busy;

  const handleSubmit = async () => {
    const validation = validateProfileInput({ displayName, adultConfirmed });
    if (!validation.ok) {
      setErrors(validation.error);
      setSubmitError(null);
      return;
    }
    setErrors({});
    setSubmitError(null);
    const userId = session?.user.id;
    if (!userId) {
      setSubmitError('unknown');
      return;
    }
    setBusy(true);
    const result = await backend.saveProfile(userId, validation.value.displayName);
    setBusy(false);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    router.push('/(onboarding)/create-space');
  };

  return (
    <Screen
      testID="onboarding-profile"
      title={t('onboarding.profile.title')}
      subtitle={t('onboarding.profile.subtitle')}
      scroll
      keyboardAvoiding
    >
      <Text
        style={{
          color: colors.muted,
          fontFamily: typography.caption.fontFamily,
          fontSize: typography.caption.fontSize,
          lineHeight: typography.caption.lineHeight,
        }}
      >
        {t('onboarding.step', { current: 1, total: 4 })}
      </Text>

      <Field
        label={t('onboarding.profile.nameLabel')}
        value={displayName}
        onChangeText={(value) => {
          setDisplayName(value);
          if (errors.displayName) setErrors((current) => ({ ...current, displayName: undefined }));
        }}
        placeholder={t('onboarding.profile.namePlaceholder')}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={60}
        editable={!readOnly}
        error={errors.displayName ? t(`onboarding.errors.${errors.displayName}`) : null}
        testID="profile-name-field"
        inputTestID="profile-name-input"
      />

      <View style={{ gap: spacing[2] }}>
        <PressableScale
          testID="profile-adult-checkbox"
          accessibilityRole="checkbox"
          accessibilityLabel={t('onboarding.profile.adultLabel')}
          accessibilityState={{ checked: adultConfirmed, disabled: readOnly }}
          disabled={readOnly}
          onPress={() => {
            setAdultConfirmed((value) => !value);
            if (errors.adultConfirmed) {
              setErrors((current) => ({ ...current, adultConfirmed: undefined }));
            }
          }}
          style={[
            styles.checkboxRow,
            {
              backgroundColor: colors.surface,
              borderColor: errors.adultConfirmed ? colors.error : colors.border,
              borderRadius: radii.input,
              borderWidth: 1,
              gap: spacing[3],
              minHeight: Math.max(touchTargets.androidMin, 52),
              paddingHorizontal: spacing[4],
              paddingVertical: spacing[3],
            },
          ]}
        >
          <View
            style={{
              alignItems: 'center',
              borderColor: adultConfirmed ? colors.accent : colors.border,
              borderRadius: radii.sm,
              borderWidth: 2,
              height: 24,
              justifyContent: 'center',
              width: 24,
            }}
          >
            {adultConfirmed ? (
              <Text
                style={{
                  color: colors.accent,
                  fontFamily: typography.label.fontFamily,
                  fontSize: typography.label.fontSize,
                  lineHeight: typography.label.lineHeight,
                }}
              >
                ✓
              </Text>
            ) : null}
          </View>
          <Text
            style={{
              color: colors.ink,
              flex: 1,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('onboarding.profile.adultLabel')}
          </Text>
        </PressableScale>
        {errors.adultConfirmed ? (
          <Text
            accessibilityRole="alert"
            style={{
              color: colors.error,
              fontFamily: typography.caption.fontFamily,
              fontSize: typography.caption.fontSize,
              lineHeight: typography.caption.lineHeight,
            }}
          >
            {t(`onboarding.errors.${errors.adultConfirmed}`)}
          </Text>
        ) : null}
      </View>

      {submitError ? (
        <Text
          accessibilityRole="alert"
          style={{
            color: colors.error,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t(`onboarding.errors.${submitError}`)}
        </Text>
      ) : null}

      <Button
        testID="profile-submit"
        label={t('onboarding.profile.next')}
        loadingLabel={t('onboarding.profile.saving')}
        loading={busy}
        disabled={busy}
        onPress={() => void handleSubmit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  checkboxRow: {
    alignItems: 'center',
    flexDirection: 'row',
  },
});
