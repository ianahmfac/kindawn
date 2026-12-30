#!/usr/bin/env node
/**
 * Validates powersync/sync-config.yaml locally. No hosted sync service is contacted.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const ROOT = resolve(process.cwd());
const CONFIG_PATH = resolve(ROOT, 'powersync/sync-config.yaml');

const EXPECTED_BUCKETS = {
  user_profile: {
    parameters: /request\.user_id\(\)/,
    tables: ['profiles'],
  },
  space: {
    parameters: /space_members/,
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

const buckets = config?.bucket_definitions;
if (!buckets || typeof buckets !== 'object') {
  errors.push('sync-config.yaml is missing bucket_definitions');
}

if (buckets && typeof buckets === 'object') {
  const bucketNames = Object.keys(buckets);
  if (bucketNames.length !== Object.keys(EXPECTED_BUCKETS).length) {
    errors.push(
      `Expected ${Object.keys(EXPECTED_BUCKETS).length} buckets, found ${bucketNames.length}`,
    );
  }

  const seenTables = new Map();

  for (const [bucketName, expected] of Object.entries(EXPECTED_BUCKETS)) {
    const bucket = buckets[bucketName];
    if (!bucket) {
      errors.push(`Missing bucket definition: ${bucketName}`);
      continue;
    }
    if (typeof bucket.parameters !== 'string' || !expected.parameters.test(bucket.parameters)) {
      errors.push(`Bucket ${bucketName} has unexpected parameters query`);
    }
    if (!Array.isArray(bucket.data) || bucket.data.length === 0) {
      errors.push(`Bucket ${bucketName} has no data queries`);
      continue;
    }

    const tablesInBucket = [];
    for (const query of bucket.data) {
      if (typeof query !== 'string') {
        errors.push(`Bucket ${bucketName} contains a non-string data query`);
        continue;
      }
      const match = /\bFROM\s+([a-z_][a-z0-9_]*)\b/i.exec(query);
      if (!match) {
        errors.push(`Bucket ${bucketName} query has no FROM table: ${query}`);
        continue;
      }
      const table = match[1].toLowerCase();
      tablesInBucket.push(table);
      if (
        table === 'space_members' &&
        /user_id::text\s*=\s*request\.user_id\(\)/.test(bucket.parameters)
      ) {
        // The bucket parameter intentionally reads space_members.
      }
      if (SYNTHETIC_ID_TABLES.has(table) && !/\bAS\s+id\b/i.test(query)) {
        errors.push(`Query for ${table} must alias a synthetic text id column`);
      }
      if (EXCLUDED_TABLES.includes(table)) {
        errors.push(`Excluded table ${table} appears in bucket ${bucketName}`);
      }
      const key = `${bucketName}:${table}`;
      seenTables.set(key, (seenTables.get(key) ?? 0) + 1);
    }

    const uniqueTables = [...new Set(tablesInBucket)].sort();
    const expectedTables = [...expected.tables].sort();
    if (JSON.stringify(uniqueTables) !== JSON.stringify(expectedTables)) {
      errors.push(
        `Bucket ${bucketName} tables mismatch. Expected [${expectedTables.join(', ')}], found [${uniqueTables.join(', ')}]`,
      );
    }
  }

  const withoutProfileSpace = [
    'spaces',
    'children',
    'feedings',
    'pump_sessions',
    'diaper_changes',
    'sleep_sessions',
    'growth_measurements',
    'milestone_achievements',
    'milk_items',
  ];
  for (const table of withoutProfileSpace) {
    const spaceQueries = buckets.space?.data ?? [];
    const matching = spaceQueries.filter((q) =>
      new RegExp(`\\bFROM\\s+${table}\\b`, 'i').test(String(q)),
    );
    if (matching.length !== 1) {
      errors.push(`Table ${table} must appear in exactly one space bucket query`);
    }
    const bucketFilter =
      table === 'spaces' ? /id\s*=\s*bucket\.space_id/i : /space_id\s*=\s*bucket\.space_id/i;
    if (matching.some((q) => !bucketFilter.test(String(q)))) {
      errors.push(`Table ${table} query must filter by the bucket space_id`);
    }
  }
}

if (errors.length > 0) {
  console.error('PowerSync sync config validation failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log('PowerSync sync config valid: 2 buckets, 11 synced tables, excluded tables absent.');
