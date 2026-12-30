import {
  classifyUploadError,
  createSupabaseUploadBackend,
  drainUploadQueue,
  keyColumnForTable,
  processUploadTransaction,
  scrubErrorMessage,
  type UploadBackend,
  type UploadDatabase,
  type UploadEntry,
  type UploadTransaction,
} from './uploader';

const SPACE_ID = 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa';
const CHILD_ID = 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb';
const FEEDING_ID = 'cccccccc-cccc-7ccc-8ccc-cccccccccccc';
const PROFILE_ID = 'dddddddd-dddd-7ddd-8ddd-dddddddddddd';
const NOW = '2026-12-30T01:02:03.000Z';

type FakeDatabase = UploadDatabase & {
  executed: { sql: string; params: unknown[] | undefined }[];
};

function createFakeDatabase(transactions: UploadTransaction[]): FakeDatabase {
  const queue = [...transactions];
  const executed: { sql: string; params: unknown[] | undefined }[] = [];
  return {
    executed,
    getNextCrudTransaction: jest.fn(async () => queue.shift() ?? null),
    execute: jest.fn(async (sql: string, params?: unknown[]) => {
      executed.push({ sql, params });
      return { rows: [] };
    }),
  };
}

function createTransaction(crud: UploadEntry[]): UploadTransaction & { complete: jest.Mock } {
  return { crud, complete: jest.fn(async () => undefined) };
}

function createBackend(overrides: Partial<UploadBackend> = {}): UploadBackend & {
  upsert: jest.Mock;
  update: jest.Mock;
  invalidateCredentials: jest.Mock;
  requestMembershipReconciliation: jest.Mock;
} {
  const upsert = jest.fn(async () => ({ ids: ['returned-id'], error: null }));
  const update = jest.fn(async () => ({ ids: ['returned-id'], error: null }));
  return {
    upsert,
    update,
    invalidateCredentials: jest.fn(async () => undefined),
    requestMembershipReconciliation: jest.fn(async () => undefined),
    ...overrides,
  } as UploadBackend & {
    upsert: jest.Mock;
    update: jest.Mock;
    invalidateCredentials: jest.Mock;
    requestMembershipReconciliation: jest.Mock;
  };
}

const feedingEntry: UploadEntry = {
  id: FEEDING_ID,
  op: 'PUT',
  table: 'feedings',
  opData: {
    space_id: SPACE_ID,
    child_id: CHILD_ID,
    method: 'bottle_formula',
    started_at: '2026-12-30T01:00:00.000Z',
    bottle_ml: 120,
  },
};

describe('sync uploader', () => {
  it('upserts PUT rows with id and completes the transaction', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend({
      upsert: jest.fn(async () => ({ ids: [FEEDING_ID], error: null })),
    });
    const transaction = createTransaction([feedingEntry]);

    const result = await processUploadTransaction(transaction, database, backend, {
      now: () => new Date(NOW),
    });

    expect(result).toEqual({ fatalFailures: 0, completed: true });
    expect(backend.upsert).toHaveBeenCalledWith(
      'feedings',
      { ...feedingEntry.opData, id: FEEDING_ID },
      'id',
    );
    expect(transaction.complete).toHaveBeenCalledTimes(1);
    expect(database.executed).toHaveLength(0);
  });

  it('uses user_id as the profiles key and strips the synthetic id column', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend({
      upsert: jest.fn(async () => ({ ids: [PROFILE_ID], error: null })),
      update: jest.fn(async () => ({ ids: [PROFILE_ID], error: null })),
    });
    const transaction = createTransaction([
      {
        id: PROFILE_ID,
        op: 'PUT',
        table: 'profiles',
        opData: { user_id: PROFILE_ID, display_name: 'Ibu Siti', id: PROFILE_ID },
      },
      {
        id: PROFILE_ID,
        op: 'PATCH',
        table: 'profiles',
        opData: { display_name: 'Ibu Siti Baru', updated_at: '2026-12-30T01:02:03.000Z' },
      },
    ]);

    await processUploadTransaction(transaction, database, backend);

    expect(keyColumnForTable('profiles')).toBe('user_id');
    expect(backend.upsert).toHaveBeenCalledWith(
      'profiles',
      { user_id: PROFILE_ID, display_name: 'Ibu Siti' },
      'user_id',
    );
    expect(backend.update).toHaveBeenCalledWith('profiles', 'user_id', PROFILE_ID, {
      display_name: 'Ibu Siti Baru',
      updated_at: '2026-12-30T01:02:03.000Z',
    });
    expect(transaction.complete).toHaveBeenCalledTimes(1);
  });

  it('sends only changed columns on PATCH and rejects zero-row updates as fatal', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend({
      update: jest.fn(async () => ({ ids: [], error: null })),
    });
    const transaction = createTransaction([
      {
        id: FEEDING_ID,
        op: 'PATCH',
        table: 'feedings',
        opData: { note: 'diperbarui', updated_at: NOW },
      },
    ]);

    const result = await processUploadTransaction(transaction, database, backend, {
      now: () => new Date(NOW),
    });

    expect(backend.update).toHaveBeenCalledWith('feedings', 'id', FEEDING_ID, {
      note: 'diperbarui',
      updated_at: NOW,
    });
    expect(result.fatalFailures).toBe(1);
    expect(transaction.complete).toHaveBeenCalledTimes(1);
    expect(backend.requestMembershipReconciliation).toHaveBeenCalled();
    const failureInsert = database.executed[0];
    expect(failureInsert.sql).toContain('INSERT INTO sync_failures');
    expect(failureInsert.params).toEqual(
      expect.arrayContaining([
        'feedings',
        'PATCH',
        FEEDING_ID,
        expect.stringContaining('diperbarui'),
        'row_not_found_or_forbidden',
        'row_not_found_or_forbidden',
        NOW,
      ]),
    );
  });

  it('persists fatal Postgres errors, records 42501 reconciliation, and continues the transaction', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend({
      upsert: jest
        .fn()
        .mockResolvedValueOnce({
          ids: [],
          error: {
            code: '23514',
            message:
              "new row for relation feedings violates check constraint 'feedings_bottle_shape'",
          },
        })
        .mockResolvedValueOnce({ ids: [FEEDING_ID], error: null }),
    });
    const transaction = createTransaction([
      feedingEntry,
      { ...feedingEntry, id: 'eeeeeeee-eeee-7eee-8eee-eeeeeeeeeeee' },
    ]);

    const result = await processUploadTransaction(transaction, database, backend, {
      now: () => new Date(NOW),
    });

    expect(result).toEqual({ fatalFailures: 1, completed: true });
    expect(transaction.complete).toHaveBeenCalledTimes(1);
    expect(backend.upsert).toHaveBeenCalledTimes(2);
    expect(backend.requestMembershipReconciliation).not.toHaveBeenCalled();
    expect(database.executed[0].params).toEqual(
      expect.arrayContaining(['feedings', 'PUT', FEEDING_ID, '23514', NOW]),
    );

    const rlsDatabase = createFakeDatabase([]);
    const rlsBackend = createBackend({
      update: jest.fn(async () => ({
        ids: [],
        error: { code: '42501', message: 'permission denied' },
      })),
    });
    const rlsTransaction = createTransaction([
      { id: FEEDING_ID, op: 'PATCH', table: 'feedings', opData: { note: 'x' } },
    ]);
    await processUploadTransaction(rlsTransaction, rlsDatabase, rlsBackend, {
      now: () => new Date(NOW),
    });
    expect(rlsBackend.requestMembershipReconciliation).toHaveBeenCalled();
    expect(rlsDatabase.executed[0].params).toEqual(
      expect.arrayContaining(['feedings', 'PATCH', FEEDING_ID, '42501']),
    );
  });

  it('records DELETE as unexpected_delete and forbids server-managed tables', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend();
    const transaction = createTransaction([
      { id: FEEDING_ID, op: 'DELETE', table: 'feedings' },
      {
        id: 'ffffffff-ffff-7fff-8fff-ffffffffffff',
        op: 'PUT',
        table: 'space_members',
        opData: { space_id: SPACE_ID },
      },
    ]);

    const result = await processUploadTransaction(transaction, database, backend, {
      now: () => new Date(NOW),
    });

    expect(result).toEqual({ fatalFailures: 2, completed: true });
    expect(backend.upsert).not.toHaveBeenCalled();
    expect(backend.update).not.toHaveBeenCalled();
    expect(database.executed).toHaveLength(2);
    expect(database.executed[0].params).toEqual(
      expect.arrayContaining(['feedings', 'DELETE', FEEDING_ID, 'unexpected_delete']),
    );
    expect(database.executed[1].params).toEqual(
      expect.arrayContaining(['space_members', 'PUT', 'forbidden_table']),
    );
    expect(transaction.complete).toHaveBeenCalledTimes(1);
  });

  it('throws and keeps the queue intact on retryable network and server errors', async () => {
    const database = createFakeDatabase([]);
    const networkBackend = createBackend({
      upsert: jest.fn(async () => {
        throw new TypeError('Network request failed');
      }),
    });
    const networkTransaction = createTransaction([feedingEntry]);

    await expect(
      processUploadTransaction(networkTransaction, database, networkBackend),
    ).rejects.toThrow('Network request failed');
    expect(networkTransaction.complete).not.toHaveBeenCalled();
    expect(database.executed).toHaveLength(0);
    expect(networkBackend.invalidateCredentials).not.toHaveBeenCalled();

    const serverBackend = createBackend({
      upsert: jest.fn(async () => ({
        ids: [],
        error: { code: 'PGRST000', message: 'upstream unavailable', status: 503 },
      })),
    });
    const serverTransaction = createTransaction([feedingEntry]);
    await expect(
      processUploadTransaction(serverTransaction, database, serverBackend),
    ).rejects.toThrow('upstream unavailable');
    expect(serverTransaction.complete).not.toHaveBeenCalled();
  });

  it('invalidates credentials and retries expired token errors', async () => {
    const database = createFakeDatabase([]);
    const backend = createBackend({
      upsert: jest.fn(async () => ({
        ids: [],
        error: { code: 'PGRST301', message: 'JWT expired', status: 401 },
      })),
    });
    const transaction = createTransaction([feedingEntry]);

    await expect(processUploadTransaction(transaction, database, backend)).rejects.toThrow(
      'JWT expired',
    );
    expect(backend.invalidateCredentials).toHaveBeenCalledTimes(1);
    expect(transaction.complete).not.toHaveBeenCalled();
    expect(database.executed).toHaveLength(0);
  });

  it('drains transactions sequentially until the queue is empty', async () => {
    const database = createFakeDatabase([
      createTransaction([feedingEntry]),
      createTransaction([feedingEntry]),
    ]);
    const backend = createBackend({
      upsert: jest.fn(async () => ({ ids: [FEEDING_ID], error: null })),
    });

    const result = await drainUploadQueue(database, backend);

    expect(result).toEqual({ transactions: 2, fatalFailures: 0 });
    expect(backend.upsert).toHaveBeenCalledTimes(2);
  });

  it('scrubs identifiers from stored error messages and classifies errors', () => {
    expect(
      scrubErrorMessage(
        'duplicate key for siti@example.test id 12345678-1234-7123-8123-1234567890ab',
      ),
    ).toBe('duplicate key for [redacted] id [redacted]');
    expect(scrubErrorMessage('  ')).toBe('upload_failed');

    expect(classifyUploadError({ code: '23514' })).toEqual({
      retryable: false,
      invalidateCredentials: false,
    });
    expect(classifyUploadError({ code: '42501' })).toEqual({
      retryable: false,
      invalidateCredentials: false,
    });
    expect(classifyUploadError({ status: 429 })).toEqual({
      retryable: true,
      invalidateCredentials: false,
    });
    expect(classifyUploadError({ status: 401 })).toEqual({
      retryable: true,
      invalidateCredentials: true,
    });
    expect(classifyUploadError({ message: 'Network request failed' })).toEqual({
      retryable: true,
      invalidateCredentials: false,
    });
  });

  it('adapts a Supabase client, requesting returned keys for PUT and PATCH', async () => {
    const upsertSelect = jest.fn(async () => ({ data: [{ id: FEEDING_ID }], error: null }));
    const updateSelect = jest.fn(async () => ({ data: [{ id: FEEDING_ID }], error: null }));
    const eq = jest.fn(() => ({ select: updateSelect }));
    const update = jest.fn(() => ({ eq }));
    const supabase = {
      from: jest.fn(() => ({
        upsert: jest.fn(() => ({ select: upsertSelect })),
        update,
      })),
    };
    const hooks = {
      invalidateCredentials: jest.fn(),
      requestMembershipReconciliation: jest.fn(),
    };
    const backend = createSupabaseUploadBackend(supabase, hooks);

    const putResult = await backend.upsert('feedings', { id: FEEDING_ID }, 'id');
    expect(putResult).toEqual({ ids: [FEEDING_ID], error: null });
    expect(upsertSelect).toHaveBeenCalledWith('id');

    const patchResult = await backend.update('feedings', 'id', FEEDING_ID, { note: 'x' });
    expect(patchResult).toEqual({ ids: [FEEDING_ID], error: null });
    expect(update).toHaveBeenCalledWith({ note: 'x' });
    expect(eq).toHaveBeenCalledWith('id', FEEDING_ID);
    expect(updateSelect).toHaveBeenCalledWith('id');
    expect(backend.invalidateCredentials).toBe(hooks.invalidateCredentials);

    const failing = createSupabaseUploadBackend({
      from: () => ({
        upsert: () => ({
          select: async () => ({
            data: null,
            error: { code: '42501', message: 'permission denied' },
            status: 403,
          }),
        }),
        update: () => ({ eq: () => ({ select: async () => ({ data: null, error: null }) }) }),
      }),
    });
    expect(await failing.upsert('feedings', { id: FEEDING_ID }, 'id')).toEqual({
      ids: [],
      error: { code: '42501', message: 'permission denied', status: 403 },
    });
  });
});
