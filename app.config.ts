import type { ConfigContext, ExpoConfig } from 'expo/config';

const APP_NAME = 'Kindawn';
const APP_SLUG = 'kindawn';
const BUNDLE_ID = process.env.EXPO_PUBLIC_APP_BUNDLE_ID ?? 'app.kindawn.mobile';
const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV ?? 'development';
const GOOGLE_IOS_URL_SCHEME = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME?.trim();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: APP_SLUG,
  version: '1.0.0',
  platforms: ['ios', 'android'],
  orientation: 'default',
  icon: './assets/images/icon.png',
  scheme: 'kindawn',
  userInterfaceStyle: 'automatic',
  runtimeVersion: { policy: 'appVersion' },
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: true,
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: {
      backgroundColor: '#FBF6EE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-secure-store',
    'expo-apple-authentication',
    '@react-native-community/datetimepicker',
    ...(GOOGLE_IOS_URL_SCHEME
      ? ([
          ['@react-native-google-signin/google-signin', { iosUrlScheme: GOOGLE_IOS_URL_SCHEME }],
        ] as [string, { iosUrlScheme: string }][])
      : []),
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FBF6EE',
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
        resizeMode: 'contain',
        dark: {
          backgroundColor: '#111512',
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    appEnv: APP_ENV,
  },
});
