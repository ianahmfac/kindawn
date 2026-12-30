import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';

export type ListRowProps = {
  label: string;
  description?: string | null;
  value?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  selected?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function ListRow({
  label,
  description,
  value,
  right,
  onPress,
  disabled = false,
  selected,
  accessibilityLabel,
  testID,
}: ListRowProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, spacing, typography, touchTargets } = theme;
  const minHeight = theme.isNight ? touchTargets.nightPrimaryHeight : touchTargets.androidMin;

  const content = (
    <View style={[styles.row, { gap: spacing[3], minHeight, paddingVertical: spacing[3] }]}>
      <View style={[styles.textBlock, { gap: spacing[1] }]}>
        <Text
          style={{
            color: disabled ? colors.muted : colors.ink,
            fontFamily: typography.cardTitle.fontFamily,
            fontSize: typography.cardTitle.fontSize,
            lineHeight: typography.cardTitle.lineHeight,
          }}
        >
          {label}
        </Text>
        {description ? (
          <Text
            style={{
              color: colors.muted,
              fontFamily: typography.caption.fontFamily,
              fontSize: typography.caption.fontSize,
              lineHeight: typography.caption.lineHeight,
            }}
          >
            {description}
          </Text>
        ) : null}
        {selected ? (
          <Text
            style={{
              color: colors.accent,
              fontFamily: typography.caption.fontFamily,
              fontSize: typography.caption.fontSize,
              lineHeight: typography.caption.lineHeight,
            }}
          >
            {t('common.selected')}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text
          style={{
            color: colors.muted,
            fontFamily: typography.label.fontFamily,
            fontSize: typography.label.fontSize,
            lineHeight: typography.label.lineHeight,
            fontVariant: ['tabular-nums'],
          }}
        >
          {value}
        </Text>
      ) : null}
      {right}
    </View>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={{ borderBottomColor: colors.border, borderBottomWidth: 1 }}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected: Boolean(selected) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.surfaceMuted : 'transparent',
        borderBottomColor: colors.border,
        borderBottomWidth: 1,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  textBlock: {
    flex: 1,
  },
});
