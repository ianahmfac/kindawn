import {
  validateDiaperInput,
  validateFeedingInput,
  validatePumpInput,
  validateSleepInput,
  type CareErrorCode,
  type CareValidationOptions,
  type DiaperInput,
  type FeedingInput,
  type NormalizedDiaper,
  type NormalizedFeeding,
  type NormalizedPump,
  type NormalizedSleep,
  type PumpInput,
  type SleepInput,
} from '@/domain/care';
import { uuidv7 } from '@/lib/id';
import { err, ok, type Result } from '@/lib/result';

import type { CareSqlExecutor, CareSqlTransaction } from '../local-timers';

export type CareTable = 'feedings' | 'pump_sessions' | 'diaper_changes' | 'sleep_sessions';

export type CareRow = Record<string, unknown> & { id: string };

export type CareSnapshot = {
  table: CareTable;
  id: string;
  userId: string;
  previous: CareRow | null;
  current: CareRow | null;
};

export type CareMutationErrorCode =
  'validation_failed' | 'not_found' | 'invalid_timestamp' | 'active_sleep_exists';

export type CareMutationError = {
  code: CareMutationErrorCode;
  field?: string;
  validationCode?: CareErrorCode;
};

export type CareMutationOptions = {
  now?: Date | string | number;
  generateId?: () => string;
  maxFutureSkewMs?: number;
};

export type CareMutationResult = {
  snapshot: CareSnapshot;
  row: CareRow;
};

export type CreateFeedingInput = {
  spaceId: string;
  childId: string;
  userId: string;
  feeding: FeedingInput;
};

export type UpdateFeedingInput = {
  id: string;
  userId: string;
  feeding: FeedingInput;
};

export type SoftDeleteInput = {
  id: string;
  userId: string;
};

export type CreatePumpInput = {
  spaceId: string;
  childId: string;
  userId: string;
  pump: PumpInput;
};

export type UpdatePumpInput = {
  id: string;
  userId: string;
  pump: PumpInput;
};

export type CreateDiaperInput = {
  spaceId: string;
  childId: string;
  userId: string;
  diaper: DiaperInput;
};

export type UpdateDiaperInput = {
  id: string;
  userId: string;
  diaper: DiaperInput;
};

export type CreateSleepInput = {
  spaceId: string;
  childId: string;
  userId: string;
  sleep: SleepInput;
};

export type UpdateSleepInput = {
  id: string;
  userId: string;
  sleep: SleepInput;
};

type Clock = { nowMs: number; iso: string };

function resolveClock(options: CareMutationOptions): Result<Clock, CareMutationError> {
  const candidate = options.now ?? Date.now();
  const nowMs =
    candidate instanceof Date
      ? candidate.getTime()
      : typeof candidate === 'number'
        ? candidate
        : Date.parse(candidate);
  if (!Number.isFinite(nowMs)) {
    return err({ code: 'invalid_timestamp' });
  }
  return ok({ nowMs, iso: new Date(nowMs).toISOString() });
}

function nextId(clock: Clock, options: CareMutationOptions): string {
  return options.generateId?.() ?? uuidv7({ now: clock.nowMs });
}

function validationOptions(clock: Clock, options: CareMutationOptions): CareValidationOptions {
  return { now: clock.nowMs, maxFutureSkewMs: options.maxFutureSkewMs };
}

function mapValidationError(error: {
  field: string;
  code: CareErrorCode;
}): Result<never, CareMutationError> {
  return err({ code: 'validation_failed', field: error.field, validationCode: error.code });
}

async function selectRowById(
  executor: CareSqlTransaction,
  table: CareTable,
  id: string,
): Promise<CareRow | null> {
  const rows = await executor.getAll<CareRow>(`SELECT * FROM ${table} WHERE id = ? LIMIT 1`, [id]);
  return rows[0] ?? null;
}

async function selectActiveRowById(
  executor: CareSqlTransaction,
  table: CareTable,
  id: string,
): Promise<CareRow | null> {
  const rows = await executor.getAll<CareRow>(
    `SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return rows[0] ?? null;
}

function toSnapshot(
  table: CareTable,
  id: string,
  userId: string,
  previous: CareRow | null,
  current: CareRow | null,
): CareSnapshot {
  return { table, id, userId, previous, current };
}

// ---------------------------------------------------------------------------
// Feedings
// ---------------------------------------------------------------------------

function feedingColumns(value: NormalizedFeeding) {
  return {
    method: value.method,
    started_at: value.startedAt,
    ended_at: value.endedAt,
    left_seconds: value.leftSeconds,
    right_seconds: value.rightSeconds,
    bottle_ml: value.bottleMl,
    milk_item_id: value.milkItemId,
    note: value.note,
  };
}

export async function createFeeding(
  executor: CareSqlExecutor,
  input: CreateFeedingInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateFeedingInput(input.feeding, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);

  const id = nextId(clock.value, options);
  const columns = feedingColumns(validated.value);
  const row: CareRow = {
    id,
    space_id: input.spaceId,
    child_id: input.childId,
    ...columns,
    created_by: input.userId,
    updated_by: input.userId,
    created_at: clock.value.iso,
    updated_at: clock.value.iso,
    deleted_at: null,
  };

  await executor.execute(
    `INSERT INTO feedings (
      id, space_id, child_id, method, started_at, ended_at,
      left_seconds, right_seconds, bottle_ml, milk_item_id, note,
      created_by, updated_by, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      input.spaceId,
      input.childId,
      columns.method,
      columns.started_at,
      columns.ended_at,
      columns.left_seconds,
      columns.right_seconds,
      columns.bottle_ml,
      columns.milk_item_id,
      columns.note,
      input.userId,
      input.userId,
      clock.value.iso,
      clock.value.iso,
    ],
  );

  return ok({ snapshot: toSnapshot('feedings', id, input.userId, null, row), row });
}

export async function updateFeeding(
  executor: CareSqlExecutor,
  input: UpdateFeedingInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateFeedingInput(input.feeding, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);
  const columns = feedingColumns(validated.value);

  return executor.writeTransaction(async (tx) => {
    const previous = await selectActiveRowById(tx, 'feedings', input.id);
    if (!previous) return err({ code: 'not_found' });

    const row: CareRow = {
      ...previous,
      ...columns,
      updated_by: input.userId,
      updated_at: clock.value.iso,
    };
    await tx.execute(
      `UPDATE feedings SET
        method = ?, started_at = ?, ended_at = ?, left_seconds = ?, right_seconds = ?,
        bottle_ml = ?, milk_item_id = ?, note = ?, updated_by = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        columns.method,
        columns.started_at,
        columns.ended_at,
        columns.left_seconds,
        columns.right_seconds,
        columns.bottle_ml,
        columns.milk_item_id,
        columns.note,
        input.userId,
        clock.value.iso,
        input.id,
      ],
    );
    return ok({
      snapshot: toSnapshot('feedings', input.id, input.userId, previous, row),
      row,
    });
  });
}

export async function softDeleteFeeding(
  executor: CareSqlExecutor,
  input: SoftDeleteInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  return softDeleteRow(executor, 'feedings', input, options);
}

// ---------------------------------------------------------------------------
// Pump sessions
// ---------------------------------------------------------------------------

function pumpColumns(value: NormalizedPump) {
  return {
    started_at: value.startedAt,
    ended_at: value.endedAt,
    left_ml: value.leftMl,
    right_ml: value.rightMl,
    note: value.note,
  };
}

export async function createPumpSession(
  executor: CareSqlExecutor,
  input: CreatePumpInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validatePumpInput(input.pump, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);

  const id = nextId(clock.value, options);
  const columns = pumpColumns(validated.value);
  const row: CareRow = {
    id,
    space_id: input.spaceId,
    child_id: input.childId,
    ...columns,
    created_by: input.userId,
    updated_by: input.userId,
    created_at: clock.value.iso,
    updated_at: clock.value.iso,
    deleted_at: null,
  };

  await executor.execute(
    `INSERT INTO pump_sessions (
      id, space_id, child_id, started_at, ended_at, left_ml, right_ml, note,
      created_by, updated_by, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      input.spaceId,
      input.childId,
      columns.started_at,
      columns.ended_at,
      columns.left_ml,
      columns.right_ml,
      columns.note,
      input.userId,
      input.userId,
      clock.value.iso,
      clock.value.iso,
    ],
  );
  return ok({ snapshot: toSnapshot('pump_sessions', id, input.userId, null, row), row });
}

export async function updatePumpSession(
  executor: CareSqlExecutor,
  input: UpdatePumpInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validatePumpInput(input.pump, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);
  const columns = pumpColumns(validated.value);

  return executor.writeTransaction(async (tx) => {
    const previous = await selectActiveRowById(tx, 'pump_sessions', input.id);
    if (!previous) return err({ code: 'not_found' });
    const row: CareRow = {
      ...previous,
      ...columns,
      updated_by: input.userId,
      updated_at: clock.value.iso,
    };
    await tx.execute(
      `UPDATE pump_sessions SET
        started_at = ?, ended_at = ?, left_ml = ?, right_ml = ?, note = ?,
        updated_by = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [
        columns.started_at,
        columns.ended_at,
        columns.left_ml,
        columns.right_ml,
        columns.note,
        input.userId,
        clock.value.iso,
        input.id,
      ],
    );
    return ok({
      snapshot: toSnapshot('pump_sessions', input.id, input.userId, previous, row),
      row,
    });
  });
}

export async function softDeletePumpSession(
  executor: CareSqlExecutor,
  input: SoftDeleteInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  return softDeleteRow(executor, 'pump_sessions', input, options);
}

// ---------------------------------------------------------------------------
// Diaper changes
// ---------------------------------------------------------------------------

function diaperColumns(value: NormalizedDiaper) {
  return {
    occurred_at: value.occurredAt,
    kind: value.kind,
    note: value.note,
  };
}

export async function createDiaperChange(
  executor: CareSqlExecutor,
  input: CreateDiaperInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateDiaperInput(input.diaper, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);

  const id = nextId(clock.value, options);
  const columns = diaperColumns(validated.value);
  const row: CareRow = {
    id,
    space_id: input.spaceId,
    child_id: input.childId,
    ...columns,
    created_by: input.userId,
    updated_by: input.userId,
    created_at: clock.value.iso,
    updated_at: clock.value.iso,
    deleted_at: null,
  };

  await executor.execute(
    `INSERT INTO diaper_changes (
      id, space_id, child_id, occurred_at, kind, note,
      created_by, updated_by, created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      input.spaceId,
      input.childId,
      columns.occurred_at,
      columns.kind,
      columns.note,
      input.userId,
      input.userId,
      clock.value.iso,
      clock.value.iso,
    ],
  );
  return ok({ snapshot: toSnapshot('diaper_changes', id, input.userId, null, row), row });
}

export async function updateDiaperChange(
  executor: CareSqlExecutor,
  input: UpdateDiaperInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateDiaperInput(input.diaper, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);
  const columns = diaperColumns(validated.value);

  return executor.writeTransaction(async (tx) => {
    const previous = await selectActiveRowById(tx, 'diaper_changes', input.id);
    if (!previous) return err({ code: 'not_found' });
    const row: CareRow = {
      ...previous,
      ...columns,
      updated_by: input.userId,
      updated_at: clock.value.iso,
    };
    await tx.execute(
      `UPDATE diaper_changes SET
        occurred_at = ?, kind = ?, note = ?, updated_by = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [columns.occurred_at, columns.kind, columns.note, input.userId, clock.value.iso, input.id],
    );
    return ok({
      snapshot: toSnapshot('diaper_changes', input.id, input.userId, previous, row),
      row,
    });
  });
}

export async function softDeleteDiaperChange(
  executor: CareSqlExecutor,
  input: SoftDeleteInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  return softDeleteRow(executor, 'diaper_changes', input, options);
}

// ---------------------------------------------------------------------------
// Sleep sessions
// ---------------------------------------------------------------------------

function sleepColumns(value: NormalizedSleep) {
  return {
    started_at: value.startedAt,
    ended_at: value.endedAt,
    note: value.note,
  };
}

async function hasAnotherActiveSleep(
  executor: CareSqlTransaction,
  childId: string,
  excludeId?: string,
): Promise<boolean> {
  const rows = excludeId
    ? await executor.getAll<{ id: string }>(
        `SELECT id FROM sleep_sessions
         WHERE child_id = ? AND ended_at IS NULL AND deleted_at IS NULL AND id <> ? LIMIT 1`,
        [childId, excludeId],
      )
    : await executor.getAll<{ id: string }>(
        `SELECT id FROM sleep_sessions
         WHERE child_id = ? AND ended_at IS NULL AND deleted_at IS NULL LIMIT 1`,
        [childId],
      );
  return rows.length > 0;
}

export async function createSleepSession(
  executor: CareSqlExecutor,
  input: CreateSleepInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateSleepInput(input.sleep, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);
  const columns = sleepColumns(validated.value);

  return executor.writeTransaction(async (tx) => {
    if (columns.ended_at === null && (await hasAnotherActiveSleep(tx, input.childId))) {
      return err({ code: 'active_sleep_exists' });
    }

    const id = nextId(clock.value, options);
    const row: CareRow = {
      id,
      space_id: input.spaceId,
      child_id: input.childId,
      ...columns,
      created_by: input.userId,
      updated_by: input.userId,
      created_at: clock.value.iso,
      updated_at: clock.value.iso,
      deleted_at: null,
    };

    await tx.execute(
      `INSERT INTO sleep_sessions (
        id, space_id, child_id, started_at, ended_at, note,
        created_by, updated_by, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        id,
        input.spaceId,
        input.childId,
        columns.started_at,
        columns.ended_at,
        columns.note,
        input.userId,
        input.userId,
        clock.value.iso,
        clock.value.iso,
      ],
    );
    return ok({ snapshot: toSnapshot('sleep_sessions', id, input.userId, null, row), row });
  });
}

export async function updateSleepSession(
  executor: CareSqlExecutor,
  input: UpdateSleepInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;
  const validated = validateSleepInput(input.sleep, validationOptions(clock.value, options));
  if (!validated.ok) return mapValidationError(validated.error);
  const columns = sleepColumns(validated.value);

  return executor.writeTransaction(async (tx) => {
    const previous = await selectActiveRowById(tx, 'sleep_sessions', input.id);
    if (!previous) return err({ code: 'not_found' });
    if (
      columns.ended_at === null &&
      (await hasAnotherActiveSleep(tx, String(previous.child_id), input.id))
    ) {
      return err({ code: 'active_sleep_exists' });
    }

    const row: CareRow = {
      ...previous,
      ...columns,
      updated_by: input.userId,
      updated_at: clock.value.iso,
    };
    await tx.execute(
      `UPDATE sleep_sessions SET
        started_at = ?, ended_at = ?, note = ?, updated_by = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [columns.started_at, columns.ended_at, columns.note, input.userId, clock.value.iso, input.id],
    );
    return ok({
      snapshot: toSnapshot('sleep_sessions', input.id, input.userId, previous, row),
      row,
    });
  });
}

export async function softDeleteSleepSession(
  executor: CareSqlExecutor,
  input: SoftDeleteInput,
  options: CareMutationOptions = {},
): Promise<Result<CareMutationResult, CareMutationError>> {
  return softDeleteRow(executor, 'sleep_sessions', input, options);
}

// ---------------------------------------------------------------------------
// Soft delete and snapshot undo
// ---------------------------------------------------------------------------

async function softDeleteRow(
  executor: CareSqlExecutor,
  table: CareTable,
  input: SoftDeleteInput,
  options: CareMutationOptions,
): Promise<Result<CareMutationResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;

  return executor.writeTransaction(async (tx) => {
    const previous = await selectActiveRowById(tx, table, input.id);
    if (!previous) return err({ code: 'not_found' });
    const row: CareRow = {
      ...previous,
      deleted_at: clock.value.iso,
      updated_by: input.userId,
      updated_at: clock.value.iso,
    };
    await tx.execute(
      `UPDATE ${table}
       SET deleted_at = ?, updated_by = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      [clock.value.iso, input.userId, clock.value.iso, input.id],
    );
    return ok({
      snapshot: toSnapshot(table, input.id, input.userId, previous, row),
      row,
    });
  });
}

const RESTORE_COLUMNS: Record<CareTable, string[]> = {
  feedings: [
    'method',
    'started_at',
    'ended_at',
    'left_seconds',
    'right_seconds',
    'bottle_ml',
    'milk_item_id',
    'note',
  ],
  pump_sessions: ['started_at', 'ended_at', 'left_ml', 'right_ml', 'note'],
  diaper_changes: ['occurred_at', 'kind', 'note'],
  sleep_sessions: ['started_at', 'ended_at', 'note'],
};

export type UndoResult = {
  status: 'restored' | 'soft_deleted';
  row: CareRow | null;
};

/**
 * Reverses the mutation that produced `snapshot`. Undoing a create soft-deletes the
 * row instead of hard-deleting a synced table; undoing an edit or delete restores the
 * previous mutable fields. Audit columns stay server/managed-locally.
 */
export async function undoCareMutation(
  executor: CareSqlExecutor,
  snapshot: CareSnapshot,
  options: CareMutationOptions = {},
): Promise<Result<UndoResult, CareMutationError>> {
  const clock = resolveClock(options);
  if (!clock.ok) return clock;

  return executor.writeTransaction(async (tx) => {
    const existing = await selectRowById(tx, snapshot.table, snapshot.id);
    if (!existing) return err({ code: 'not_found' });

    if (snapshot.previous === null) {
      const row: CareRow = {
        ...existing,
        deleted_at: clock.value.iso,
        updated_by: snapshot.userId,
        updated_at: clock.value.iso,
      };
      await tx.execute(
        `UPDATE ${snapshot.table}
         SET deleted_at = ?, updated_by = ?, updated_at = ?
         WHERE id = ?`,
        [clock.value.iso, snapshot.userId, clock.value.iso, snapshot.id],
      );
      return ok({ status: 'soft_deleted', row });
    }

    const table = snapshot.table;
    const columns = RESTORE_COLUMNS[table];
    const previous = snapshot.previous;
    const row: CareRow = {
      ...existing,
      ...Object.fromEntries(columns.map((column) => [column, previous[column] ?? null])),
      deleted_at: previous.deleted_at ?? null,
      updated_by: snapshot.userId,
      updated_at: clock.value.iso,
    };
    const assignments = [...columns, 'deleted_at', 'updated_by', 'updated_at']
      .map((column) => `${column} = ?`)
      .join(', ');
    const params = [
      ...columns.map((column) => previous[column] ?? null),
      previous.deleted_at ?? null,
      snapshot.userId,
      clock.value.iso,
      snapshot.id,
    ];
    await tx.execute(`UPDATE ${table} SET ${assignments} WHERE id = ?`, params);
    return ok({ status: 'restored', row });
  });
}
