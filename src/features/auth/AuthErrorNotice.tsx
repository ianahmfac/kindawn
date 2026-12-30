import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';
import type { AuthErrorCode } from '@/services/auth';

export function AuthErrorNotice({ error }: { error: AuthErrorCode | null }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;
  if (!error) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="auth-error"
      style={{
        backgroundColor: colors.surfaceMuted,
        borderColor: colors.error,
        borderRadius: radii.md,
        borderWidth: 1,
        padding: spacing[3],
      }}
    >
      <Text
        style={{
          color: colors.error,
          fontFamily: typography.body.fontFamily,
          fontSize: typography.body.fontSize,
          lineHeight: typography.body.lineHeight,
        }}
      >
        {t(`auth.errors.${error}`, { defaultValue: t('auth.errors.unknown') })}
      </Text>
    </View>
  );
}
