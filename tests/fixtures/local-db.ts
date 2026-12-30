import { DatabaseSync } from 'node:sqlite';

import type { LocalSqlExecutor } from '@/db/local-preferences';

export type InMemoryLocalDatabase = {
  db: DatabaseSync;
  executor: LocalSqlExecutor;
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

  const executor: LocalSqlExecutor = {
    execute: async (sql, params = []) => {
      db.prepare(sql).run(...(params as (string | number | null | Uint8Array)[]));
    },
    getAll: async <T>(sql: string, params: unknown[] = []) =>
      db.prepare(sql).all(...(params as (string | number | null | Uint8Array)[])) as T[],
  };

  return { db, executor, close: () => db.close() };
}
