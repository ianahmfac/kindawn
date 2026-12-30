import { createInstance } from 'i18next';
import { getLocales } from 'expo-localization';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import id from './locales/id.json';

export const supportedLocales = ['id', 'en'] as const;
export type AppLocale = (typeof supportedLocales)[number];

export const localeResources = {
  id: { translation: id },
  en: { translation: en },
} as const;

/** Indonesian is the default; only an explicit English device language selects English. */
export function resolveAppLocale(languageCode?: string | null): AppLocale {
  const normalized = languageCode?.trim().toLowerCase() ?? '';
  if (normalized.startsWith('en')) return 'en';
  return 'id';
}

export function getDeviceLocale(): AppLocale {
  try {
    const locales = getLocales();
    return resolveAppLocale(locales[0]?.languageCode);
  } catch {
    return 'id';
  }
}

const i18n = createInstance();

export function initI18n(locale: AppLocale = getDeviceLocale()): typeof i18n {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources: localeResources,
      lng: locale,
      fallbackLng: 'id',
      supportedLngs: [...supportedLocales],
      interpolation: { escapeValue: false },
      returnNull: false,
      initAsync: false,
    });
  } else if (i18n.language !== locale) {
    void i18n.changeLanguage(locale);
  }
  return i18n;
}

export async function setAppLocale(locale: AppLocale): Promise<void> {
  await i18n.changeLanguage(locale);
}

export { i18n };
