import { AppSchema, drizzleSchema } from './app-schema';
import { createKindawnDatabase } from './client';

jest.mock('@powersync/react-native', () => {
  class MockPowerSyncDatabase {
    options: unknown;
    init = jest.fn(async () => undefined);
    execute = jest.fn(async () => ({ rows: [] }));
    getNextCrudTransaction = jest.fn(async () => null);
    close = jest.fn(async () => undefined);
    constructor(options: unknown) {
      this.options = options;
    }
  }
  return { PowerSyncDatabase: MockPowerSyncDatabase };
});

describe('PowerSync database setup', () => {
  it('marks device tables localOnly and synced tables synced in the app schema', () => {
    const tables = new Map(AppSchema.tables.map((table) => [table.name, table]));

    for (const name of [
      'profiles',
      'spaces',
      'space_members',
      'children',
      'feedings',
      'pump_sessions',
      'diaper_changes',
      'sleep_sessions',
      'growth_measurements',
      'milestone_achievements',
      'milk_items',
    ]) {
      expect({ name, localOnly: tables.get(name)?.localOnly }).toEqual({
        name,
        localOnly: false,
      });
    }

    for (const name of [
      'local_preferences',
      'local_active_timers',
      'local_reminders',
      'photo_uploads',
      'sync_failures',
    ]) {
      expect({ name, localOnly: tables.get(name)?.localOnly }).toEqual({
        name,
        localOnly: true,
      });
    }

    expect(tables.has('space_invites')).toBe(false);
    expect(tables.has('invite_redemption_attempts')).toBe(false);
    expect(Object.keys(drizzleSchema)).toHaveLength(16);
  });

  it('creates a database handle with PowerSync and Drizzle clients', () => {
    const handle = createKindawnDatabase({ dbFilename: 'test-kindawn.db' });
    expect(typeof handle.powerSync.execute).toBe('function');
    expect(typeof handle.powerSync.getNextCrudTransaction).toBe('function');
    expect(typeof handle.db.select).toBe('function');
    expect(typeof handle.db.transaction).toBe('function');
  });
});
