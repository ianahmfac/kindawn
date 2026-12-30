import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/design/useTheme';

export function MoreScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;

  return (
    <Screen testID="more-screen" title={t('more.title')} subtitle={t('more.subtitle')} scroll>
      <View style={{ gap: spacing[3] }}>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.ink,
            fontFamily: typography.cardTitle.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
          }}
        >
          {t('more.appearanceTitle')}
        </Text>
        <ThemeToggle />
      </View>

      {/* Reserved, clearly separated parent section. Ads arrive in US7 and never mount here yet. */}
      <View
        testID="more-parents-section"
        style={[
          styles.parentsSection,
          {
            borderTopColor: colors.border,
            gap: spacing[3],
            paddingTop: spacing[5],
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={{
            color: colors.ink,
            fontFamily: typography.cardTitle.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
          }}
        >
          {t('more.parentsTitle')}
        </Text>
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
            {t('more.parentsBody')}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  parentsSection: {
    borderTopWidth: 1,
  },
});
