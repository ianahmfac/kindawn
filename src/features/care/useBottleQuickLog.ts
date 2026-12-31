import { useMemo } from 'react';
import { useQuery } from '@powersync/react';

import { useDatabase } from '@/db/DatabaseProvider';
import { setLocalPreference, type LocalSqlExecutor } from '@/db/local-preferences';
import type { CareSqlExecutor } from '@/db/local-timers';
import {
  createFeeding,
  undoCareMutation,
  type CareMutationError,
  type CareSnapshot,
} from '@/db/mutations/care';
import { resolveBottleDefaults, type BottleDefaults, type BottleType } from '@/domain/care';
import { useSession } from '@/features/auth/SessionProvider';
import { err, ok, type Result } from '@/lib/result';

import { resolveActiveChild, type TodayChildRow } from './today-data';

type PreferenceRow = { key: string; value_json: string };

function parseJson(value: string | undefined): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

export type BottleQuickLogData = {
  isLoading: boolean;
  activeChild: TodayChildRow | null;
  defaults: BottleDefaults;
  saveBottle: (input: {
    type: BottleType;
    volumeMl: number;
  }) => Promise<Result<{ snapshot: CareSnapshot; feedingId: string }, CareMutationError>>;
  undo: (snapshot: CareSnapshot) => Promise<void>;
};

/** Loads the active child and remembered bottle defaults, then saves locally first. */
export function useBottleQuickLog(): BottleQuickLogData {
  const { powerSync } = useDatabase();
  const { session, status } = useSession();
  const childrenQuery = useQuery<TodayChildRow>(
    `SELECT id, space_id, name, birth_date, timezone
     FROM children WHERE deleted_at IS NULL ORDER BY created_at ASC`,
  );
  const preferencesQuery = useQuery<PreferenceRow>(
    `SELECT key, value_json FROM local_preferences
     WHERE key IN ('active_child_id', 'last_bottle_type', 'last_bottle_ml')`,
  );

  const preferenceMap = useMemo(
    () => new Map(preferencesQuery.data.map((row) => [row.key, row.value_json])),
    [preferencesQuery.data],
  );
  const activeChild = resolveActiveChild(childrenQuery.data, preferenceMap.get('active_child_id'));
  const savedType = parseJson(preferenceMap.get('last_bottle_type'));
  const savedMl = parseJson(preferenceMap.get('last_bottle_ml'));
  const defaults = resolveBottleDefaults({
    lastBottleType:
      savedType === 'bottle_breast' || savedType === 'bottle_formula' ? savedType : null,
    lastBottleMl: typeof savedMl === 'number' ? savedMl : null,
  });

  const executor = powerSync as unknown as CareSqlExecutor;
  const localExecutor = powerSync as unknown as LocalSqlExecutor;

  const saveBottle: BottleQuickLogData['saveBottle'] = async (input) => {
    const userId = session?.user.id;
    if (!activeChild || !userId) return err({ code: 'not_found' });
    const result = await createFeeding(executor, {
      spaceId: activeChild.space_id,
      childId: activeChild.id,
      userId,
      feeding: {
        method: input.type,
        startedAt: new Date().toISOString(),
        bottleMl: input.volumeMl,
      },
    });
    if (!result.ok) return result;

    // Remember last-used values after the local log is safely written.
    await setLocalPreference(localExecutor, 'last_bottle_type', input.type).catch(() => undefined);
    await setLocalPreference(localExecutor, 'last_bottle_ml', input.volumeMl).catch(
      () => undefined,
    );
    return ok({
      snapshot: result.value.snapshot,
      feedingId: result.value.row.id,
    });
  };

  return {
    isLoading: status === 'loading' || childrenQuery.isLoading || preferencesQuery.isLoading,
    activeChild,
    defaults,
    saveBottle,
    undo: async (snapshot) => {
      await undoCareMutation(executor, snapshot);
    },
  };
}
