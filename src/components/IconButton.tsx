import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '@/design/useTheme';

import { PressableScale } from './PressableScale';

export type IconButtonProps = {
  /** Accessible name is required; icon-only controls never rely on a glyph alone. */
  accessibilityLabel: string;
  onPress: () => void;
  icon?: ReactNode;
  /** Optional short text fallback when no icon library glyph is rendered. */
  glyph?: string;
  disabled?: boolean;
  selected?: boolean;
  testID?: string;
};

export function IconButton({
  accessibilityLabel,
  onPress,
  icon,
  glyph,
  disabled = false,
  selected,
  testID,
}: IconButtonProps) {
  const { theme } = useTheme();
  const { colors, radii, touchTargets, typography } = theme;
  const minSize = theme.isNight ? touchTargets.nightPrimaryHeight : touchTargets.androidMin;

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor: selected ? colors.surfaceMuted : colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
          borderWidth: 1,
          height: minSize,
          opacity: disabled ? 0.45 : 1,
          width: minSize,
        },
      ]}
    >
      {icon ?? (
        <Text
          accessibilityElementsHidden
          style={{
            color: colors.ink,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
          }}
        >
          {glyph ?? ''}
        </Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
