import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/design/useTheme';
import type { SyncViewState } from '@/services/sync/status';

export type SyncBannerProps = {
  view: SyncViewState;
  onRetry?: () => void;
};

/** Calm, non-blocking sync status strip. Synced and idle states render nothing. */
export function SyncBanner({ view, onRetry }: SyncBannerProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, spacing, radii, typography } = theme;

  if (!view.showBanner) return null;

  const isFailed = view.state === 'failed';
  const tone = isFailed ? colors.warning : colors.muted;
  const backgroundColor = isFailed ? colors.surfaceMuted : colors.surface;
  const message = t(view.messageKey, { count: view.pendingCount });

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="sync-banner"
      style={[
        styles.container,
        {
          backgroundColor,
          borderColor: colors.border,
          borderRadius: radii.md,
          paddingHorizontal: spacing[4],
          paddingVertical: spacing[3],
          gap: spacing[3],
        },
      ]}
    >
      <Text
        style={{
          color: tone,
          flex: 1,
          fontFamily: typography.caption.fontFamily,
          fontSize: typography.caption.fontSize,
          lineHeight: typography.caption.lineHeight,
        }}
      >
        {message}
      </Text>
      {isFailed && onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.retry')}
          onPress={onRetry}
          hitSlop={8}
          style={({ pressed }) => ({
            minHeight: theme.touchTargets.iosMin,
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text
            style={{
              color: colors.accent,
              fontFamily: typography.label.fontFamily,
              fontSize: typography.label.fontSize,
              lineHeight: typography.label.lineHeight,
            }}
          >
            {t('common.retry')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
  },
});
