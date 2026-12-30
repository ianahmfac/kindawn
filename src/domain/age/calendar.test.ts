import {
  addCalendarMonths,
  ageInDays,
  calendarDaysBetween,
  completedMonths,
  daysInMonth,
  formatCalendarDate,
  isCalendarDateString,
  parseCalendarDate,
} from './calendar';

describe('calendar date utilities', () => {
  it('parses valid dates and rejects impossible ones', () => {
    expect(parseCalendarDate('2026-12-29')).toEqual({ year: 2026, month: 12, day: 29 });
    expect(isCalendarDateString('2024-02-29')).toBe(true);
    expect(parseCalendarDate('2025-02-29')).toBeNull();
    expect(parseCalendarDate('2026-13-01')).toBeNull();
    expect(parseCalendarDate('29-12-2026')).toBeNull();
    expect(formatCalendarDate({ year: 2026, month: 1, day: 5 })).toBe('2026-01-05');
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
  });

  it('counts whole calendar days regardless of timezone', () => {
    expect(calendarDaysBetween('2026-12-29', '2026-12-30')).toBe(1);
    expect(calendarDaysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(calendarDaysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(calendarDaysBetween('2024-01-01', '2025-01-01')).toBe(366);
    expect(calendarDaysBetween('2026-12-30', '2026-12-29')).toBe(-1);
    expect(ageInDays('2026-05-20', '2026-12-29')).toBe(223);
    expect(() => calendarDaysBetween('2026-02-30', '2026-03-01')).toThrow(RangeError);
  });

  it('adds calendar months with month-end clamping', () => {
    expect(addCalendarMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addCalendarMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addCalendarMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addCalendarMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addCalendarMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addCalendarMonths('2026-01-15', 0)).toBe('2026-01-15');
  });

  it('counts completed months including month-end and leap-day boundaries', () => {
    expect(completedMonths('2026-05-20', '2026-12-20')).toBe(7);
    expect(completedMonths('2026-05-20', '2026-12-19')).toBe(6);
    expect(completedMonths('2026-05-20', '2026-12-29')).toBe(7);
    expect(completedMonths('2026-05-20', '2027-05-20')).toBe(12);
    expect(completedMonths('2026-01-31', '2026-02-27')).toBe(0);
    expect(completedMonths('2026-01-31', '2026-02-28')).toBe(1);
    expect(completedMonths('2024-02-29', '2025-02-28')).toBe(12);
    expect(completedMonths('2024-02-29', '2025-02-27')).toBe(11);
    expect(completedMonths('2026-03-01', '2026-12-29')).toBe(9);
  });

  it('returns negative whole months when the anchor date is in the future', () => {
    expect(completedMonths('2026-07-10', '2026-05-10')).toBe(-2);
    expect(completedMonths('2026-07-11', '2026-05-10')).toBe(-3);
    expect(completedMonths('2026-05-20', '2026-05-20')).toBe(0);
    expect(completedMonths('2026-05-20', '2026-05-19')).toBe(-1);
  });

  it('rejects non-integer month arithmetic', () => {
    expect(() => addCalendarMonths('2026-01-01', 1.5)).toThrow(RangeError);
  });
});
