#!/usr/bin/env node
/**
 * Validates public Kindawn build configuration without ever reading secret values into logs.
 *
 * Usage:
 *   node scripts/verify-env.mjs                 # development/preview: validate present values, warn on missing
 *   node scripts/verify-env.mjs --production    # release: fail when required public IDs are missing or placeholders
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(process.cwd());
const strict = process.argv.includes('--production');

function readEnvFile(fileName) {
  const path = resolve(ROOT, fileName);
  if (!existsSync(path)) return {};
  const out = {};
  for (const rawLine of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const fileEnv = {
  ...readEnvFile('.env'),
  ...readEnvFile('.env.local'),
};
const env = { ...fileEnv, ...process.env };
const appEnv = env.EXPO_PUBLIC_APP_ENV || 'development';
const isProduction = strict || appEnv === 'production';

const REQUIRED_PRODUCTION = [
  'EXPO_PUBLIC_SUPABASE_URL',
  'EXPO_PUBLIC_SUPABASE_ANON_KEY',
  'EXPO_PUBLIC_POWERSYNC_URL',
  'EXPO_PUBLIC_ADMOB_ANDROID_APP_ID',
  'EXPO_PUBLIC_ADMOB_IOS_APP_ID',
  'EXPO_PUBLIC_ADMOB_TODAY_BANNER_UNIT_ID',
  'EXPO_PUBLIC_ADMOB_MORE_NATIVE_UNIT_ID',
];

const errors = [];
const warnings = [];

const PLACEHOLDER = /^(|replace-me|changeme|your[-_].*|xxx+|todo)$/i;

function isPlaceholder(value) {
  return !value || PLACEHOLDER.test(value.trim()) || value.includes('xxxx');
}

for (const key of Object.keys(env)) {
  if (key.startsWith('EXPO_PUBLIC_') && /(SERVICE_ROLE|SECRET|PRIVATE_KEY|PASSWORD)/i.test(key)) {
    errors.push(`${key} must never be exposed through EXPO_PUBLIC_ variables`);
  }
}

const urlKeys = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_POWERSYNC_URL'];
for (const key of urlKeys) {
  const value = env[key];
  if (isPlaceholder(value)) continue;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') {
      errors.push(`${key} must use https in non-local builds`);
    }
  } catch {
    errors.push(`${key} must be a valid URL`);
  }
}

const required = isProduction
  ? REQUIRED_PRODUCTION
  : ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_POWERSYNC_URL'];

for (const key of required) {
  if (isPlaceholder(env[key])) {
    (isProduction ? errors : warnings).push(`${key} is not configured`);
  }
}

if (errors.length > 0) {
  console.error(`Environment validation failed for ${appEnv}:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

for (const warning of warnings) console.warn(`Warning: ${warning}`);
console.log(
  `Environment check passed for ${appEnv}. ${isProduction ? 'Production checks enforced.' : 'Development/preview warnings only.'}`,
);
