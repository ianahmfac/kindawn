export type Clock = {
  now(): Date;
};

export const systemClock: Clock = {
  now: () => new Date(),
};

export type MutableClock = Clock & {
  advance(milliseconds: number): void;
  set(next: Date | string | number): void;
};

function toTimestamp(value: Date | string | number): number {
  const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime();
  if (!Number.isFinite(timestamp)) {
    throw new RangeError('Invalid clock timestamp');
  }
  return timestamp;
}

/** Deterministic clock for tests and planners. Not for production timestamps. */
export function createFixedClock(start: Date | string | number): MutableClock {
  let current = toTimestamp(start);
  return {
    now: () => new Date(current),
    advance: (milliseconds: number) => {
      current += milliseconds;
    },
    set: (next: Date | string | number) => {
      current = toTimestamp(next);
    },
  };
}
