import { err, ok, type Result } from '@/lib/result';

/**
 * Pure care-log input validation. Bounds mirror the Postgres sanity CHECKs in
 * data-model.md sections 2.7-2.10; they guard against typos and impossible values,
 * never medical judgment.
 */

export const FEEDING_METHODS = ['nursing', 'bottle_breast', 'bottle_formula'] as const;
export type FeedingMethod = (typeof FEEDING_METHODS)[number];
export type BottleType = Exclude<FeedingMethod, 'nursing'>;

export const DIAPER_KINDS = ['wet', 'dirty', 'mixed'] as const;
export type DiaperKind = (typeof DIAPER_KINDS)[number];

export const CARE_MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
export const CARE_MAX_NOTE_LENGTH = 500;
export const FEEDING_SIDE_MAX_SECONDS = 21600;
export const FEEDING_TOTAL_MAX_SECONDS = 28800;
export const BOTTLE_MIN_ML = 1;
export const BOTTLE_MAX_ML = 2000;
export const PUMP_SIDE_MAX_ML = 1000;
export const PUMP_TOTAL_MAX_ML = 2000;

export type CareErrorCode =
  | 'required'
  | 'invalid_method'
  | 'invalid_kind'
  | 'invalid_timestamp'
  | 'invalid_number'
  | 'out_of_range'
  | 'future_time'
  | 'ended_required'
  | 'ended_before_started'
  | 'duration_required'
  | 'bottle_volume_required'
  | 'volume_required'
  | 'bottle_not_allowed'
  | 'milk_item_not_allowed'
  | 'note_too_long';

export type CareValidationError = {
  field: string;
  code: CareErrorCode;
};

export type CareValidationOptions = {
  now?: Date | string | number;
  maxFutureSkewMs?: number;
};

export type FeedingInput = {
  method: FeedingMethod;
  startedAt: string;
  endedAt?: string | null;
  leftSeconds?: number;
  rightSeconds?: number;
  bottleMl?: number | null;
  milkItemId?: string | null;
  note?: string | null;
};

export type NormalizedFeeding = {
  method: FeedingMethod;
  startedAt: string;
  endedAt: string | null;
  leftSeconds: number;
  rightSeconds: number;
  bottleMl: number | null;
  milkItemId: string | null;
  note: string | null;
};

export type PumpInput = {
  startedAt: string;
  endedAt?: string | null;
  leftMl?: number;
  rightMl?: number;
  note?: string | null;
};

export type NormalizedPump = {
  startedAt: string;
  endedAt: string | null;
  leftMl: number;
  rightMl: number;
  note: string | null;
};

export type DiaperInput = {
  occurredAt: string;
  kind: DiaperKind;
  note?: string | null;
};

export type NormalizedDiaper = {
  occurredAt: string;
  kind: DiaperKind;
  note: string | null;
};

export type SleepInput = {
  startedAt: string;
  endedAt?: string | null;
  note?: string | null;
};

export type NormalizedSleep = {
  startedAt: string;
  endedAt: string | null;
  note: string | null;
};

function toTimestampMs(value: Date | string | number): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function parseTimestamp(
  value: string | null | undefined,
  field: string,
  options: CareValidationOptions,
): Result<{ ms: number; iso: string }, CareValidationError> {
  if (value === null || value === undefined || value.trim() === '') {
    return err({ field, code: 'required' });
  }
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    return err({ field, code: 'invalid_timestamp' });
  }
  const nowMs = toTimestampMs(options.now ?? new Date());
  const skew = options.maxFutureSkewMs ?? CARE_MAX_FUTURE_SKEW_MS;
  if (nowMs !== null && ms > nowMs + skew) {
    return err({ field, code: 'future_time' });
  }
  return ok({ ms, iso: new Date(ms).toISOString() });
}

function parseOptionalTimestamp(
  value: string | null | undefined,
  field: string,
  options: CareValidationOptions,
): Result<{ ms: number; iso: string } | null, CareValidationError> {
  if (value === null || value === undefined) return ok(null);
  return parseTimestamp(value, field, options);
}

function parseNote(value: string | null | undefined): Result<string | null, CareValidationError> {
  if (value === null || value === undefined || value === '') return ok(null);
  if (value.length > CARE_MAX_NOTE_LENGTH) {
    return err({ field: 'note', code: 'note_too_long' });
  }
  return ok(value);
}

function parseIntegerInRange(
  value: number | null | undefined,
  field: string,
  min: number,
  max: number,
  fallback?: number,
): Result<number, CareValidationError> {
  const candidate = value ?? fallback;
  if (candidate === undefined || candidate === null) {
    return err({ field, code: 'required' });
  }
  if (
    typeof candidate !== 'number' ||
    !Number.isFinite(candidate) ||
    !Number.isInteger(candidate)
  ) {
    return err({ field, code: 'invalid_number' });
  }
  if (candidate < min || candidate > max) {
    return err({ field, code: 'out_of_range' });
  }
  return ok(candidate);
}

export function validateFeedingInput(
  input: FeedingInput,
  options: CareValidationOptions = {},
): Result<NormalizedFeeding, CareValidationError> {
  if (!FEEDING_METHODS.includes(input.method)) {
    return err({ field: 'method', code: 'invalid_method' });
  }

  const started = parseTimestamp(input.startedAt, 'startedAt', options);
  if (!started.ok) return started;

  const ended = parseOptionalTimestamp(input.endedAt, 'endedAt', options);
  if (!ended.ok) return ended;

  const note = parseNote(input.note);
  if (!note.ok) return note;

  if (input.method === 'nursing') {
    if (ended.value === null) {
      return err({ field: 'endedAt', code: 'ended_required' });
    }
    if (ended.value.ms < started.value.ms) {
      return err({ field: 'endedAt', code: 'ended_before_started' });
    }
    if (input.bottleMl !== null && input.bottleMl !== undefined) {
      return err({ field: 'bottleMl', code: 'bottle_not_allowed' });
    }
    if (input.milkItemId !== null && input.milkItemId !== undefined) {
      return err({ field: 'milkItemId', code: 'milk_item_not_allowed' });
    }

    const left = parseIntegerInRange(
      input.leftSeconds,
      'leftSeconds',
      0,
      FEEDING_SIDE_MAX_SECONDS,
      0,
    );
    if (!left.ok) return left;
    const right = parseIntegerInRange(
      input.rightSeconds,
      'rightSeconds',
      0,
      FEEDING_SIDE_MAX_SECONDS,
      0,
    );
    if (!right.ok) return right;

    const total = left.value + right.value;
    if (total < 1) {
      return err({ field: 'duration', code: 'duration_required' });
    }
    if (total > FEEDING_TOTAL_MAX_SECONDS) {
      return err({ field: 'duration', code: 'out_of_range' });
    }

    return ok({
      method: 'nursing',
      startedAt: started.value.iso,
      endedAt: ended.value.iso,
      leftSeconds: left.value,
      rightSeconds: right.value,
      bottleMl: null,
      milkItemId: null,
      note: note.value,
    });
  }

  if (input.bottleMl === null || input.bottleMl === undefined) {
    return err({ field: 'bottleMl', code: 'bottle_volume_required' });
  }
  const bottleMl = parseIntegerInRange(input.bottleMl, 'bottleMl', BOTTLE_MIN_ML, BOTTLE_MAX_ML);
  if (!bottleMl.ok) return bottleMl;

  const left = parseIntegerInRange(input.leftSeconds, 'leftSeconds', 0, 0, 0);
  if (!left.ok) return left;
  const right = parseIntegerInRange(input.rightSeconds, 'rightSeconds', 0, 0, 0);
  if (!right.ok) return right;

  if (
    input.method === 'bottle_formula' &&
    input.milkItemId !== null &&
    input.milkItemId !== undefined
  ) {
    return err({ field: 'milkItemId', code: 'milk_item_not_allowed' });
  }

  if (ended.value !== null && ended.value.ms < started.value.ms) {
    return err({ field: 'endedAt', code: 'ended_before_started' });
  }

  return ok({
    method: input.method,
    startedAt: started.value.iso,
    endedAt: ended.value?.iso ?? null,
    leftSeconds: 0,
    rightSeconds: 0,
    bottleMl: bottleMl.value,
    milkItemId: input.milkItemId ?? null,
    note: note.value,
  });
}

export function validatePumpInput(
  input: PumpInput,
  options: CareValidationOptions = {},
): Result<NormalizedPump, CareValidationError> {
  const started = parseTimestamp(input.startedAt, 'startedAt', options);
  if (!started.ok) return started;

  const ended = parseOptionalTimestamp(input.endedAt, 'endedAt', options);
  if (!ended.ok) return ended;
  if (ended.value !== null && ended.value.ms < started.value.ms) {
    return err({ field: 'endedAt', code: 'ended_before_started' });
  }

  const note = parseNote(input.note);
  if (!note.ok) return note;

  const leftMl = parseIntegerInRange(input.leftMl, 'leftMl', 0, PUMP_SIDE_MAX_ML, 0);
  if (!leftMl.ok) return leftMl;
  const rightMl = parseIntegerInRange(input.rightMl, 'rightMl', 0, PUMP_SIDE_MAX_ML, 0);
  if (!rightMl.ok) return rightMl;

  const total = leftMl.value + rightMl.value;
  if (total < 1) {
    return err({ field: 'volume', code: 'volume_required' });
  }
  if (total > PUMP_TOTAL_MAX_ML) {
    return err({ field: 'volume', code: 'out_of_range' });
  }

  return ok({
    startedAt: started.value.iso,
    endedAt: ended.value?.iso ?? null,
    leftMl: leftMl.value,
    rightMl: rightMl.value,
    note: note.value,
  });
}

export function validateDiaperInput(
  input: DiaperInput,
  options: CareValidationOptions = {},
): Result<NormalizedDiaper, CareValidationError> {
  if (!DIAPER_KINDS.includes(input.kind)) {
    return err({ field: 'kind', code: 'invalid_kind' });
  }
  const occurredAt = parseTimestamp(input.occurredAt, 'occurredAt', options);
  if (!occurredAt.ok) return occurredAt;
  const note = parseNote(input.note);
  if (!note.ok) return note;

  return ok({
    occurredAt: occurredAt.value.iso,
    kind: input.kind,
    note: note.value,
  });
}

export function validateSleepInput(
  input: SleepInput,
  options: CareValidationOptions = {},
): Result<NormalizedSleep, CareValidationError> {
  const startedAt = parseTimestamp(input.startedAt, 'startedAt', options);
  if (!startedAt.ok) return startedAt;
  const endedAt = parseOptionalTimestamp(input.endedAt, 'endedAt', options);
  if (!endedAt.ok) return endedAt;
  if (endedAt.value !== null && endedAt.value.ms <= startedAt.value.ms) {
    return err({ field: 'endedAt', code: 'ended_before_started' });
  }
  const note = parseNote(input.note);
  if (!note.ok) return note;

  return ok({
    startedAt: startedAt.value.iso,
    endedAt: endedAt.value?.iso ?? null,
    note: note.value,
  });
}
