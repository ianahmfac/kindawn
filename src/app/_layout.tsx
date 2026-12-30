import { Stack, useRouter, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastProvider } from '@/components/Toast';
import { DatabaseProvider } from '@/db/DatabaseProvider';
import { ThemeProvider } from '@/design/ThemeProvider';
import { useAppFonts } from '@/design/fonts';
import { useTheme } from '@/design/useTheme';
import { SessionProvider, useSession } from '@/features/auth/SessionProvider';
import { resolveRouteRedirect } from '@/features/auth/route-gating';
import { OnboardingProvider, useOnboarding } from '@/features/onboarding/OnboardingProvider';
import { SyncController } from '@/features/sync/SyncController';
import { wipeDeviceLocalData } from '@/services/device-wipe';
import { initI18n } from '@/i18n';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
initI18n();

function RootNavigator() {
  const { theme } = useTheme();
  const { colors } = theme;
  const { status: authStatus } = useSession();
  const { status: onboardingStatus } = useOnboarding();
  const segments = useSegments();
  const router = useRouter();
  const redirect = resolveRouteRedirect({
    authStatus,
    onboardingStatus,
    segments: [...segments],
  });

  useEffect(() => {
    if (redirect) {
      router.replace(redirect as Href);
    }
  }, [redirect, router]);

  if (authStatus === 'loading' || (authStatus === 'signedIn' && onboardingStatus === 'loading')) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (redirect) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

export default function RootLayout() {
  const { loaded, error } = useAppFonts();

  useEffect(() => {
    if (loaded || error) {
      void SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ToastProvider>
            <DatabaseProvider>
              <SessionProvider onDeviceWipe={wipeDeviceLocalData}>
                <OnboardingProvider>
                  <SyncController />
                  <RootNavigator />
                </OnboardingProvider>
              </SessionProvider>
            </DatabaseProvider>
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
