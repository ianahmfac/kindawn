import { TZDate } from '@date-fns/tz';

import { parseCalendarDate } from './calendar';

export type LocalDayRange = {
  /** Inclusive start instant of the local calendar day. */
  start: Date;
  /** Exclusive end instant: local midnight of the next day. */
  endExclusive: Date;
};

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Returns the local calendar date key (YYYY-MM-DD) for an instant in an IANA timezone. */
export function localDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of parts) {
    values[part.type] = part.value;
  }
  return `${values.year}-${values.month}-${values.day}`;
}

/**
 * Converts a local calendar date key to the UTC instants that bound that day.
 * Uses TZDate so DST transitions produce 23-hour or 25-hour days correctly.
 */
export function localDateKeyToRange(dateKey: string, timeZone: string): LocalDayRange {
  const parsed = parseCalendarDate(dateKey);
  if (!parsed) {
    throw new RangeError(`Invalid calendar date: ${dateKey}`);
  }
  if (!isValidTimeZone(timeZone)) {
    throw new RangeError(`Invalid IANA timezone: ${timeZone}`);
  }
  const start = new TZDate(parsed.year, parsed.month - 1, parsed.day, 0, 0, 0, 0, timeZone);
  const next = new TZDate(parsed.year, parsed.month - 1, parsed.day + 1, 0, 0, 0, 0, timeZone);
  return {
    start: new Date(start.getTime()),
    endExclusive: new Date(next.getTime()),
  };
}

/** UTC bounds of the local calendar day that contains `date` in `timeZone`. */
export function localDayBounds(date: Date, timeZone: string): LocalDayRange {
  return localDateKeyToRange(localDateKey(date, timeZone), timeZone);
}

export function startOfLocalDay(date: Date, timeZone: string): Date {
  return localDayBounds(date, timeZone).start;
}
