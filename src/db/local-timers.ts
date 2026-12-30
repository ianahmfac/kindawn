import {
  finishNursingTimer as buildNursingDraft,
  finishPumpTimer as buildPumpDraft,
  snapshotNursingTimer,
  startNursingTimer,
  startPumpTimer,
  switchNursingSide,
  validateFeedingInput,
  validatePumpInput,
  type ActiveTimer,
  type CareErrorCode,
  type CareValidationOptions,
  type NursingSide,
  type NursingTimer,
  type NormalizedFeeding,
  type NormalizedPump,
  type PumpTimer,
} from '@/domain/care';
import { uuidv7 } from '@/lib/id';
import { err, ok, type Result } from '@/lib/result';

import { localActiveTimerSchema } from './local-schema';

export type CareSqlTransaction = {
  execute(sql: string, params?: unknown[]): Promise<unknown>;
  getAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
};

export type CareSqlExecutor = CareSqlTransaction & {
  writeTransaction<T>(callback: (tx: CareSqlTransaction) => Promise<T>): Promise<T>;
};

export type TimerErrorCode =
  | 'timer_not_found'
  | 'timer_already_running'
  | 'invalid_timer'
  | 'invalid_timestamp'
  | 'validation_failed';

export type TimerError = {
  code: TimerErrorCode;
  field?: string;
  validationCode?: CareErrorCode;
};

export type TimerOptions = {
  now?: Date | string | number;
  generateId?: () => string;
};

export type StartTimerInput = {
  childId: string;
  kind: 'nursing' | 'pump';
  startedAt: string;
  side?: NursingSide;
};

export type FinishNursingInput = {
  childId: string;
  spaceId: string;
  userId: string;
  endedAt: string;
  note?: string | null;
};

export type FinishPumpInput = {
  childId: string;
  spaceId: string;
  userId: string;
  endedAt: string;
  leftMl: number;
  rightMl: number;
  note?: string | null;
};

export type CompletedNursing = {
  feedingId: string;
  feeding: NormalizedFeeding;
};

export type CompletedPump = {
  pumpSessionId: string;
  pump: NormalizedPump;
};

type LocalTimerRow = {
  id: string;
  child_id: string;
  kind: string;
  started_at: string;
  active_side: string | null;
  left_seconds: number;
  right_seconds: number;
  updated_at: string;
};

const TIMER_COLUMNS = `id, child_id, kind, started_at, active_side, left_seconds, right_seconds, updated_at`;

function parseRow(row: LocalTimerRow | undefined): ActiveTimer | null {
  if (!row) return null;
  const parsed = localActiveTimerSchema.safeParse(row);
  if (!parsed.success) return null;
  const value = parsed.data;
  if (value.kind === 'nursing') {
    if (value.active_side === null) return null;
    return {
      kind: 'nursing',
      startedAt: value.started_at,
      activeSide: value.active_side,
      leftSeconds: value.left_seconds,
      rightSeconds: value.right_seconds,
      updatedAt: value.updated_at,
    };
  }
  return {
    kind: 'pump',
    startedAt: value.started_at,
    activeSide: null,
    leftSeconds: value.left_seconds,
    rightSeconds: value.right_seconds,
    updatedAt: value.updated_at,
  };
}

function resolveNowIso(value: Date | string | number | undefined): Result<string, TimerError> {
  const candidate = value ?? new Date();
  const ms =
    candidate instanceof Date
      ? candidate.getTime()
      : typeof candidate === 'number'
        ? candidate
        : Date.parse(candidate);
  if (!Number.isFinite(ms)) {
    return err({ code: 'invalid_timestamp' });
  }
  return ok(new Date(ms).toISOString());
}

async function readTimerRow(
  executor: CareSqlExecutor,
  childId: string,
  kind: 'nursing' | 'pump',
): Promise<LocalTimerRow | undefined> {
  const rows = await executor.getAll<LocalTimerRow>(
    `SELECT ${TIMER_COLUMNS} FROM local_active_timers WHERE child_id = ? AND kind = ? LIMIT 1`,
    [childId, kind],
  );
  return rows[0];
}

export async function getActiveTimer(
  executor: CareSqlExecutor,
  childId: string,
  kind: 'nursing' | 'pump',
): Promise<ActiveTimer | null> {
  return parseRow(await readTimerRow(executor, childId, kind));
}

/** Recovery read after app kill: all persisted timers for one child. */
export async function listActiveTimers(
  executor: CareSqlExecutor,
  childId: string,
): Promise<ActiveTimer[]> {
  const rows = await executor.getAll<LocalTimerRow>(
    `SELECT ${TIMER_COLUMNS} FROM local_active_timers WHERE child_id = ? ORDER BY kind, started_at`,
    [childId],
  );
  return rows.map(parseRow).filter((timer): timer is ActiveTimer => timer !== null);
}

export async function startTimer(
  executor: CareSqlExecutor,
  input: StartTimerInput,
  options: TimerOptions = {},
): Promise<Result<ActiveTimer, TimerError>> {
  const existing = await readTimerRow(executor, input.childId, input.kind);
  if (existing) return err({ code: 'timer_already_running' });

  let timer: ActiveTimer;
  try {
    timer =
      input.kind === 'nursing'
        ? startNursingTimer(input.startedAt, input.side ?? 'left')
        : startPumpTimer(input.startedAt);
  } catch {
    return err({ code: 'invalid_timestamp' });
  }

  const id = options.generateId?.() ?? uuidv7();
  await executor.execute(
    `INSERT INTO local_active_timers (
      id, child_id, kind, started_at, active_side, left_seconds, right_seconds, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.childId,
      timer.kind,
      timer.startedAt,
      timer.activeSide,
      timer.leftSeconds,
      timer.rightSeconds,
      timer.updatedAt,
    ],
  );
  return ok(timer);
}

/** Persists accrued seconds at `now` so a later app kill resumes without double counting. */
export async function snapshotActiveTimer(
  executor: CareSqlExecutor,
  childId: string,
  kind: 'nursing' | 'pump',
  now: string,
  options: TimerOptions = {},
): Promise<Result<ActiveTimer, TimerError>> {
  const nowIso = resolveNowIso(options.now ?? now);
  if (!nowIso.ok) return nowIso;
  const row = await readTimerRow(executor, childId, kind);
  const timer = parseRow(row);
  if (!row || !timer) return err({ code: 'timer_not_found' });
  if (timer.kind !== kind) return err({ code: 'invalid_timer' });

  let updated: ActiveTimer;
  try {
    updated =
      timer.kind === 'nursing'
        ? snapshotNursingTimer(timer, nowIso.value)
        : { ...timer, updatedAt: nowIso.value };
  } catch {
    return err({ code: 'invalid_timestamp' });
  }

  await executor.execute(
    `UPDATE local_active_timers
     SET active_side = ?, left_seconds = ?, right_seconds = ?, updated_at = ?
     WHERE id = ?`,
    [updated.activeSide, updated.leftSeconds, updated.rightSeconds, updated.updatedAt, row.id],
  );
  return ok(updated);
}

export async function switchNursingTimerSide(
  executor: CareSqlExecutor,
  childId: string,
  now: string,
  options: TimerOptions = {},
): Promise<Result<NursingTimer, TimerError>> {
  const nowIso = resolveNowIso(options.now ?? now);
  if (!nowIso.ok) return nowIso;
  const row = await readTimerRow(executor, childId, 'nursing');
  const timer = parseRow(row);
  if (!row || !timer) return err({ code: 'timer_not_found' });
  if (timer.kind !== 'nursing') return err({ code: 'invalid_timer' });

  let switched: NursingTimer;
  try {
    switched = switchNursingSide(timer, nowIso.value);
  } catch {
    return err({ code: 'invalid_timestamp' });
  }

  await executor.execute(
    `UPDATE local_active_timers
     SET active_side = ?, left_seconds = ?, right_seconds = ?, updated_at = ?
     WHERE id = ?`,
    [switched.activeSide, switched.leftSeconds, switched.rightSeconds, switched.updatedAt, row.id],
  );
  return ok(switched);
}

export async function discardTimer(
  executor: CareSqlExecutor,
  childId: string,
  kind: 'nursing' | 'pump',
): Promise<Result<void, TimerError>> {
  const existing = await readTimerRow(executor, childId, kind);
  if (!existing) return err({ code: 'timer_not_found' });
  await executor.execute('DELETE FROM local_active_timers WHERE id = ?', [existing.id]);
  return ok(undefined);
}

function mapValidationError(error: {
  field: string;
  code: CareErrorCode;
}): Result<never, TimerError> {
  return err({ code: 'validation_failed', field: error.field, validationCode: error.code });
}

export async function finishNursingTimerToFeeding(
  executor: CareSqlExecutor,
  input: FinishNursingInput,
  options: TimerOptions & CareValidationOptions = {},
): Promise<Result<CompletedNursing, TimerError>> {
  const row = await readTimerRow(executor, input.childId, 'nursing');
  const timer = parseRow(row);
  if (!row || !timer) return err({ code: 'timer_not_found' });
  if (timer.kind !== 'nursing') return err({ code: 'invalid_timer' });

  let draft: ReturnType<typeof buildNursingDraft>;
  try {
    draft = buildNursingDraft(timer, input.endedAt);
  } catch {
    return err({ code: 'invalid_timestamp' });
  }

  const validated = validateFeedingInput(
    { ...draft, note: input.note ?? null },
    { now: options.now ?? input.endedAt, maxFutureSkewMs: options.maxFutureSkewMs },
  );
  if (!validated.ok) return mapValidationError(validated.error);

  const timestamp = resolveNowIso(options.now ?? input.endedAt);
  if (!timestamp.ok) return timestamp;
  const feedingId = options.generateId?.() ?? uuidv7();
  const feeding = validated.value;

  await executor.writeTransaction(async (tx) => {
    await tx.execute(
      `INSERT INTO feedings (
        id, space_id, child_id, method, started_at, ended_at,
        left_seconds, right_seconds, bottle_ml, milk_item_id, note,
        created_by, updated_by, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, ?, ?, NULL)`,
      [
        feedingId,
        input.spaceId,
        input.childId,
        feeding.method,
        feeding.startedAt,
        feeding.endedAt,
        feeding.leftSeconds,
        feeding.rightSeconds,
        feeding.note,
        input.userId,
        input.userId,
        timestamp.value,
        timestamp.value,
      ],
    );
    await tx.execute('DELETE FROM local_active_timers WHERE id = ?', [row.id]);
  });

  return ok({ feedingId, feeding });
}

export async function finishPumpTimerToSession(
  executor: CareSqlExecutor,
  input: FinishPumpInput,
  options: TimerOptions & CareValidationOptions = {},
): Promise<Result<CompletedPump, TimerError>> {
  const row = await readTimerRow(executor, input.childId, 'pump');
  const timer = parseRow(row);
  if (!row || !timer) return err({ code: 'timer_not_found' });
  if (timer.kind !== 'pump') return err({ code: 'invalid_timer' });

  let draft: ReturnType<typeof buildPumpDraft>;
  try {
    draft = buildPumpDraft(timer, input.endedAt);
  } catch {
    return err({ code: 'invalid_timestamp' });
  }

  const validated = validatePumpInput(
    {
      startedAt: draft.startedAt,
      endedAt: draft.endedAt,
      leftMl: input.leftMl,
      rightMl: input.rightMl,
      note: input.note ?? null,
    },
    { now: options.now ?? input.endedAt, maxFutureSkewMs: options.maxFutureSkewMs },
  );
  if (!validated.ok) return mapValidationError(validated.error);

  const timestamp = resolveNowIso(options.now ?? input.endedAt);
  if (!timestamp.ok) return timestamp;
  const pumpSessionId = options.generateId?.() ?? uuidv7();
  const pump = validated.value;

  await executor.writeTransaction(async (tx) => {
    await tx.execute(
      `INSERT INTO pump_sessions (
        id, space_id, child_id, started_at, ended_at, left_ml, right_ml, note,
        created_by, updated_by, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        pumpSessionId,
        input.spaceId,
        input.childId,
        pump.startedAt,
        pump.endedAt,
        pump.leftMl,
        pump.rightMl,
        pump.note,
        input.userId,
        input.userId,
        timestamp.value,
        timestamp.value,
      ],
    );
    await tx.execute('DELETE FROM local_active_timers WHERE id = ?', [row.id]);
  });

  return ok({ pumpSessionId, pump });
}

export type { PumpTimer as LocalPumpTimer, NursingTimer as LocalNursingTimer };
