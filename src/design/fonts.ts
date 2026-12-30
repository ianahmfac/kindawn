import { useFonts } from 'expo-font';

import { fontFamilies } from './tokens';

/**
 * Bundled font assets. The family keys must match the names used in tokens.ts.
 * Fonts are loaded once at app start; no remote fonts are fetched at runtime.
 */
export const fontAssets = {
  [fontFamilies.displayMedium]: require('../../assets/fonts/Fraunces_500Medium.ttf'),
  [fontFamilies.displaySemibold]: require('../../assets/fonts/Fraunces_600SemiBold.ttf'),
  [fontFamilies.body]: require('../../assets/fonts/PlusJakartaSans_400Regular.ttf'),
  [fontFamilies.medium]: require('../../assets/fonts/PlusJakartaSans_500Medium.ttf'),
  [fontFamilies.semibold]: require('../../assets/fonts/PlusJakartaSans_600SemiBold.ttf'),
  [fontFamilies.bold]: require('../../assets/fonts/PlusJakartaSans_700Bold.ttf'),
} as const;

export function useAppFonts(): { loaded: boolean; error: Error | null } {
  const [loaded, error] = useFonts(fontAssets);
  return { loaded, error: error ?? null };
}
