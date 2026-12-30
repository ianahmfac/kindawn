import { createFixedClock, type MutableClock } from '@/lib/clock';

export const FIXED_NOW = '2026-12-30T01:02:03.000Z';

export function createTestClock(start: Date | string | number = FIXED_NOW): MutableClock {
  return createFixedClock(start);
}

export const testNow = (): Date => new Date(FIXED_NOW);
