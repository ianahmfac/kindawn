import { wrapPowerSyncWithDrizzle } from '@powersync/drizzle-driver';
import { PowerSyncDatabase } from '@powersync/react-native';

import { AppSchema, drizzleSchema } from './app-schema';

export type DatabaseOptions = {
  dbFilename?: string;
  debugMode?: boolean;
};

export function createKindawnDatabase(options: DatabaseOptions = {}) {
  const powerSync = new PowerSyncDatabase({
    schema: AppSchema,
    database: {
      dbFilename: options.dbFilename ?? 'kindawn.db',
      debugMode: options.debugMode ?? false,
    },
  });
  const db = wrapPowerSyncWithDrizzle(powerSync, { schema: drizzleSchema });
  return { powerSync, db };
}

export type KindawnDatabase = ReturnType<typeof createKindawnDatabase>;

let activeDatabase: KindawnDatabase | null = null;

/** Single PowerSync instance per process; only one instance per database file is allowed. */
export function getDatabase(): KindawnDatabase {
  if (!activeDatabase) {
    activeDatabase = createKindawnDatabase();
  }
  return activeDatabase;
}

export async function initDatabase(): Promise<KindawnDatabase> {
  const handle = getDatabase();
  await handle.powerSync.init();
  return handle;
}

export async function closeDatabase(): Promise<void> {
  if (!activeDatabase) return;
  const handle = activeDatabase;
  activeDatabase = null;
  await handle.powerSync.close();
}
