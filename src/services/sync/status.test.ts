import { createSyncLifecycle } from './lifecycle';
import { deriveSyncView, nextPendingCount } from './status';

describe('sync status mapping', () => {
  const lastSyncedAt = new Date('2026-12-30T01:00:00.000Z');

  it('reports offline when the device has no network even with queued writes', () => {
    expect(deriveSyncView({ online: false }).state).toBe('offline');
    expect(deriveSyncView({ online: false, pendingCount: 0 })).toMatchObject({
      state: 'offline',
      messageKey: 'sync.offline',
      showBanner: true,
    });
    expect(deriveSyncView({ online: false, pendingCount: 3 })).toMatchObject({
      state: 'pending',
      messageKey: 'sync.pending',
      pendingCount: 3,
      showBanner: true,
    });
  });

  it('reports failed for upload, download, or persisted sync failures', () => {
    expect(deriveSyncView({ uploadError: new Error('nope') })).toMatchObject({
      state: 'failed',
      hasFailure: true,
      showBanner: true,
    });
    expect(deriveSyncView({ unresolvedFailureCount: 1, connected: true })).toMatchObject({
      state: 'failed',
      hasFailure: true,
    });
    expect(deriveSyncView({ downloadError: 'timeout' }).state).toBe('failed');
  });

  it('reports syncing while connecting, transferring, or flushing pending writes', () => {
    expect(deriveSyncView({ connecting: true }).state).toBe('syncing');
    expect(deriveSyncView({ uploading: true }).state).toBe('syncing');
    expect(deriveSyncView({ downloading: true }).state).toBe('syncing');
    expect(deriveSyncView({ connected: true, pendingCount: 2 }).state).toBe('syncing');
    expect(deriveSyncView({ connected: true })).toMatchObject({
      state: 'syncing',
      showBanner: true,
      lastSyncedAt: null,
    });
  });

  it('reports synced quietly after a completed sync and idle before any session', () => {
    expect(deriveSyncView({ connected: true, lastSyncedAt, pendingCount: 0 })).toEqual({
      state: 'synced',
      messageKey: 'sync.synced',
      pendingCount: 0,
      hasFailure: false,
      lastSyncedAt: '2026-12-30T01:00:00.000Z',
      showBanner: false,
    });
    expect(deriveSyncView({})).toMatchObject({
      state: 'idle',
      showBanner: false,
    });
    expect(deriveSyncView({ lastSyncedAt: '2026-12-30T01:00:00.000Z' })).toMatchObject({
      state: 'offline',
      showBanner: true,
    });
    expect(deriveSyncView({ connected: true, lastSyncedAt: 'not-a-real-date' })).toBeTruthy();
    expect(nextPendingCount(0, -1)).toBe(0);
    expect(nextPendingCount(2, 1)).toBe(3);
  });
});

describe('sync lifecycle', () => {
  it('connects once, disconnects, and wipes local data on sign-out', async () => {
    const database = {
      connect: jest.fn(async (_connector: unknown) => undefined),
      disconnect: jest.fn(async () => undefined),
      disconnectAndClear: jest.fn(async (_options?: { clearLocal?: boolean }) => undefined),
    };
    const wipeDeviceData = jest.fn(async () => undefined);
    const getCredentials = jest.fn(async () => ({
      endpoint: 'https://sync.example.test',
      token: 'token-1',
    }));
    const uploadData = jest.fn(async () => undefined);
    const lifecycle = createSyncLifecycle({
      database,
      getCredentials,
      uploadData,
      wipeDeviceData,
    });

    await lifecycle.start();
    await lifecycle.start();
    expect(database.connect).toHaveBeenCalledTimes(1);
    expect(lifecycle.isConnected()).toBe(true);

    const connector = database.connect.mock.calls[0][0] as unknown as {
      fetchCredentials: () => Promise<unknown>;
      uploadData: (db: unknown) => Promise<void>;
    };
    expect(await connector.fetchCredentials()).toEqual({
      endpoint: 'https://sync.example.test',
      token: 'token-1',
    });
    await connector.uploadData('db');
    expect(uploadData).toHaveBeenCalledWith('db');

    await lifecycle.stop();
    expect(database.disconnect).toHaveBeenCalledTimes(1);
    expect(lifecycle.isConnected()).toBe(false);

    await lifecycle.start();
    await lifecycle.wipeAndStop();
    expect(database.disconnectAndClear).toHaveBeenCalledWith({ clearLocal: true });
    expect(wipeDeviceData).toHaveBeenCalledTimes(1);
    expect(lifecycle.isConnected()).toBe(false);
  });
});
