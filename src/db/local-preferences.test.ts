import { DatabaseSync } from 'node:sqlite';

import { createFixedClock } from '@/lib/clock';

import {
  deleteLocalPreference,
  getLocalPreference,
  loadLocalPreferences,
  setLocalPreference,
  type LocalSqlExecutor,
} from './local-preferences';

function createTestExecutor(): { executor: LocalSqlExecutor; db: DatabaseSync } {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    create table local_preferences (
      id text primary key,
      key text not null unique,
      value_json text not null,
      updated_at text not null
    )
  `);
  const executor: LocalSqlExecutor = {
    execute: async (sql, params = []) => {
      db.prepare(sql).run(...(params as (string | number | null | Uint8Array)[]));
    },
    getAll: async <T>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...(params as (string | number | null | Uint8Array)[])) as T[],
  };
  return { executor, db };
}

describe('local preferences store', () => {
  it('returns defaults when no preferences are stored', async () => {
    const { executor } = createTestExecutor();
    const preferences = await loadLocalPreferences(executor);
    expect(preferences).toEqual({
      themeMode: 'system',
      locale: null,
      activeChildId: null,
      onboardingComplete: false,
      lastBottleType: null,
      lastBottleMl: null,
      thawLeadMinutes: null,
      notificationEducationShown: false,
      adsExplanationAcknowledgedVersion: null,
    });
  });

  it('writes, overwrites, reads, and deletes typed preferences with timestamps', async () => {
    const { executor, db } = createTestExecutor();
    const clock = createFixedClock('2026-12-30T01:02:03.000Z');

    await setLocalPreference(executor, 'theme_mode', 'night', { now: clock.now });
    await setLocalPreference(executor, 'onboarding_complete', true, { now: clock.now });
    await setLocalPreference(executor, 'last_bottle_type', 'bottle_formula', { now: clock.now });
    await setLocalPreference(executor, 'last_bottle_ml', 120, { now: clock.now });
    await setLocalPreference(executor, 'active_child_id', null, { now: clock.now });
    await setLocalPreference(executor, 'ads_explanation_acknowledged_version', 0, {
      now: clock.now,
    });

    let preferences = await loadLocalPreferences(executor);
    expect(preferences).toMatchObject({
      themeMode: 'night',
      onboardingComplete: true,
      lastBottleType: 'bottle_formula',
      lastBottleMl: 120,
      activeChildId: null,
      adsExplanationAcknowledgedVersion: 0,
    });

    clock.set('2026-12-30T02:00:00.000Z');
    await setLocalPreference(executor, 'last_bottle_ml', 150, { now: clock.now });
    expect(await getLocalPreference(executor, 'last_bottle_ml')).toBe(150);
    const rowCount = db.prepare('select count(*) as n from local_preferences').get() as {
      n: number;
    };
    expect(rowCount.n).toBe(6);
    const stored = db
      .prepare("select value_json, updated_at from local_preferences where key = 'last_bottle_ml'")
      .get() as { value_json: string; updated_at: string };
    expect(stored).toEqual({
      value_json: '150',
      updated_at: '2026-12-30T02:00:00.000Z',
    });

    await deleteLocalPreference(executor, 'last_bottle_ml');
    expect(await getLocalPreference(executor, 'last_bottle_ml')).toBeUndefined();
    preferences = await loadLocalPreferences(executor);
    expect(preferences.lastBottleMl).toBeNull();
  });

  it('drops corrupted rows and rejects invalid writes', async () => {
    const { executor, db } = createTestExecutor();
    db.prepare(
      'insert into local_preferences (id, key, value_json, updated_at) values (?, ?, ?, ?)',
    ).run('theme_mode', 'theme_mode', '{broken', '2026-12-30T00:00:00.000Z');
    db.prepare(
      'insert into local_preferences (id, key, value_json, updated_at) values (?, ?, ?, ?)',
    ).run('last_bottle_ml', 'last_bottle_ml', JSON.stringify(99999), '2026-12-30T00:00:00.000Z');
    db.prepare(
      'insert into local_preferences (id, key, value_json, updated_at) values (?, ?, ?, ?)',
    ).run('unknown', 'unknown', 'true', '2026-12-30T00:00:00.000Z');

    const preferences = await loadLocalPreferences(executor);
    expect(preferences.themeMode).toBe('system');
    expect(preferences.lastBottleMl).toBeNull();

    await expect(setLocalPreference(executor, 'theme_mode', 'midnight' as never)).rejects.toThrow(
      RangeError,
    );
  });
});
