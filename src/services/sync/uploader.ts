import { uuidv7 } from '@/lib/id';

import { diagnostics } from '@/services/diagnostics';

export type UploadEntry = {
  id: string;
  op: string;
  table: string;
  opData?: Record<string, unknown>;
};

export type UploadTransaction = {
  crud: UploadEntry[];
  complete: () => Promise<void>;
};

export type UploadDatabase = {
  getNextCrudTransaction(): Promise<UploadTransaction | null>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
};

export type UploadErrorLike = {
  code?: string | null;
  message?: string | null;
  status?: number | null;
  details?: string | null;
};

export type UploadWriteResult = {
  ids: string[];
  error?: UploadErrorLike | null;
};

export type UploadBackend = {
  upsert(
    table: string,
    row: Record<string, unknown>,
    keyColumn: string,
  ): Promise<UploadWriteResult>;
  update(
    table: string,
    keyColumn: string,
    key: string,
    changes: Record<string, unknown>,
  ): Promise<UploadWriteResult>;
  invalidateCredentials?: () => Promise<void> | void;
  requestMembershipReconciliation?: () => Promise<void> | void;
};

export type FatalSyncFailure = {
  table: string;
  op: string;
  rowId: string | null;
  payloadJson: string;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
};

export type UploaderOptions = {
  now?: () => Date;
  onFatalFailure?: (failure: FatalSyncFailure) => void;
};

type EntryOutcome =
  | { kind: 'success' }
  | { kind: 'fatal'; failure: FatalSyncFailure; reconcile: boolean }
  | { kind: 'retryable'; error: UploadErrorLike; invalidateCredentials: boolean };

const UPLOADABLE_TABLES = new Set([
  'profiles',
  'spaces',
  'children',
  'feedings',
  'pump_sessions',
  'diaper_changes',
  'sleep_sessions',
  'growth_measurements',
  'milestone_achievements',
  'milk_items',
]);

/** Tables whose PowerSync upload identifier is not the Postgres id column. */
const KEY_COLUMN_BY_TABLE: Record<string, string> = {
  profiles: 'user_id',
};

const SENSITIVE_PATTERNS: RegExp[] = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\+?\d[\d\s-]{7,}\d/g,
];

export function keyColumnForTable(table: string): string {
  return KEY_COLUMN_BY_TABLE[table] ?? 'id';
}

export function scrubErrorMessage(message: string | null | undefined): string {
  let value = (message ?? 'upload_failed').slice(0, 240);
  for (const pattern of SENSITIVE_PATTERNS) {
    value = value.replace(pattern, '[redacted]');
  }
  value = value.replace(/\s+/g, ' ').trim();
  return value || 'upload_failed';
}

function scrubErrorCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const trimmed = code.trim();
  return /^[A-Za-z0-9_]{1,60}$/.test(trimmed) ? trimmed : null;
}

export function classifyUploadError(error: UploadErrorLike): {
  retryable: boolean;
  invalidateCredentials: boolean;
} {
  const code = error.code ?? '';
  const status = error.status ?? undefined;
  const message = (error.message ?? '').toLowerCase();

  if (status === 401 || code === 'PGRST301' || code === 'PGRST302' || code === 'PGRST303') {
    return { retryable: true, invalidateCredentials: true };
  }
  if (message.includes('jwt expired') || message.includes('token is expired')) {
    return { retryable: true, invalidateCredentials: true };
  }
  if (status === 408 || status === 429 || (typeof status === 'number' && status >= 500)) {
    return { retryable: true, invalidateCredentials: false };
  }
  if (code.startsWith('22') || code.startsWith('23') || code === '42501') {
    return { retryable: false, invalidateCredentials: false };
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return { retryable: false, invalidateCredentials: false };
  }
  if (code || typeof status === 'number') {
    // Unknown server-side errors are safer to surface than to loop forever.
    return { retryable: false, invalidateCredentials: false };
  }
  return { retryable: true, invalidateCredentials: false };
}

function withoutKey(value: Record<string, unknown>, key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...value };
  delete copy[key];
  return copy;
}

function fatalFailure(
  entry: UploadEntry,
  errorCode: string,
  errorMessage: string,
  now: () => Date,
  reconcile: boolean,
): EntryOutcome {
  return {
    kind: 'fatal',
    reconcile,
    failure: {
      table: entry.table.slice(0, 80),
      op: entry.op.slice(0, 20),
      rowId: entry.id ? entry.id.slice(0, 80) : null,
      payloadJson: JSON.stringify(entry),
      errorCode,
      errorMessage: scrubErrorMessage(errorMessage),
      createdAt: now().toISOString(),
    },
  };
}

async function performEntry(
  entry: UploadEntry,
  backend: UploadBackend,
  now: () => Date,
): Promise<EntryOutcome> {
  const table = entry.table;
  const op = entry.op.toUpperCase();

  if (op === 'DELETE') {
    return fatalFailure(entry, 'unexpected_delete', 'unexpected_delete', now, false);
  }
  if (!UPLOADABLE_TABLES.has(table)) {
    return fatalFailure(entry, 'forbidden_table', 'forbidden_table', now, false);
  }
  if (op !== 'PUT' && op !== 'PATCH') {
    return fatalFailure(entry, 'unsupported_operation', 'unsupported_operation', now, false);
  }

  const keyColumn = keyColumnForTable(table);
  const opData = entry.opData ?? {};
  let result: UploadWriteResult;

  try {
    if (op === 'PUT') {
      let row: Record<string, unknown>;
      if (keyColumn === 'id') {
        row = { ...opData, id: entry.id };
      } else {
        row = withoutKey(opData, 'id');
        row[keyColumn] = row[keyColumn] ?? entry.id;
      }
      result = await backend.upsert(table, row, keyColumn);
    } else {
      let changes = withoutKey(opData, 'id');
      if (keyColumn !== 'id') {
        changes = withoutKey(changes, keyColumn);
      }
      if (Object.keys(changes).length === 0) {
        return { kind: 'success' };
      }
      result = await backend.update(table, keyColumn, entry.id, changes);
    }
  } catch (thrown) {
    const thrownMessage = thrown instanceof Error ? thrown.message : 'network_error';
    const error: UploadErrorLike = { message: thrownMessage };
    const classification = classifyUploadError(error);
    if (classification.retryable) {
      return {
        kind: 'retryable',
        error,
        invalidateCredentials: classification.invalidateCredentials,
      };
    }
    return fatalFailure(entry, 'upload_failed', thrownMessage, now, false);
  }

  if (result.error) {
    const classification = classifyUploadError(result.error);
    if (classification.retryable) {
      return {
        kind: 'retryable',
        error: result.error,
        invalidateCredentials: classification.invalidateCredentials,
      };
    }
    const code = scrubErrorCode(result.error.code) ?? 'upload_rejected';
    return fatalFailure(
      entry,
      code,
      result.error.message ?? code,
      now,
      result.error.code === '42501',
    );
  }

  if (result.ids.length === 0) {
    const resultEmpty = {
      kind: 'fatal' as const,
      reconcile: true,
      failure: {
        table: entry.table.slice(0, 80),
        op: entry.op.slice(0, 20),
        rowId: entry.id ? entry.id.slice(0, 80) : null,
        payloadJson: JSON.stringify(entry),
        errorCode: 'row_not_found_or_forbidden',
        errorMessage: 'row_not_found_or_forbidden',
        createdAt: now().toISOString(),
      },
    };
    return resultEmpty;
  }

  return { kind: 'success' };
}

async function persistFailure(database: UploadDatabase, failure: FatalSyncFailure): Promise<void> {
  await database.execute(
    `INSERT INTO sync_failures (
      id, table_name, op, row_id, payload_json, error_code, error_message, created_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      uuidv7({ now: Date.parse(failure.createdAt) }),
      failure.table,
      failure.op,
      failure.rowId,
      failure.payloadJson,
      failure.errorCode,
      failure.errorMessage,
      failure.createdAt,
    ],
  );
  diagnostics.warn('sync.upload_fatal', {
    status: failure.errorCode,
    kind: 'sync_failure',
  });
}

export type ProcessTransactionResult = {
  fatalFailures: number;
  completed: boolean;
};

export async function processUploadTransaction(
  transaction: UploadTransaction,
  database: UploadDatabase,
  backend: UploadBackend,
  options: UploaderOptions = {},
): Promise<ProcessTransactionResult> {
  const now = options.now ?? (() => new Date());
  let fatalFailures = 0;

  for (const entry of transaction.crud) {
    const outcome = await performEntry(entry, backend, now);

    if (outcome.kind === 'retryable') {
      if (outcome.invalidateCredentials && backend.invalidateCredentials) {
        try {
          await backend.invalidateCredentials();
        } catch {
          // Credential refresh is best effort; the queue must stay retryable.
        }
      }
      const error = new Error(scrubErrorMessage(outcome.error.message));
      error.name = 'RetryableUploadError';
      throw error;
    }

    if (outcome.kind === 'fatal') {
      fatalFailures += 1;
      await persistFailure(database, outcome.failure);
      options.onFatalFailure?.(outcome.failure);
      if (outcome.reconcile && backend.requestMembershipReconciliation) {
        void Promise.resolve(backend.requestMembershipReconciliation()).catch(() => undefined);
      }
    }
  }

  await transaction.complete();
  return { fatalFailures, completed: true };
}

export async function drainUploadQueue(
  database: UploadDatabase,
  backend: UploadBackend,
  options: UploaderOptions & { maxTransactions?: number } = {},
): Promise<{ transactions: number; fatalFailures: number }> {
  let transactions = 0;
  let fatalFailures = 0;
  const max = options.maxTransactions ?? Number.POSITIVE_INFINITY;

  while (transactions < max) {
    const transaction = await database.getNextCrudTransaction();
    if (!transaction) break;
    const result = await processUploadTransaction(transaction, database, backend, options);
    transactions += 1;
    fatalFailures += result.fatalFailures;
  }

  return { transactions, fatalFailures };
}

// ---------------------------------------------------------------------------
// Supabase PostgREST adapter
// ---------------------------------------------------------------------------

type SupabaseResponse = {
  data: Record<string, unknown>[] | null;
  error: UploadErrorLike | null;
  status?: number;
};

type SupabaseSelectBuilder = PromiseLike<SupabaseResponse>;

export type SupabaseUploadClient = {
  from(table: string): {
    upsert(row: Record<string, unknown>): { select(column: string): SupabaseSelectBuilder };
    update(changes: Record<string, unknown>): {
      eq(column: string, value: string): { select(column: string): SupabaseSelectBuilder };
    };
  };
};

export type SupabaseBackendHooks = {
  invalidateCredentials?: () => Promise<void> | void;
  requestMembershipReconciliation?: () => Promise<void> | void;
};

function responseIds(response: SupabaseResponse, keyColumn: string): UploadWriteResult {
  if (response.error) {
    return {
      ids: [],
      error: { ...response.error, status: response.status ?? response.error.status ?? null },
    };
  }
  const data = response.data ?? [];
  const ids = data
    .map((row) => row[keyColumn] ?? row.id)
    .filter(
      (value): value is string | number => typeof value === 'string' || typeof value === 'number',
    )
    .map((value) => String(value));
  return { ids, error: null };
}

/**
 * Adapts the signed-in Supabase client to the uploader's narrow write contract.
 * PUT uses upsert with the table key and asks PostgREST to return that key so RLS
 * zero-row writes are detected; PATCH updates changed columns only.
 */
export function createSupabaseUploadBackend(
  client: SupabaseUploadClient,
  hooks: SupabaseBackendHooks = {},
): UploadBackend {
  return {
    async upsert(table, row, keyColumn) {
      try {
        const response = await client.from(table).upsert(row).select(keyColumn);
        return responseIds(response, keyColumn);
      } catch (error) {
        return {
          ids: [],
          error: { message: error instanceof Error ? error.message : 'network_error' },
        };
      }
    },
    async update(table, keyColumn, key, changes) {
      try {
        const response = await client
          .from(table)
          .update(changes)
          .eq(keyColumn, key)
          .select(keyColumn);
        return responseIds(response, keyColumn);
      } catch (error) {
        return {
          ids: [],
          error: { message: error instanceof Error ? error.message : 'network_error' },
        };
      }
    },
    invalidateCredentials: hooks.invalidateCredentials,
    requestMembershipReconciliation: hooks.requestMembershipReconciliation,
  };
}
