export type PowerSyncCredentialsLike = {
  endpoint: string;
  token: string;
  expiresAt?: Date;
};

export type SyncConnectorDatabase = {
  connect(connector: PowerSyncConnectorLike): Promise<void>;
  disconnect(): Promise<void>;
  disconnectAndClear(options?: { clearLocal?: boolean }): Promise<void>;
};

export type PowerSyncConnectorLike = {
  fetchCredentials: () => Promise<PowerSyncCredentialsLike | null>;
  uploadData: (database: unknown) => Promise<void>;
};

export type SyncLifecycleDeps = {
  database: SyncConnectorDatabase;
  getCredentials: () => Promise<PowerSyncCredentialsLike | null>;
  uploadData: (database: unknown) => Promise<void>;
  /** Extra device cleanup after the local database is cleared (cache, reminders, keys). */
  wipeDeviceData?: () => Promise<void>;
};

export function createPowerSyncConnector(deps: {
  getCredentials: () => Promise<PowerSyncCredentialsLike | null>;
  uploadData: (database: unknown) => Promise<void>;
}): PowerSyncConnectorLike {
  return {
    fetchCredentials: async () => deps.getCredentials(),
    uploadData: async (database) => deps.uploadData(database),
  };
}

/**
 * Owns the sync connection per signed-in session. Sign-out calls disconnectAndClear
 * before any extra wipe so no queued local rows or child data remain on the device.
 */
export function createSyncLifecycle(deps: SyncLifecycleDeps) {
  let connected = false;
  const connector = createPowerSyncConnector({
    getCredentials: deps.getCredentials,
    uploadData: deps.uploadData,
  });

  return {
    isConnected: () => connected,
    async start(): Promise<void> {
      if (connected) return;
      await deps.database.connect(connector);
      connected = true;
    },
    async stop(): Promise<void> {
      if (!connected) {
        await deps.database.disconnect();
        return;
      }
      await deps.database.disconnect();
      connected = false;
    },
    async wipeAndStop(): Promise<void> {
      connected = false;
      await deps.database.disconnectAndClear({ clearLocal: true });
      await deps.wipeDeviceData?.();
    },
  };
}
