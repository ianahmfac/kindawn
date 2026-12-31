import { loadLocalPreferences, setLocalPreference } from '@/db/local-preferences';
import { uuidv7 } from '@/lib/id';
import { err, ok, type Result } from '@/lib/result';

import type { ValidChildInput } from '@/domain/onboarding/validation';

export type OnboardingActionError =
  'save_profile_failed' | 'create_space_failed' | 'create_child_failed' | 'offline' | 'unknown';

export type SpaceSummary = {
  id: string;
  name: string;
  role: 'owner';
};

export type ChildSummary = {
  id: string;
  name: string;
};

export type ChildInputWithSpace = ValidChildInput & { spaceId: string };

export type OnboardingBackend = {
  isComplete(): Promise<boolean>;
  saveProfile(userId: string, displayName: string): Promise<Result<void, OnboardingActionError>>;
  createSpace(name: string): Promise<Result<SpaceSummary, OnboardingActionError>>;
  createChild(
    input: ChildInputWithSpace,
    userId: string,
  ): Promise<Result<ChildSummary, OnboardingActionError>>;
  setActiveChild(childId: string): Promise<Result<void, OnboardingActionError>>;
  markComplete(): Promise<Result<void, OnboardingActionError>>;
};

type SupabaseErrorLike = { message?: string | null; code?: string | null } | null;

function mapSupabaseFailure(
  error: SupabaseErrorLike,
  fallback: OnboardingActionError,
): OnboardingActionError {
  const message = (error?.message ?? '').toLowerCase();
  if (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('timeout')
  ) {
    return 'offline';
  }
  return fallback;
}

/**
 * Default backend: server RPC + own profile for sign-in-time steps, PowerSync SQLite
 * for the child row and device-local preferences. Keep all writes local-first for child data.
 */
type ExecutorLike = {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
};

type DatabaseLike = {
  powerSync: ExecutorLike & {
    writeTransaction<T>(callback: (tx: ExecutorLike) => Promise<T>): Promise<T>;
  };
};

export function createDefaultOnboardingBackend(
  getDatabase: () => Promise<DatabaseLike> | DatabaseLike,
): OnboardingBackend {
  async function getSupabase() {
    const { getSupabaseClient } = await import('@/services/supabase');
    return getSupabaseClient();
  }
  async function getExecutor() {
    const { powerSync } = await getDatabase();
    return {
      execute: (sql: string, params?: unknown[]) => powerSync.execute(sql, params),
      getAll: <T = Record<string, unknown>>(sql: string, params?: unknown[]) =>
        powerSync.getAll<T>(sql, params),
      writeTransaction: <T>(callback: (tx: ExecutorLike) => Promise<T>) =>
        powerSync.writeTransaction(callback),
    };
  }

  return {
    async isComplete() {
      const preferences = await loadLocalPreferences(await getExecutor());
      return preferences.onboardingComplete;
    },

    async saveProfile(userId, displayName) {
      const client = await getSupabase();
      if (!client) return err('offline');
      try {
        const { data, error } = await client
          .from('profiles')
          .upsert({ user_id: userId, display_name: displayName }, { onConflict: 'user_id' })
          .select('user_id');
        if (error) return err(mapSupabaseFailure(error, 'save_profile_failed'));
        if (!data || data.length === 0) return err('save_profile_failed');
        return ok(undefined);
      } catch {
        return err('offline');
      }
    },

    async createSpace(name) {
      const client = await getSupabase();
      if (!client) return err('offline');
      try {
        const { data, error } = await client.rpc('create_space', { p_name: name });
        if (error) return err(mapSupabaseFailure(error, 'create_space_failed'));
        const space =
          data && typeof data === 'object' && 'space' in data
            ? (data as { space?: { id?: unknown; name?: unknown; role?: unknown } }).space
            : undefined;
        if (
          !space ||
          typeof space.id !== 'string' ||
          typeof space.name !== 'string' ||
          space.role !== 'owner'
        ) {
          return err('create_space_failed');
        }
        return ok({ id: space.id, name: space.name, role: 'owner' });
      } catch {
        return err('offline');
      }
    },

    async createChild(input, userId) {
      let executor;
      let id: string;
      try {
        executor = await getExecutor();
        id = uuidv7();
      } catch {
        return err('create_child_failed');
      }
      const now = new Date().toISOString();
      try {
        await executor.writeTransaction(async (tx) => {
          await tx.execute(
            `INSERT INTO children (
              id, space_id, name, birth_date, due_date, sex_for_growth, timezone,
              created_by, updated_by, created_at, updated_at, deleted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
            [
              id,
              input.spaceId,
              input.name,
              input.birthDate,
              input.dueDate,
              input.sexForGrowth,
              input.timezone,
              userId,
              userId,
              now,
              now,
            ],
          );
          await setLocalPreference(tx, 'active_child_id', id);
        });
      } catch {
        return err('create_child_failed');
      }
      return ok({ id, name: input.name });
    },

    async setActiveChild(childId) {
      try {
        await setLocalPreference(await getExecutor(), 'active_child_id', childId);
        return ok(undefined);
      } catch {
        return err('create_child_failed');
      }
    },

    async markComplete() {
      try {
        await setLocalPreference(await getExecutor(), 'onboarding_complete', true);
        return ok(undefined);
      } catch {
        return err('unknown');
      }
    },
  };
}
