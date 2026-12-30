import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/design/useTheme';

import { PressableScale } from './PressableScale';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'default' | 'large';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'default',
  disabled = false,
  loading = false,
  loadingLabel,
  fullWidth = true,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const isDisabled = disabled || loading;
  const primaryAction = variant === 'primary' || variant === 'destructive';
  const minHeight = primaryAction
    ? theme.isNight
      ? touchTargets.nightPrimaryHeight
      : touchTargets.primaryHeight
    : touchTargets.androidMin;
  const displayLabel = loading ? (loadingLabel ?? label) : label;

  const backgroundColor =
    variant === 'primary'
      ? colors.accent
      : variant === 'destructive'
        ? colors.error
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';
  const textColor =
    variant === 'primary'
      ? colors.onAccent
      : variant === 'destructive'
        ? colors.onAccent
        : variant === 'secondary'
          ? colors.ink
          : colors.accent;
  const borderColor = variant === 'secondary' ? colors.border : 'transparent';

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor,
          borderRadius: radii.button,
          borderWidth: variant === 'secondary' ? 1 : 0,
          minHeight: size === 'large' && primaryAction ? minHeight + spacing[2] : minHeight,
          opacity: disabled && !loading ? 0.45 : 1,
          paddingHorizontal: spacing[5],
          paddingVertical: spacing[3],
          width: fullWidth ? '100%' : undefined,
        },
      ]}
    >
      <View style={[styles.inner, { gap: spacing[2] }]}>
        {loading ? <ActivityIndicator color={textColor} size="small" /> : null}
        <Text
          accessibilityElementsHidden
          style={{
            color: textColor,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
            textAlign: 'center',
          }}
        >
          {displayLabel}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  inner: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
  },
});
