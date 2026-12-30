import type { BottleType, DiaperKind, FeedingInput } from './validation';
import { BOTTLE_MAX_ML, BOTTLE_MIN_ML } from './validation';

export const DEFAULT_BOTTLE_TYPE: BottleType = 'bottle_breast';
export const DEFAULT_BOTTLE_ML = 120;
export const BOTTLE_VOLUME_STEP_ML = 10;
export const BOTTLE_VOLUME_PRESETS_ML = [30, 60, 90, 120, 150, 180, 210, 240] as const;
export const DURATION_PRESETS_SECONDS = [300, 600, 900, 1200, 1800, 2700, 3600] as const;
export const SLEEP_REVIEW_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export type BottlePreferences = {
  lastBottleType?: BottleType | null;
  lastBottleMl?: number | null;
};

export type BottleDefaults = {
  type: BottleType;
  volumeMl: number;
};

export type QuickBottleFeeding = {
  method: BottleType;
  startedAt: string;
  bottleMl: number;
};

export type QuickDiaperChange = {
  occurredAt: string;
  kind: DiaperKind;
  note: null;
};

export type SleepDraft = {
  startedAt: string;
  endedAt: string | null;
  note: null;
};

const BOTTLE_TYPES: BottleType[] = ['bottle_breast', 'bottle_formula'];

function isValidBottleType(value: unknown): value is BottleType {
  return typeof value === 'string' && BOTTLE_TYPES.includes(value as BottleType);
}

function isValidBottleVolume(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= BOTTLE_MIN_ML &&
    value <= BOTTLE_MAX_ML
  );
}

/** Remembers the last bottle choice but never trusts invalid stored values. */
export function resolveBottleDefaults(preferences: BottlePreferences): BottleDefaults {
  return {
    type: isValidBottleType(preferences.lastBottleType)
      ? preferences.lastBottleType
      : DEFAULT_BOTTLE_TYPE,
    volumeMl: isValidBottleVolume(preferences.lastBottleMl)
      ? preferences.lastBottleMl
      : DEFAULT_BOTTLE_ML,
  };
}

export function stepBottleVolume(currentMl: number, direction: 'up' | 'down'): number {
  const base = Number.isFinite(currentMl)
    ? Math.min(BOTTLE_MAX_ML, Math.max(BOTTLE_MIN_ML, Math.round(currentMl)))
    : DEFAULT_BOTTLE_ML;
  const next = direction === 'up' ? base + BOTTLE_VOLUME_STEP_ML : base - BOTTLE_VOLUME_STEP_ML;
  return Math.min(BOTTLE_MAX_ML, Math.max(BOTTLE_MIN_ML, next));
}

export function buildQuickBottleFeeding(
  preferences: BottlePreferences,
  startedAt: string,
): QuickBottleFeeding {
  const defaults = resolveBottleDefaults(preferences);
  return {
    method: defaults.type,
    startedAt,
    bottleMl: defaults.volumeMl,
  };
}

export function buildQuickDiaperChange(kind: DiaperKind, occurredAt: string): QuickDiaperChange {
  return { occurredAt, kind, note: null };
}

export function buildSleepStart(startedAt: string): SleepDraft {
  return { startedAt, endedAt: null, note: null };
}

export function buildSleepStop(startedAt: string, endedAt: string): SleepDraft {
  return { startedAt, endedAt, note: null };
}

/**
 * A stopped sleep longer than 24 hours asks the parent to review the end time.
 * This is a stale-timer guard, not a medical judgment.
 */
export function needsSleepReview(startedAt: string, endedAt: string): boolean {
  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  if (endMs <= startMs) return false;
  return endMs - startMs > SLEEP_REVIEW_THRESHOLD_MS;
}

export function asFeedingInput(quickBottle: QuickBottleFeeding): FeedingInput {
  return {
    method: quickBottle.method,
    startedAt: quickBottle.startedAt,
    bottleMl: quickBottle.bottleMl,
  };
}
