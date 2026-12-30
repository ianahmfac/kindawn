export type SyncUiState = 'idle' | 'offline' | 'syncing' | 'synced' | 'pending' | 'failed';

export type SyncStatusInput = {
  online?: boolean;
  connected?: boolean;
  connecting?: boolean;
  downloading?: boolean;
  uploading?: boolean;
  lastSyncedAt?: Date | string | null;
  uploadError?: unknown;
  downloadError?: unknown;
  pendingCount?: number;
  unresolvedFailureCount?: number;
};

export type SyncViewState = {
  state: SyncUiState;
  /** i18n key suffix under sync.* */
  messageKey: string;
  pendingCount: number;
  hasFailure: boolean;
  lastSyncedAt: string | null;
  showBanner: boolean;
};

function toIsoString(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  return value;
}

/**
 * Pure mapping from transport state and local queue counters to the five user-visible
 * sync states: offline, syncing, synced, failed, pending. Never hides pending uploads.
 */
export function deriveSyncView(input: SyncStatusInput): SyncViewState {
  const pendingCount = Math.max(0, input.pendingCount ?? 0);
  const unresolvedFailureCount = Math.max(0, input.unresolvedFailureCount ?? 0);
  const hasFailure =
    unresolvedFailureCount > 0 || Boolean(input.uploadError) || Boolean(input.downloadError);
  const lastSyncedAt = toIsoString(input.lastSyncedAt);

  if (hasFailure) {
    return {
      state: 'failed',
      messageKey: 'sync.failed',
      pendingCount,
      hasFailure: true,
      lastSyncedAt,
      showBanner: true,
    };
  }

  if (input.online === false) {
    return {
      state: pendingCount > 0 ? 'pending' : 'offline',
      messageKey: pendingCount > 0 ? 'sync.pending' : 'sync.offline',
      pendingCount,
      hasFailure: false,
      lastSyncedAt,
      showBanner: true,
    };
  }

  if (input.connecting || input.uploading || input.downloading || pendingCount > 0) {
    return {
      state: 'syncing',
      messageKey: 'sync.syncing',
      pendingCount,
      hasFailure: false,
      lastSyncedAt,
      showBanner: true,
    };
  }

  if (input.connected) {
    if (lastSyncedAt) {
      return {
        state: 'synced',
        messageKey: 'sync.synced',
        pendingCount,
        hasFailure: false,
        lastSyncedAt,
        showBanner: false,
      };
    }
    return {
      state: 'syncing',
      messageKey: 'sync.syncing',
      pendingCount,
      hasFailure: false,
      lastSyncedAt: null,
      showBanner: true,
    };
  }

  if (lastSyncedAt) {
    return {
      state: 'offline',
      messageKey: 'sync.offline',
      pendingCount,
      hasFailure: false,
      lastSyncedAt,
      showBanner: true,
    };
  }

  return {
    state: 'idle',
    messageKey: 'sync.offline',
    pendingCount,
    hasFailure: false,
    lastSyncedAt: null,
    showBanner: false,
  };
}

export function nextPendingCount(previous: number, delta: number): number {
  return Math.max(0, previous + delta);
}
