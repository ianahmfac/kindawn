#!/usr/bin/env node
/**
 * Validates powersync/sync-config.yaml locally. No hosted sync service is contacted.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const ROOT = resolve(process.cwd());
const CONFIG_PATH = resolve(ROOT, 'powersync/sync-config.yaml');

const EXPECTED_STREAMS = {
  user_profile: {
    tables: ['profiles'],
  },
  space: {
    tables: [
      'spaces',
      'space_members',
      'profiles',
      'children',
      'feedings',
      'pump_sessions',
      'diaper_changes',
      'sleep_sessions',
      'growth_measurements',
      'milestone_achievements',
      'milk_items',
    ],
  },
};

const EXCLUDED_TABLES = [
  'space_invites',
  'invite_redemption_attempts',
  'local_preferences',
  'local_active_timers',
  'local_reminders',
  'photo_uploads',
  'sync_failures',
];

const SYNTHETIC_ID_TABLES = new Set(['profiles', 'space_members']);

const errors = [];

let config;
try {
  config = parse(readFileSync(CONFIG_PATH, 'utf8'));
} catch (error) {
  console.error(
    `Unable to read or parse ${CONFIG_PATH}: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
}

if (config?.config?.edition !== 3) {
  errors.push('sync-config.yaml must use config.edition: 3 for Sync Streams');
}

const streams = config?.streams;
if (!streams || typeof streams !== 'object') {
  errors.push('sync-config.yaml is missing streams');
}

if (streams && typeof streams === 'object') {
  const streamNames = Object.keys(streams);
  if (streamNames.length !== Object.keys(EXPECTED_STREAMS).length) {
    errors.push(
      `Expected ${Object.keys(EXPECTED_STREAMS).length} streams, found ${streamNames.length}`,
    );
  }

  for (const [streamName, expected] of Object.entries(EXPECTED_STREAMS)) {
    const stream = streams[streamName];
    if (!stream) {
      errors.push(`Missing stream definition: ${streamName}`);
      continue;
    }
    if (stream.auto_subscribe !== true) {
      errors.push(`Stream ${streamName} must set auto_subscribe: true`);
    }
    const queries = Array.isArray(stream.queries)
      ? stream.queries
      : typeof stream.query === 'string'
        ? [stream.query]
        : [];
    if (queries.length === 0) {
      errors.push(`Stream ${streamName} has no queries`);
      continue;
    }
    const withSql = Object.values(stream.with ?? {}).join('\n');
    const allSql = [withSql, ...queries].join('\n');
    if (!/auth\.user_id\(\)/.test(allSql)) {
      errors.push(`Stream ${streamName} must scope data with auth.user_id()`);
    }

    const tablesInStream = [];
    for (const query of queries) {
      if (typeof query !== 'string') {
        errors.push(`Stream ${streamName} contains a non-string query`);
        continue;
      }
      const match = /\bFROM\s+([a-z_][a-z0-9_]*)\b/i.exec(query);
      if (!match) {
        errors.push(`Stream ${streamName} query has no FROM table: ${query}`);
        continue;
      }
      const table = match[1].toLowerCase();
      tablesInStream.push(table);
      if (SYNTHETIC_ID_TABLES.has(table) && !/\bAS\s+id\b/i.test(query)) {
        errors.push(`Query for ${table} must alias a synthetic text id column`);
      }
      if (EXCLUDED_TABLES.includes(table)) {
        errors.push(`Excluded table ${table} appears in stream ${streamName}`);
      }
    }

    const uniqueTables = [...new Set(tablesInStream)].sort();
    const expectedTables = [...expected.tables].sort();
    if (JSON.stringify(uniqueTables) !== JSON.stringify(expectedTables)) {
      errors.push(
        `Stream ${streamName} tables mismatch. Expected [${expectedTables.join(', ')}], found [${uniqueTables.join(', ')}]`,
      );
    }

    if (streamName === 'space') {
      for (const query of queries) {
        const table = /\bFROM\s+([a-z_][a-z0-9_]*)\b/i.exec(String(query))?.[1]?.toLowerCase();
        if (!table) continue;
        const filter =
          table === 'spaces' ? /id\s+IN\s+user_spaces/i : /space_id\s+IN\s+user_spaces/i;
        if (table !== 'profiles' && !filter.test(String(query))) {
          errors.push(`Table ${table} query must filter by the user_spaces parameter`);
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error('PowerSync sync config validation failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(
  'PowerSync Sync Streams config valid: edition 3, 2 streams, 11 synced tables, excluded tables absent.',
);
