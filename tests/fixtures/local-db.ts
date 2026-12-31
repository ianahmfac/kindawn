import { DatabaseSync } from 'node:sqlite';

import type { LocalSqlExecutor } from '@/db/local-preferences';

export type InMemoryLocalDatabase = {
  db: DatabaseSync;
  executor: LocalSqlExecutor & {
    writeTransaction<T>(callback: (tx: LocalSqlExecutor) => Promise<T>): Promise<T>;
  };
  close: () => void;
};

/**
 * Real in-memory SQLite for local-only table tests. Mirrors the local schema columns
 * including PowerSync's implicit id column. Never used in app runtime.
 */
export function createInMemoryLocalDatabase(): InMemoryLocalDatabase {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    create table local_preferences (
      id text primary key,
      key text not null unique,
      value_json text not null,
      updated_at text not null
    );
    create table local_active_timers (
      id text primary key,
      child_id text not null,
      kind text not null,
      started_at text not null,
      active_side text,
      left_seconds integer not null,
      right_seconds integer not null,
      updated_at text not null,
      unique (child_id, kind)
    );
    create table local_reminders (
      id text primary key,
      space_id text not null,
      child_id text not null,
      kind text not null,
      title text,
      times_local_json text,
      interval_minutes integer,
      gap_minutes integer,
      days_of_week_json text,
      enabled integer not null default 1,
      snoozed_until text,
      created_at text not null,
      updated_at text not null
    );
    create table photo_uploads (
      id text primary key,
      space_id text not null,
      child_id text not null,
      achievement_id text not null,
      local_uri text not null,
      storage_path text not null,
      state text not null,
      attempts integer not null default 0,
      last_error text,
      created_at text not null,
      updated_at text not null
    );
    create table children (
      id text primary key,
      space_id text not null,
      name text not null,
      birth_date text not null,
      due_date text,
      sex_for_growth text not null,
      timezone text not null,
      created_by text,
      updated_by text,
      created_at text not null,
      updated_at text not null,
      deleted_at text
    );
    create table feedings (
      id text primary key,
      space_id text not null,
      child_id text not null,
      method text not null,
      started_at text not null,
      ended_at text,
      left_seconds integer not null default 0,
      right_seconds integer not null default 0,
      bottle_ml integer,
      milk_item_id text,
      note text,
      created_by text,
      updated_by text,
      created_at text not null,
      updated_at text not null,
      deleted_at text
    );
    create table pump_sessions (
      id text primary key,
      space_id text not null,
      child_id text not null,
      started_at text not null,
      ended_at text,
      left_ml integer not null default 0,
      right_ml integer not null default 0,
      note text,
      created_by text,
      updated_by text,
      created_at text not null,
      updated_at text not null,
      deleted_at text
    );
    create table diaper_changes (
      id text primary key,
      space_id text not null,
      child_id text not null,
      occurred_at text not null,
      kind text not null,
      note text,
      created_by text,
      updated_by text,
      created_at text not null,
      updated_at text not null,
      deleted_at text
    );
    create table sleep_sessions (
      id text primary key,
      space_id text not null,
      child_id text not null,
      started_at text not null,
      ended_at text,
      note text,
      created_by text,
      updated_by text,
      created_at text not null,
      updated_at text not null,
      deleted_at text
    );
    create table sync_failures (
      id text primary key,
      table_name text not null,
      op text not null,
      row_id text,
      payload_json text not null,
      error_code text,
      error_message text not null,
      created_at text not null,
      resolved_at text
    );
  `);

  const baseExecutor: LocalSqlExecutor = {
    execute: async (sql, params = []) => {
      db.prepare(sql).run(...(params as (string | number | null | Uint8Array)[]));
    },
    getAll: async <T>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...(params as (string | number | null | Uint8Array)[])) as T[],
  };

  const executor: InMemoryLocalDatabase['executor'] = {
    ...baseExecutor,
    writeTransaction: async <T>(callback: (tx: LocalSqlExecutor) => Promise<T>) => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = await callback(baseExecutor);
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };

  return { db, executor, close: () => db.close() };
}
