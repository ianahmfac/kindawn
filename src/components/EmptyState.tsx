import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/design/useTheme';

import { Button } from './Button';

export type EmptyStateProps = {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
};

/** Honest empty state: calm tonal surface, factual copy, optional real action. */
export function EmptyState({ title, body, actionLabel, onAction, testID }: EmptyStateProps) {
  const { theme } = useTheme();
  const { colors, radii, spacing, typography } = theme;

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
          borderRadius: radii.card,
          borderWidth: 1,
          gap: spacing[3],
          padding: spacing[5],
        },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={{
          color: colors.ink,
          fontFamily: typography.section.fontFamily,
          fontSize: typography.section.fontSize,
          lineHeight: typography.section.lineHeight,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          color: colors.muted,
          fontFamily: typography.body.fontFamily,
          fontSize: typography.body.fontSize,
          lineHeight: typography.body.lineHeight,
        }}
      >
        {body}
      </Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing[2] }}>
          <Button label={actionLabel} onPress={onAction} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
});
