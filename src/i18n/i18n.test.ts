import { i18n, initI18n, localeResources, resolveAppLocale, setAppLocale } from './index';

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('i18n', () => {
  beforeAll(() => {
    initI18n('id');
  });

  afterAll(async () => {
    await setAppLocale('id');
  });

  it('defaults to Indonesian unless the device language is explicitly English', () => {
    expect(resolveAppLocale('id')).toBe('id');
    expect(resolveAppLocale('id-ID')).toBe('id');
    expect(resolveAppLocale('en')).toBe('en');
    expect(resolveAppLocale('en-GB')).toBe('en');
    expect(resolveAppLocale('fr-FR')).toBe('id');
    expect(resolveAppLocale(null)).toBe('id');
    expect(resolveAppLocale(undefined)).toBe('id');
  });

  it('keeps Indonesian and English key sets aligned', () => {
    const idKeys = flattenKeys(localeResources.id.translation).sort();
    const enKeys = flattenKeys(localeResources.en.translation).sort();
    expect(enKeys).toEqual(idKeys);
  });

  it('translates and switches locale synchronously for UI tests', async () => {
    initI18n('id');
    expect(i18n.t('tabs.today')).toBe('Hari Ini');
    expect(i18n.t('theme.night')).toBe('Malam');

    await setAppLocale('en');
    expect(i18n.t('tabs.today')).toBe('Today');
    expect(i18n.t('theme.night')).toBe('Night');

    await setAppLocale('id');
    expect(i18n.t('tabs.today')).toBe('Hari Ini');
  });
});
