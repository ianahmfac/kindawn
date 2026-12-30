import {
  localPreferenceKeySchema,
  parseLocalPreferenceValue,
  type LocalPreferenceKey,
  type LocalPreferenceValue,
} from './local-schema';

export type LocalSqlExecutor = {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
};

export type LocalPreferences = {
  themeMode: 'system' | 'day' | 'dark' | 'night';
  locale: 'id' | 'en' | null;
  activeChildId: string | null;
  onboardingComplete: boolean;
  lastBottleType: 'bottle_breast' | 'bottle_formula' | null;
  lastBottleMl: number | null;
  thawLeadMinutes: number | null;
  notificationEducationShown: boolean;
  adsExplanationAcknowledgedVersion: number | null;
};

export const defaultLocalPreferences: LocalPreferences = {
  themeMode: 'system',
  locale: null,
  activeChildId: null,
  onboardingComplete: false,
  lastBottleType: null,
  lastBottleMl: null,
  thawLeadMinutes: null,
  notificationEducationShown: false,
  adsExplanationAcknowledgedVersion: null,
};

type PreferenceRow = {
  key: string;
  value_json: string;
};

type PreferenceIdRow = {
  id: string;
};

function applyPreference(target: LocalPreferences, key: LocalPreferenceKey, value: unknown): void {
  switch (key) {
    case 'theme_mode':
      target.themeMode = value as LocalPreferences['themeMode'];
      break;
    case 'locale':
      target.locale = value as LocalPreferences['locale'];
      break;
    case 'active_child_id':
      target.activeChildId = value as LocalPreferences['activeChildId'];
      break;
    case 'onboarding_complete':
      target.onboardingComplete = value as boolean;
      break;
    case 'last_bottle_type':
      target.lastBottleType = value as LocalPreferences['lastBottleType'];
      break;
    case 'last_bottle_ml':
      target.lastBottleMl = value as number;
      break;
    case 'thaw_lead_minutes':
      target.thawLeadMinutes = value as LocalPreferences['thawLeadMinutes'];
      break;
    case 'notification_education_shown':
      target.notificationEducationShown = value as boolean;
      break;
    case 'ads_explanation_acknowledged_version':
      target.adsExplanationAcknowledgedVersion = value as number;
      break;
  }
}

/** Reads known preference keys, dropping invalid or unknown rows instead of crashing the app. */
export async function loadLocalPreferences(executor: LocalSqlExecutor): Promise<LocalPreferences> {
  const rows = await executor.getAll<PreferenceRow>(
    'SELECT key, value_json FROM local_preferences',
  );
  const preferences: LocalPreferences = { ...defaultLocalPreferences };

  for (const row of rows) {
    const keyResult = localPreferenceKeySchema.safeParse(row.key);
    if (!keyResult.success) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value_json);
    } catch {
      continue;
    }
    const valueResult = parseLocalPreferenceValue(keyResult.data, parsed);
    if (!valueResult.success) continue;
    applyPreference(preferences, keyResult.data, valueResult.data);
  }

  return preferences;
}

export async function getLocalPreference<K extends LocalPreferenceKey>(
  executor: LocalSqlExecutor,
  key: K,
): Promise<LocalPreferenceValue<K> | undefined> {
  const rows = await executor.getAll<PreferenceRow>(
    'SELECT key, value_json FROM local_preferences WHERE key = ? LIMIT 1',
    [key],
  );
  const row = rows[0];
  if (!row) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(row.value_json);
  } catch {
    return undefined;
  }
  const result = parseLocalPreferenceValue(key, parsed);
  return result.success ? result.data : undefined;
}

export async function setLocalPreference<K extends LocalPreferenceKey>(
  executor: LocalSqlExecutor,
  key: K,
  value: LocalPreferenceValue<K>,
  options: { now?: () => Date } = {},
): Promise<void> {
  const validation = parseLocalPreferenceValue(key, value);
  if (!validation.success) {
    throw new RangeError(`Invalid local preference value for ${key}`);
  }

  const now = options.now ?? (() => new Date());
  const updatedAt = now().toISOString();
  const valueJson = JSON.stringify(validation.data);
  const existing = await executor.getAll<PreferenceIdRow>(
    'SELECT id FROM local_preferences WHERE key = ? LIMIT 1',
    [key],
  );

  if (existing[0]) {
    await executor.execute(
      'UPDATE local_preferences SET value_json = ?, updated_at = ? WHERE id = ?',
      [valueJson, updatedAt, existing[0].id],
    );
    return;
  }

  await executor.execute(
    'INSERT INTO local_preferences (id, key, value_json, updated_at) VALUES (?, ?, ?, ?)',
    [key, key, valueJson, updatedAt],
  );
}

export async function deleteLocalPreference(
  executor: LocalSqlExecutor,
  key: LocalPreferenceKey,
): Promise<void> {
  const existing = await executor.getAll<PreferenceIdRow>(
    'SELECT id FROM local_preferences WHERE key = ? LIMIT 1',
    [key],
  );
  if (existing[0]) {
    await executor.execute('DELETE FROM local_preferences WHERE id = ?', [existing[0].id]);
  }
}
