/**
 * Calendar-date helpers for birth dates, due dates, measurement dates, and ages.
 * Dates are YYYY-MM-DD calendar strings with no time-of-day or timezone component.
 * All arithmetic happens in UTC so the device timezone and DST never shift a date.
 */
export type CalendarDate = {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
};

const CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MILLISECONDS_PER_DAY = 86_400_000;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseCalendarDate(value: string): CalendarDate | null {
  const match = CALENDAR_DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1000 || year > 9999 || month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function formatCalendarDate(date: CalendarDate): string {
  return `${String(date.year).padStart(4, '0')}-${String(date.month).padStart(2, '0')}-${String(
    date.day,
  ).padStart(2, '0')}`;
}

export function isCalendarDateString(value: string): boolean {
  return parseCalendarDate(value) !== null;
}

function requireCalendarDate(value: string): CalendarDate {
  const parsed = parseCalendarDate(value);
  if (!parsed) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return parsed;
}

function toUtcMs(date: CalendarDate): number {
  return Date.UTC(date.year, date.month - 1, date.day);
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. */
export function calendarDaysBetween(from: string, to: string): number {
  const fromMs = toUtcMs(requireCalendarDate(from));
  const toMs = toUtcMs(requireCalendarDate(to));
  return Math.round((toMs - fromMs) / MILLISECONDS_PER_DAY);
}

/** Age in days between a birth date and a reference date. Negative before birth. */
export function ageInDays(birthDate: string, referenceDate: string): number {
  return calendarDaysBetween(birthDate, referenceDate);
}

function addMonthsMs(date: CalendarDate, months: number): number {
  if (!Number.isInteger(months)) {
    throw new RangeError('months must be an integer');
  }
  const absoluteMonths = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(absoluteMonths / 12);
  const monthIndex = absoluteMonths - year * 12;
  const month = monthIndex + 1;
  const day = Math.min(date.day, daysInMonth(year, month));
  return Date.UTC(year, monthIndex, day);
}

/**
 * Adds calendar months, clamping to the last day of the target month.
 * Example: 2026-01-31 + 1 month = 2026-02-28; 2024-01-31 + 1 month = 2024-02-29.
 */
export function addCalendarMonths(value: string, months: number): string {
  const parsed = requireCalendarDate(value);
  const timestamp = addMonthsMs(parsed, months);
  const result = new Date(timestamp);
  return formatCalendarDate({
    year: result.getUTCFullYear(),
    month: result.getUTCMonth() + 1,
    day: result.getUTCDate(),
  });
}

/**
 * Number of whole calendar months from `anchorDate` to `asOfDate`.
 * Returns a negative value when `anchorDate` is in the future.
 * Examples: 2026-01-31 -> 2026-02-27 is 0; 2026-01-31 -> 2026-02-28 is 1.
 */
export function completedMonths(anchorDate: string, asOfDate: string): number {
  const anchor = requireCalendarDate(anchorDate);
  const asOf = requireCalendarDate(asOfDate);
  const asOfMs = toUtcMs(asOf);
  let months = (asOf.year - anchor.year) * 12 + (asOf.month - anchor.month);

  while (addMonthsMs(anchor, months) > asOfMs) {
    months -= 1;
  }
  while (addMonthsMs(anchor, months + 1) <= asOfMs) {
    months += 1;
  }
  return months;
}
