import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import { validateSpaceName, type FieldErrors } from '@/domain/onboarding/validation';

import { useOnboarding } from './OnboardingProvider';
import type { OnboardingActionError } from './onboarding-service';

export function CreateSpaceScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, typography } = theme;
  const router = useRouter();
  const { backend } = useOnboarding();
  const [spaceName, setSpaceName] = useState('');
  const [errors, setErrors] = useState<FieldErrors<'spaceName'>>({});
  const [submitError, setSubmitError] = useState<OnboardingActionError | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    const validation = validateSpaceName(spaceName);
    if (!validation.ok) {
      setErrors(validation.error);
      setSubmitError(null);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setBusy(true);
    const result = await backend.createSpace(validation.value);
    setBusy(false);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    router.push({
      pathname: '/(onboarding)/child',
      params: { spaceId: result.value.id, spaceName: result.value.name },
    });
  };

  return (
    <Screen
      testID="onboarding-space"
      title={t('onboarding.space.title')}
      subtitle={t('onboarding.space.subtitle')}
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
        {t('onboarding.step', { current: 2, total: 4 })}
      </Text>

      <Field
        label={t('onboarding.space.nameLabel')}
        value={spaceName}
        onChangeText={(value) => {
          setSpaceName(value);
          if (errors.spaceName) setErrors({});
        }}
        placeholder={t('onboarding.space.namePlaceholder')}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={60}
        editable={!busy}
        error={errors.spaceName ? t(`onboarding.errors.${errors.spaceName}`) : null}
        testID="space-name-field"
        inputTestID="space-name-input"
      />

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
        testID="space-submit"
        label={t('onboarding.space.submit')}
        loadingLabel={t('onboarding.space.submitting')}
        loading={busy}
        disabled={busy}
        onPress={() => void handleSubmit()}
      />
      <Button
        testID="space-back"
        label={t('common.back')}
        variant="ghost"
        disabled={busy}
        onPress={() => router.back()}
      />
    </Screen>
  );
}
