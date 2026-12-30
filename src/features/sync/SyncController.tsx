import { useEffect, useRef } from 'react';

import { useDatabase } from '@/db/DatabaseProvider';
import { useSession } from '@/features/auth/SessionProvider';
import { createSyncLifecycle, type SyncConnectorDatabase } from '@/services/sync/lifecycle';
import type { UploadDatabase } from '@/services/sync/uploader';

/**
 * Connects PowerSync whenever a session is active and disconnects on sign-out.
 * The uploader uses the same Supabase session; no child data is logged.
 */
export function SyncController() {
  const { status, session } = useSession();
  const database = useDatabase();
  const lifecycleRef = useRef<ReturnType<typeof createSyncLifecycle> | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (status !== 'signedIn' || !session) {
      const current = lifecycleRef.current;
      lifecycleRef.current = null;
      if (current) void current.stop().catch(() => undefined);
      return;
    }

    void (async () => {
      const { getSupabaseClient } = await import('@/services/supabase');
      const { createSupabaseUploadBackend, drainUploadQueue } =
        await import('@/services/sync/uploader');
      const client = getSupabaseClient();
      if (!client || cancelled) return;

      const backend = createSupabaseUploadBackend(
        client as unknown as Parameters<typeof createSupabaseUploadBackend>[0],
        {
          invalidateCredentials: async () => {
            await client.auth.refreshSession().catch(() => undefined);
          },
          requestMembershipReconciliation: async () => {
            // Reconciliation arrives with the membership RPCs; failures stay visible in sync_failures.
          },
        },
      );

      const endpoint = process.env.EXPO_PUBLIC_POWERSYNC_URL?.trim() ?? '';
      const lifecycle = createSyncLifecycle({
        database: database.powerSync as unknown as SyncConnectorDatabase,
        getCredentials: async () => {
          if (!endpoint) return null;
          try {
            const { data } = await client.auth.getSession();
            const token = data.session?.access_token;
            return token ? { endpoint, token } : null;
          } catch {
            return null;
          }
        },
        uploadData: async (powerSync) => {
          await drainUploadQueue(powerSync as UploadDatabase, backend);
        },
      });

      lifecycleRef.current = lifecycle;
      await lifecycle.start().catch(() => undefined);
    })();

    return () => {
      cancelled = true;
      const current = lifecycleRef.current;
      lifecycleRef.current = null;
      if (current) void current.stop().catch(() => undefined);
    };
  }, [status, session, database]);

  return null;
}
