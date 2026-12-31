import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import { parse as parseYaml } from 'yaml';

import { drizzleSchema } from '@/db/app-schema';
import {
  activeSideSchema,
  bottleTypeSchema,
  localActiveTimerSchema,
  localReminderSchema,
  localActiveTimers,
  localPreferences,
  localReminders,
  localPreferenceValueSchemas,
  photoUploadSchema,
  photoUploadStateSchema,
  photoUploads,
  reminderKindSchema,
  syncFailureOpSchema,
  syncFailures,
  syncFailureSchema,
  timerKindSchema,
} from '@/db/local-schema';
import { syncedDrizzleSchema } from '@/db/schema';

const ROOT = resolve(__dirname, '../..');
const MIGRATIONS_DIR = resolve(ROOT, 'supabase/migrations');
const SYNC_CONFIG_PATH = resolve(ROOT, 'powersync/sync-config.yaml');

const SYNCED_TABLES = [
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
] as const;

const SERVER_ONLY_TABLES = ['space_invites', 'invite_redemption_attempts'] as const;
const LOCAL_ONLY_TABLES = [
  'local_preferences',
  'local_active_timers',
  'local_reminders',
  'photo_uploads',
  'sync_failures',
] as const;

const SYNTHETIC_ID_TABLES = new Set(['profiles', 'space_members']);

type PostgresColumn = {
  name: string;
  type: string;
  notNull: boolean;
  primaryKey: boolean;
};

type PostgresTable = {
  name: string;
  columns: Map<string, PostgresColumn>;
  body: string;
  hasRls: boolean;
};

function stripSqlComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, '');
}

function parsePostgresTables(): Map<string, PostgresTable> {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  const migrationSql = files
    .map((file) => stripSqlComments(readFileSync(resolve(MIGRATIONS_DIR, file), 'utf8')))
    .join('\n');

  const tables = new Map<string, PostgresTable>();
  const tablePattern = /create table public\.([a-z_][a-z0-9_]*)\s*\(([\s\S]*?)\n\);/g;
  let tableMatch: RegExpExecArray | null;

  while ((tableMatch = tablePattern.exec(migrationSql)) !== null) {
    const name = tableMatch[1];
    const body = tableMatch[2];
    const columns = new Map<string, PostgresColumn>();
    const lines = body.split('\n');
    const tablePrimaryKeyColumns: string[] = [];

    for (const rawLine of lines) {
      if (rawLine.startsWith('    ') || rawLine.startsWith('\t')) continue;
      const line = rawLine.trim().replace(/,$/, '');
      if (!line) continue;

      const tablePk = /^primary key\s*\(([^)]+)\)$/i.exec(line);
      if (tablePk) {
        tablePrimaryKeyColumns.push(...tablePk[1].split(',').map((part) => part.trim()));
        break;
      }

      if (/^(constraint|check|foreign key|unique)\b/i.test(line)) {
        break;
      }

      const columnMatch = /^([a-z_][a-z0-9_]*)\s+([a-z][a-z0-9_]*)\b(.*)$/i.exec(line);
      if (!columnMatch) continue;

      const columnName = columnMatch[1];
      const columnType = columnMatch[2].toLowerCase();
      const rest = columnMatch[3];

      columns.set(columnName, {
        name: columnName,
        type: columnType,
        notNull: /\bnot null\b/i.test(rest) || /\bprimary key\b/i.test(rest),
        primaryKey: /\bprimary key\b/i.test(rest),
      });
    }

    for (const pkColumn of tablePrimaryKeyColumns) {
      const column = columns.get(pkColumn);
      if (column) {
        column.primaryKey = true;
        column.notNull = true;
      }
    }

    tables.set(name, {
      name,
      columns,
      body,
      hasRls: new RegExp(`alter table public\\.${name} enable row level security`, 'i').test(
        migrationSql,
      ),
    });
  }

  return tables;
}

type DrizzleColumnInfo = {
  name: string;
  type: string;
  notNull: boolean;
  primary: boolean;
  enumValues?: readonly string[];
};

type DrizzleTableInfo = {
  name: string;
  columns: Map<string, DrizzleColumnInfo>;
  primaryKey: string[];
  localOnly: boolean;
};

function drizzleTableInfo(entry: unknown, localOnly = false): DrizzleTableInfo {
  const table = (
    entry && typeof entry === 'object' && 'tableDefinition' in entry
      ? (entry as { tableDefinition: SQLiteTable }).tableDefinition
      : entry
  ) as SQLiteTable;
  const config = getTableConfig(table);
  const columns = new Map<string, DrizzleColumnInfo>();
  const primaryKey: string[] = [];

  for (const column of config.columns) {
    const info = column as unknown as {
      name: string;
      dataType: string;
      notNull: boolean;
      primary: boolean;
      enumValues?: readonly string[];
    };
    columns.set(info.name, {
      name: info.name,
      type: info.dataType,
      notNull: info.notNull,
      primary: info.primary,
      enumValues: info.enumValues,
    });
    if (info.primary) primaryKey.push(info.name);
  }

  for (const pk of config.primaryKeys) {
    const names = pk.columns.map((column) => (column as unknown as { name: string }).name);
    primaryKey.push(...names);
    for (const columnName of names) {
      const column = columns.get(columnName);
      if (column) {
        column.primary = true;
        column.notNull = true;
      }
    }
  }

  return { name: config.name, columns, primaryKey, localOnly };
}

function postgresTypeToSQLite(type: string): 'string' | 'number' {
  if (type === 'integer' || type === 'bigserial') return 'number';
  return 'string';
}

function parseSyncConfigTables(): Map<string, string[]> {
  const config = parseYaml(readFileSync(SYNC_CONFIG_PATH, 'utf8')) as {
    config?: { edition?: number };
    streams?: Record<string, { query?: string; queries?: string[] }>;
  };
  expect(config.config?.edition).toBe(3);
  const result = new Map<string, string[]>();
  for (const [streamName, stream] of Object.entries(config.streams ?? {})) {
    const queries = Array.isArray(stream.queries)
      ? stream.queries
      : typeof stream.query === 'string'
        ? [stream.query]
        : [];
    for (const query of queries) {
      const match = /\bFROM\s+([a-z_][a-z0-9_]*)\b/i.exec(query);
      if (!match) continue;
      const table = match[1];
      result.set(table, [...(result.get(table) ?? []), streamName]);
    }
  }
  return result;
}

const postgresTables = parsePostgresTables();
const syncTableBuckets = parseSyncConfigTables();

const syncedDrizzleInfos = new Map<string, DrizzleTableInfo>();
for (const table of Object.values(syncedDrizzleSchema)) {
  const info = drizzleTableInfo(table);
  syncedDrizzleInfos.set(info.name, info);
}

const localDrizzleInfos = new Map<string, DrizzleTableInfo>();
for (const entry of Object.values({
  localPreferences,
  localActiveTimers,
  localReminders,
  photoUploads,
  syncFailures,
})) {
  const info = drizzleTableInfo(entry, true);
  localDrizzleInfos.set(info.name, info);
}

describe('Postgres, Drizzle, PowerSync schema contract', () => {
  it('has every synced Postgres table mirrored in Drizzle with matching columns, nullability, and primary keys', () => {
    expect([...postgresTables.keys()].sort()).toEqual(
      [...SYNCED_TABLES, ...SERVER_ONLY_TABLES].sort(),
    );
    expect([...syncedDrizzleInfos.keys()].sort()).toEqual([...SYNCED_TABLES].sort());

    for (const tableName of SYNCED_TABLES) {
      const pg = postgresTables.get(tableName);
      const drizzle = syncedDrizzleInfos.get(tableName);
      expect(pg).toBeDefined();
      expect(drizzle).toBeDefined();
      if (!pg || !drizzle) continue;

      for (const [columnName, pgColumn] of pg.columns) {
        const drizzleColumn = drizzle.columns.get(columnName);
        expect({
          table: tableName,
          column: columnName,
          exists: Boolean(drizzleColumn),
        }).toEqual({ table: tableName, column: columnName, exists: true });
        expect({
          table: tableName,
          column: columnName,
          type: drizzleColumn?.type,
        }).toEqual({
          table: tableName,
          column: columnName,
          type: postgresTypeToSQLite(pgColumn.type),
        });
        expect({
          table: tableName,
          column: columnName,
          notNull: drizzleColumn?.notNull,
        }).toEqual({
          table: tableName,
          column: columnName,
          notNull: pgColumn.notNull,
        });
        expect({
          table: tableName,
          column: columnName,
          primaryKey: drizzleColumn?.primary,
        }).toEqual({
          table: tableName,
          column: columnName,
          primaryKey: pgColumn.primaryKey,
        });
      }

      const extraDrizzleColumns = [...drizzle.columns.keys()].filter(
        (columnName) => !pg.columns.has(columnName),
      );
      const allowedExtras = SYNTHETIC_ID_TABLES.has(tableName) ? ['id'] : [];
      expect({ table: tableName, extraDrizzleColumns: extraDrizzleColumns.sort() }).toEqual({
        table: tableName,
        extraDrizzleColumns: allowedExtras.sort(),
      });

      expect([...drizzle.primaryKey].sort()).toEqual(
        [...pg.columns.values()]
          .filter((column) => column.primaryKey)
          .map((column) => column.name)
          .sort(),
      );
    }
  });

  it('keeps enum-like Postgres columns aligned with Drizzle and Zod enums', () => {
    const expectedEnums: Record<string, Record<string, readonly string[]>> = {
      space_members: { role: ['owner', 'caregiver'] },
      children: { sex_for_growth: ['male', 'female'] },
      feedings: { method: ['nursing', 'bottle_breast', 'bottle_formula'] },
      diaper_changes: { kind: ['wet', 'dirty', 'mixed'] },
      milk_items: {
        location: ['fridge', 'freezer'],
        status: ['stored', 'thawing', 'thawed', 'used', 'discarded'],
      },
      space_invites: { role: ['caregiver'] },
      invite_redemption_attempts: {
        outcome: ['success', 'invalid', 'expired', 'already_member', 'rate_limited'],
      },
    };

    for (const [tableName, columns] of Object.entries(expectedEnums)) {
      const pg = postgresTables.get(tableName);
      expect(pg).toBeDefined();
      if (!pg) continue;
      for (const [columnName, values] of Object.entries(columns)) {
        const pgColumn = pg.columns.get(columnName);
        expect(pgColumn).toBeDefined();
        if (!pgColumn) continue;
        const escaped = values.map((value) => value.replace(/'/g, "''")).join("', '");
        const enumCheck = new RegExp(`${columnName}\\s+in\\s*\\(\\s*'${escaped}'\\s*\\)`, 'i');
        expect({
          table: tableName,
          column: columnName,
          checkPresent: enumCheck.test(pg.body),
        }).toEqual({
          table: tableName,
          column: columnName,
          checkPresent: true,
        });
        const drizzle = syncedDrizzleInfos.get(tableName);
        if (drizzle) {
          expect({
            table: tableName,
            column: columnName,
            values: [...(drizzle.columns.get(columnName)?.enumValues ?? [])].sort(),
          }).toEqual({
            table: tableName,
            column: columnName,
            values: [...values].sort(),
          });
        }
      }
    }

    expect(timerKindSchema.options).toEqual(localActiveTimers.kind.enumValues);
    expect(localActiveTimerSchema.shape.kind.options).toEqual(localActiveTimers.kind.enumValues);
    expect(reminderKindSchema.options).toEqual(localReminders.kind.enumValues);
    expect(localReminderSchema.shape.kind.options).toEqual(localReminders.kind.enumValues);
    expect(photoUploadStateSchema.options).toEqual(photoUploads.state.enumValues);
    expect(photoUploadSchema.shape.state.options).toEqual(photoUploads.state.enumValues);
    expect(syncFailureOpSchema.options).toEqual(syncFailures.op.enumValues);
    expect(syncFailureSchema.shape.op.options).toEqual(syncFailures.op.enumValues);
    expect(activeSideSchema.unwrap().options).toEqual(localActiveTimers.activeSide.enumValues);
    expect(localPreferenceValueSchemas.last_bottle_type.options).toEqual(bottleTypeSchema.options);
    expect(localPreferenceValueSchemas.theme_mode.options).toEqual([
      'system',
      'day',
      'dark',
      'night',
    ]);
    expect(localPreferenceValueSchemas.locale.options).toEqual(['id', 'en']);
  });

  it('syncs every synced table once with space scope except profiles, using valid synthetic id aliases', () => {
    expect([...syncTableBuckets.keys()].sort()).toEqual([...SYNCED_TABLES].sort());
    expect(syncTableBuckets.get('profiles')).toEqual(['user_profile', 'space']);
    for (const tableName of SYNCED_TABLES) {
      if (tableName === 'profiles') continue;
      expect({ table: tableName, buckets: syncTableBuckets.get(tableName) }).toEqual({
        table: tableName,
        buckets: ['space'],
      });
      if (tableName === 'spaces') continue;
      const pg = postgresTables.get(tableName);
      expect({ table: tableName, hasSpaceId: pg?.columns.has('space_id') }).toEqual({
        table: tableName,
        hasSpaceId: true,
      });
    }
  });

  it('excludes local-only and server-only tables from sync config and client schema', () => {
    const configRaw = readFileSync(SYNC_CONFIG_PATH, 'utf8');
    const clientTableNames = new Set([
      ...syncedDrizzleInfos.keys(),
      ...localDrizzleInfos.keys(),
      ...Object.keys(drizzleSchema),
    ]);

    for (const tableName of LOCAL_ONLY_TABLES) {
      expect(configRaw).not.toMatch(new RegExp(`\\b${tableName}\\b`));
      expect(postgresTables.has(tableName)).toBe(false);
      expect(localDrizzleInfos.has(tableName)).toBe(true);
      expect(syncedDrizzleInfos.has(tableName)).toBe(false);
    }

    for (const tableName of SERVER_ONLY_TABLES) {
      expect(configRaw).not.toMatch(new RegExp(`\\b${tableName}\\b`));
      expect(postgresTables.has(tableName)).toBe(true);
      expect(clientTableNames.has(tableName)).toBe(false);
      expect(syncedDrizzleInfos.has(tableName)).toBe(false);
      expect(localDrizzleInfos.has(tableName)).toBe(false);
    }
  });

  it('enables row-level security on every public table', () => {
    for (const [tableName, table] of postgresTables) {
      expect({ table: tableName, rls: table.hasRls }).toEqual({ table: tableName, rls: true });
    }
  });
});
