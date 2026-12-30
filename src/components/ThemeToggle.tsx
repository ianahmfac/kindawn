import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';
import type { ThemeMode } from '@/design/tokens';

import { PressableScale } from './PressableScale';

const OPTIONS: ThemeMode[] = ['system', 'day', 'dark', 'night'];

export function ThemeToggle() {
  const { t } = useTranslation();
  const { mode, setMode, theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;

  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        styles.group,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.card,
          borderWidth: 1,
          gap: spacing[2],
          padding: spacing[2],
        },
      ]}
    >
      {OPTIONS.map((option) => {
        const selected = mode === option;
        return (
          <PressableScale
            key={option}
            accessibilityRole="button"
            accessibilityLabel={t(`theme.${option}`)}
            accessibilityState={{ selected }}
            onPress={() => setMode(option)}
            testID={`theme-option-${option}`}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.surfaceMuted : 'transparent',
                borderColor: selected ? colors.accent : 'transparent',
                borderRadius: radii.md,
                borderWidth: 1,
                minHeight: touchTargets.androidMin,
                paddingHorizontal: spacing[3],
                paddingVertical: spacing[2],
              },
            ]}
          >
            <Text
              style={{
                color: selected ? colors.ink : colors.muted,
                fontFamily: selected ? typography.label.fontFamily : typography.caption.fontFamily,
                fontSize: typography.label.fontSize,
                lineHeight: typography.label.lineHeight,
                textAlign: 'center',
              }}
            >
              {t(`theme.${option}`)}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  option: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
  },
});
