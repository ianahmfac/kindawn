import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Field } from '@/components/Field';
import { PressableScale } from '@/components/PressableScale';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';
import { localDateKey } from '@/domain/age/timezone';
import {
  resolveDeviceTimeZone,
  validateChildInput,
  type FieldErrors,
} from '@/domain/onboarding/validation';
import { useSession } from '@/features/auth/SessionProvider';

import { useOnboarding } from './OnboardingProvider';
import type { OnboardingActionError } from './onboarding-service';

type SexValue = '' | 'male' | 'female';

export function ChildScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const router = useRouter();
  const params = useLocalSearchParams<{
    spaceId?: string | string[];
    spaceName?: string | string[];
  }>();
  const spaceId = Array.isArray(params.spaceId) ? params.spaceId[0] : params.spaceId;
  const spaceNameParam = Array.isArray(params.spaceName) ? params.spaceName[0] : params.spaceName;
  const { backend } = useOnboarding();
  const { session } = useSession();
  const timezone = useMemo(() => resolveDeviceTimeZone(), []);
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [sexForGrowth, setSexForGrowth] = useState<SexValue>('');
  const [errors, setErrors] = useState<
    FieldErrors<'name' | 'birthDate' | 'dueDate' | 'sexForGrowth' | 'timezone'>
  >({});
  const [submitError, setSubmitError] = useState<OnboardingActionError | null>(null);
  const [busy, setBusy] = useState(false);

  if (!spaceId) {
    return (
      <Screen testID="onboarding-child-missing-space" title={t('onboarding.child.title')} scroll>
        <Text
          accessibilityRole="alert"
          style={{
            color: colors.error,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t('onboarding.errors.missing_space')}
        </Text>
        <Button
          label={t('common.back')}
          variant="secondary"
          onPress={() => router.replace('/(onboarding)/create-space')}
        />
      </Screen>
    );
  }

  const handleSubmit = async () => {
    const referenceDate = localDateKey(new Date(), timezone);
    const validation = validateChildInput(
      { name, birthDate, dueDate, sexForGrowth, timezone },
      referenceDate,
    );
    if (!validation.ok) {
      setErrors(
        validation.error as FieldErrors<
          'name' | 'birthDate' | 'dueDate' | 'sexForGrowth' | 'timezone'
        >,
      );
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
    const result = await backend.createChild({ ...validation.value, spaceId }, userId);
    setBusy(false);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    router.push({
      pathname: '/(onboarding)/ready',
      params: {
        childName: result.value.name,
        spaceName: spaceNameParam ?? t('onboarding.space.fallbackName'),
      },
    });
  };

  const sexOptions: { value: Exclude<SexValue, ''>; label: string; testID: string }[] = [
    { value: 'male', label: t('onboarding.child.male'), testID: 'child-sex-male' },
    { value: 'female', label: t('onboarding.child.female'), testID: 'child-sex-female' },
  ];

  return (
    <Screen
      testID="onboarding-child"
      title={t('onboarding.child.title')}
      subtitle={t('onboarding.child.subtitle')}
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
        {t('onboarding.step', { current: 3, total: 4 })}
      </Text>

      <Field
        label={t('onboarding.child.nameLabel')}
        value={name}
        onChangeText={(value) => {
          setName(value);
          if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
        }}
        placeholder={t('onboarding.child.namePlaceholder')}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={80}
        editable={!busy}
        error={errors.name ? t(`onboarding.errors.${errors.name}`) : null}
        testID="child-name-field"
        inputTestID="child-name-input"
      />

      <Field
        label={t('onboarding.child.birthLabel')}
        value={birthDate}
        onChangeText={(value) => {
          setBirthDate(value);
          if (errors.birthDate) setErrors((current) => ({ ...current, birthDate: undefined }));
        }}
        placeholder={t('onboarding.child.birthPlaceholder')}
        helper={t('onboarding.child.birthHelper')}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={10}
        editable={!busy}
        error={errors.birthDate ? t(`onboarding.errors.${errors.birthDate}`) : null}
        testID="child-birth-date-field"
        inputTestID="child-birth-date-input"
      />

      <Field
        label={t('onboarding.child.dueLabel')}
        value={dueDate}
        onChangeText={(value) => {
          setDueDate(value);
          if (errors.dueDate) setErrors((current) => ({ ...current, dueDate: undefined }));
        }}
        placeholder={t('onboarding.child.duePlaceholder')}
        helper={t('onboarding.child.dueHelper')}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={10}
        editable={!busy}
        error={errors.dueDate ? t(`onboarding.errors.${errors.dueDate}`) : null}
        testID="child-due-date-field"
        inputTestID="child-due-date-input"
      />

      <View style={{ gap: spacing[2] }}>
        <Text
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {t('onboarding.child.sexLabel')}
        </Text>
        <View style={[styles.sexRow, { gap: spacing[3] }]}>
          {sexOptions.map((option) => {
            const selected = sexForGrowth === option.value;
            return (
              <PressableScale
                key={option.value}
                testID={option.testID}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => {
                  setSexForGrowth(option.value);
                  if (errors.sexForGrowth) {
                    setErrors((current) => ({ ...current, sexForGrowth: undefined }));
                  }
                }}
                style={[
                  styles.sexOption,
                  {
                    backgroundColor: selected ? colors.surfaceMuted : colors.surface,
                    borderColor: errors.sexForGrowth
                      ? colors.error
                      : selected
                        ? colors.accent
                        : colors.border,
                    borderRadius: radii.input,
                    borderWidth: 1,
                    minHeight: Math.max(touchTargets.androidMin, 52),
                    paddingHorizontal: spacing[4],
                    paddingVertical: spacing[3],
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.ink,
                    fontFamily: selected ? typography.label.fontFamily : typography.body.fontFamily,
                    fontSize: typography.body.fontSize,
                    lineHeight: typography.body.lineHeight,
                  }}
                >
                  {option.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
        <Text
          style={{
            color: colors.muted,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {t('onboarding.child.sexHelper')}
        </Text>
        {errors.sexForGrowth ? (
          <Text
            accessibilityRole="alert"
            style={{
              color: colors.error,
              fontFamily: typography.caption.fontFamily,
              fontSize: typography.caption.fontSize,
              lineHeight: typography.caption.lineHeight,
            }}
          >
            {t(`onboarding.errors.${errors.sexForGrowth}`)}
          </Text>
        ) : null}
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.input,
          borderWidth: 1,
          gap: spacing[1],
          padding: spacing[4],
        }}
      >
        <Text
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {t('onboarding.child.timezoneLabel')}
        </Text>
        <Text
          style={{
            color: colors.muted,
            fontFamily: typography.caption.fontFamily,
            fontSize: typography.caption.fontSize,
            lineHeight: typography.caption.lineHeight,
          }}
        >
          {t('onboarding.child.timezoneHelper', { timezone })}
        </Text>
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
        testID="child-submit"
        label={t('onboarding.child.submit')}
        loadingLabel={t('onboarding.child.submitting')}
        loading={busy}
        disabled={busy}
        onPress={() => void handleSubmit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sexRow: {
    flexDirection: 'row',
  },
  sexOption: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
