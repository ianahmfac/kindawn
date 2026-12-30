import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/design/useTheme';

export type ScreenProps = {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  headerRight?: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  testID?: string;
  edges?: Edge[];
  keyboardAvoiding?: boolean;
};

/** Shared page canvas: safe areas, responsive max width, warm token background. */
export function Screen({
  children,
  title,
  subtitle,
  headerRight,
  scroll = false,
  footer,
  testID,
  edges = ['top', 'bottom'],
  keyboardAvoiding = false,
}: ScreenProps) {
  const { theme } = useTheme();
  const { colors, spacing, typography, layout } = theme;
  const { width } = useWindowDimensions();
  const horizontalPadding =
    width < 360
      ? layout.compactPadding
      : width >= layout.tabletBreakpoint
        ? layout.tabletPadding
        : layout.screenPadding;

  const header =
    title || headerRight ? (
      <View style={[styles.header, { gap: spacing[2] }]}>
        <View style={[styles.headerText, { gap: spacing[1] }]}>
          {title ? (
            <Text
              accessibilityRole="header"
              style={{
                color: colors.ink,
                fontFamily: typography.screenTitle.fontFamily,
                fontSize: typography.screenTitle.fontSize,
                lineHeight: typography.screenTitle.lineHeight,
              }}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              style={{
                color: colors.muted,
                fontFamily: typography.body.fontFamily,
                fontSize: typography.body.fontSize,
                lineHeight: typography.body.lineHeight,
              }}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {headerRight ? <View>{headerRight}</View> : null}
      </View>
    ) : null;

  const body = (
    <View
      style={[
        styles.content,
        {
          gap: spacing[5],
          maxWidth: layout.maxContentWidth,
          paddingTop: spacing[4],
          paddingHorizontal: horizontalPadding,
        },
      ]}
    >
      {header}
      {children}
    </View>
  );

  const content = scroll ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: spacing[6] }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {body}
    </ScrollView>
  ) : (
    <View style={styles.scroll}>{body}</View>
  );

  const contentWithKeyboard = keyboardAvoiding ? (
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {content}
    </KeyboardAvoidingView>
  ) : (
    content
  );

  return (
    <SafeAreaView
      testID={testID}
      edges={edges}
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {contentWithKeyboard}
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.background,
              borderTopColor: colors.border,
              paddingHorizontal: horizontalPadding,
              paddingTop: spacing[3],
              paddingBottom: spacing[4],
            },
          ]}
        >
          <View style={[styles.footerInner, { maxWidth: layout.maxContentWidth }]}>{footer}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerText: {
    flex: 1,
  },
  footer: {
    borderTopWidth: 1,
  },
  footerInner: {
    alignSelf: 'center',
    width: '100%',
  },
});
