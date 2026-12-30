import { useEffect, useMemo, useState } from 'react';
import { usePowerSync, useQuery, useStatus } from '@powersync/react';

import { setLocalPreference, type LocalSqlExecutor } from '@/db/local-preferences';
import { deriveSyncView, type SyncViewState } from '@/services/sync/status';

import {
  resolveActiveChild,
  type TodayChildRow,
  type TodayDiaperRow,
  type TodayFeedingRow,
  type TodayProfileRow,
  type TodayPumpRow,
  type TodaySleepRow,
} from './today-data';

export type TodayCareData = {
  isLoading: boolean;
  error: Error | null;
  activeChild: TodayChildRow | null;
  children: TodayChildRow[];
  profiles: TodayProfileRow[];
  feedings: TodayFeedingRow[];
  pumpSessions: TodayPumpRow[];
  diaperChanges: TodayDiaperRow[];
  sleepSessions: TodaySleepRow[];
  activeSleep: TodaySleepRow | null;
  syncView: SyncViewState;
  setActiveChild: (childId: string) => Promise<void>;
  retry: () => void;
};

/** Reactive PowerSync reads for Today; local-only active child and upload queue are included. */
export function useTodayCareData(): TodayCareData {
  const powerSync = usePowerSync();
  const status = useStatus();
  const [pendingCount, setPendingCount] = useState(0);

  const childrenQuery = useQuery<TodayChildRow>(
    `SELECT id, space_id, name, birth_date, timezone
     FROM children WHERE deleted_at IS NULL ORDER BY created_at ASC`,
  );
  const preferenceQuery = useQuery<{ value_json: string }>(
    `SELECT value_json FROM local_preferences WHERE key = 'active_child_id' LIMIT 1`,
  );
  const profilesQuery = useQuery<TodayProfileRow>(
    `SELECT user_id, display_name FROM profiles ORDER BY display_name ASC`,
  );
  const failuresQuery = useQuery<{ count: number }>(
    `SELECT COUNT(*) AS count FROM sync_failures WHERE resolved_at IS NULL`,
  );

  const activeChild = useMemo(
    () => resolveActiveChild(childrenQuery.data, preferenceQuery.data[0]?.value_json),
    [childrenQuery.data, preferenceQuery.data],
  );
  const childId = activeChild?.id ?? '';

  const feedingsQuery = useQuery<TodayFeedingRow>(
    `SELECT * FROM feedings WHERE child_id = ? AND deleted_at IS NULL
     ORDER BY started_at DESC LIMIT 100`,
    [childId],
  );
  const pumpQuery = useQuery<TodayPumpRow>(
    `SELECT * FROM pump_sessions WHERE child_id = ? AND deleted_at IS NULL
     ORDER BY started_at DESC LIMIT 100`,
    [childId],
  );
  const diaperQuery = useQuery<TodayDiaperRow>(
    `SELECT * FROM diaper_changes WHERE child_id = ? AND deleted_at IS NULL
     ORDER BY occurred_at DESC LIMIT 100`,
    [childId],
  );
  const sleepQuery = useQuery<TodaySleepRow>(
    `SELECT * FROM sleep_sessions WHERE child_id = ? AND deleted_at IS NULL
     ORDER BY started_at DESC LIMIT 100`,
    [childId],
  );

  useEffect(() => {
    let mounted = true;
    void powerSync
      .getUploadQueueStats()
      .then((stats) => {
        if (mounted) setPendingCount(stats.count);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [powerSync, status.uploading, status.downloading, status.connected, status.lastSyncedAt]);

  const queries = [
    childrenQuery,
    preferenceQuery,
    profilesQuery,
    failuresQuery,
    feedingsQuery,
    pumpQuery,
    diaperQuery,
    sleepQuery,
  ];
  const isLoading =
    childrenQuery.isLoading ||
    preferenceQuery.isLoading ||
    profilesQuery.isLoading ||
    (activeChild !== null &&
      (feedingsQuery.isLoading ||
        pumpQuery.isLoading ||
        diaperQuery.isLoading ||
        sleepQuery.isLoading));
  const error = queries.find((query) => query.error)?.error ?? null;
  const activeSleep = sleepQuery.data.find((row) => row.ended_at === null) ?? null;

  const syncView = deriveSyncView({
    connected: status.connected,
    connecting: status.connecting,
    downloading: status.downloading,
    uploading: status.uploading,
    lastSyncedAt: status.lastSyncedAt ?? null,
    uploadError: status.uploadError,
    downloadError: status.downloadError,
    pendingCount,
    unresolvedFailureCount: Number(failuresQuery.data[0]?.count ?? 0),
  });

  const setActiveChild = async (nextChildId: string) => {
    await setLocalPreference(
      powerSync as unknown as LocalSqlExecutor,
      'active_child_id',
      nextChildId,
    );
  };

  const retry = () => {
    for (const query of queries) {
      void query.refresh?.();
    }
  };

  return {
    isLoading,
    error,
    activeChild,
    children: childrenQuery.data,
    profiles: profilesQuery.data,
    feedings: feedingsQuery.data,
    pumpSessions: pumpQuery.data,
    diaperChanges: diaperQuery.data,
    sleepSessions: sleepQuery.data,
    activeSleep,
    syncView,
    setActiveChild,
    retry,
  };
}
