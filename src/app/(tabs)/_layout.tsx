import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/design/useTheme';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { colors, typography, layout, touchTargets } = theme;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          minHeight: theme.isNight ? touchTargets.nightPrimaryHeight : touchTargets.primaryHeight,
          paddingHorizontal: layout.compactPadding,
        },
        tabBarLabelStyle: {
          fontFamily: typography.label.fontFamily,
          fontSize: typography.caption.fontSize,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="growth" options={{ title: t('tabs.growth') }} />
      <Tabs.Screen name="firsts" options={{ title: t('tabs.firsts') }} />
      <Tabs.Screen name="more" options={{ title: t('tabs.more') }} />
    </Tabs>
  );
}
