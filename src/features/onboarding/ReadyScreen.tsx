import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { useTheme } from '@/design/useTheme';

import { useOnboarding } from './OnboardingProvider';
import type { OnboardingActionError } from './onboarding-service';

export function ReadyScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  const router = useRouter();
  const params = useLocalSearchParams<{
    childName?: string | string[];
    spaceName?: string | string[];
  }>();
  const childName =
    (Array.isArray(params.childName) ? params.childName[0] : params.childName) ?? '';
  const spaceName =
    (Array.isArray(params.spaceName) ? params.spaceName[0] : params.spaceName) ??
    t('onboarding.space.fallbackName');
  const { markComplete } = useOnboarding();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<OnboardingActionError | null>(null);

  const handleStart = async () => {
    setBusy(true);
    setError(null);
    const result = await markComplete();
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace('/(tabs)');
  };

  return (
    <Screen
      testID="onboarding-ready"
      title={t('onboarding.ready.title')}
      subtitle={t('onboarding.ready.subtitle')}
      scroll
    >
      <Text
        style={{
          color: colors.muted,
          fontFamily: typography.caption.fontFamily,
          fontSize: typography.caption.fontSize,
          lineHeight: typography.caption.lineHeight,
        }}
      >
        {t('onboarding.step', { current: 4, total: 4 })}
      </Text>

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
            fontFamily: typography.cardTitle.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
          }}
        >
          {t('onboarding.ready.summary', {
            child: childName || t('onboarding.child.namePlaceholder'),
            space: spaceName,
          })}
        </Text>
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={{
            color: colors.error,
            fontFamily: typography.body.fontFamily,
            fontSize: typography.body.fontSize,
            lineHeight: typography.body.lineHeight,
          }}
        >
          {t(`onboarding.errors.${error}`)}
        </Text>
      ) : null}

      <Button
        testID="ready-start"
        label={t('onboarding.ready.start')}
        loadingLabel={t('onboarding.ready.starting')}
        loading={busy}
        disabled={busy}
        onPress={() => void handleStart()}
      />
    </Screen>
  );
}
