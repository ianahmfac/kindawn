import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { err, ok, type Result } from '@/lib/result';

import { createChunkedSecureStore, expoSecureStoreAdapter } from './auth-storage';

export type SupabaseConfig = {
  url: string;
  anonKey: string;
};

export type SupabaseConfigError = 'missing_supabase_config' | 'invalid_supabase_config';

const PLACEHOLDER = /^(|replace-me|changeme|your[-_].*|xxx+|todo)$/i;

function looksLikePlaceholder(value: string): boolean {
  return PLACEHOLDER.test(value) || value.includes('xxxx');
}

export function readSupabaseConfig(): Result<SupabaseConfig, SupabaseConfigError> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
  if (looksLikePlaceholder(url) || looksLikePlaceholder(anonKey)) {
    return err('missing_supabase_config');
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return err('invalid_supabase_config');
    }
  } catch {
    return err('invalid_supabase_config');
  }
  return ok({ url, anonKey });
}

let cachedClient: SupabaseClient | null = null;

export function createKindawnSupabaseClient(config: SupabaseConfig): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: {
      storage: createChunkedSecureStore(expoSecureStoreAdapter),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const config = readSupabaseConfig();
  if (!config.ok) return null;
  cachedClient = createKindawnSupabaseClient(config.value);
  return cachedClient;
}

export function resetSupabaseClientForTests(): void {
  cachedClient = null;
}
