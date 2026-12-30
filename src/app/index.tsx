import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/design/useTheme';

/**
 * Foundation placeholder. Replaced by the real Today screen in T033 after
 * onboarding and local data land. It intentionally offers no fake controls.
 */
export default function FoundationScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, spacing, radii, typography, layout } = theme;

  return (
    <SafeAreaView
      testID="foundation-screen"
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <View style={[styles.content, { paddingHorizontal: layout.screenPadding, gap: spacing[6] }]}>
        <Text
          style={{
            color: colors.muted,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
          }}
        >
          {t('foundation.badge')}
        </Text>

        <View style={{ gap: spacing[2] }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.ink,
              fontFamily: typography.display.fontFamily,
              fontSize: typography.display.fontSize,
              lineHeight: typography.display.lineHeight,
            }}
          >
            {t('app.name')}
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('app.tagline')}
          </Text>
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.card,
            borderWidth: 1,
            padding: spacing[6],
            gap: spacing[2],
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
            {t('foundation.title')}
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.body.fontFamily,
              fontSize: typography.body.fontSize,
              lineHeight: typography.body.lineHeight,
            }}
          >
            {t('foundation.body')}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
});
