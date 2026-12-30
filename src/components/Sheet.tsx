import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';

import { IconButton } from './IconButton';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  testID?: string;
};

/** Bottom sheet for focused input and pickers; modal elevation is intentional. */
export function Sheet({ visible, onClose, title, children, testID }: SheetProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, radii, spacing, typography, touchTargets } = theme;
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              borderWidth: 1,
              gap: spacing[4],
              paddingBottom: Math.max(insets.bottom, spacing[5]),
              paddingHorizontal: spacing[5],
              paddingTop: spacing[5],
            },
          ]}
        >
          <View style={[styles.header, { gap: spacing[3], minHeight: touchTargets.androidMin }]}>
            <Text
              accessibilityRole="header"
              style={{
                color: colors.ink,
                flex: 1,
                fontFamily: typography.section.fontFamily,
                fontSize: typography.section.fontSize,
                lineHeight: typography.section.lineHeight,
              }}
            >
              {title}
            </Text>
            <IconButton
              accessibilityLabel={t('common.close')}
              glyph="×"
              onPress={onClose}
              testID={testID ? `${testID}-close` : undefined}
            />
          </View>
          <View style={{ gap: spacing[4], paddingBottom: spacing[2] }}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sheet: {
    maxHeight: '88%',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
  },
});
