import {
  isValidTimeZone,
  localDateKey,
  localDateKeyToRange,
  localDayBounds,
  startOfLocalDay,
} from './timezone';

describe('timezone-aware local day utilities', () => {
  it('validates IANA timezone names', () => {
    expect(isValidTimeZone('Asia/Jakarta')).toBe(true);
    expect(isValidTimeZone('Europe/Berlin')).toBe(true);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
  });

  it('groups instants by local calendar day across the UTC date line', () => {
    expect(localDateKey(new Date('2026-01-15T16:59:59.000Z'), 'Asia/Jakarta')).toBe('2026-01-15');
    expect(localDateKey(new Date('2026-01-15T17:00:00.000Z'), 'Asia/Jakarta')).toBe('2026-01-16');
    expect(localDateKey(new Date('2026-01-15T18:30:00.000Z'), 'Asia/Jakarta')).toBe('2026-01-16');
    expect(localDateKey(new Date('2026-01-15T18:30:00.000Z'), 'America/Los_Angeles')).toBe(
      '2026-01-15',
    );
  });

  it('computes local midnight bounds in Jakarta (UTC+7, no DST)', () => {
    const range = localDateKeyToRange('2026-01-15', 'Asia/Jakarta');
    expect(range.start.toISOString()).toBe('2026-01-14T17:00:00.000Z');
    expect(range.endExclusive.toISOString()).toBe('2026-01-15T17:00:00.000Z');

    const fromInstant = localDayBounds(new Date('2026-01-15T18:30:00.000Z'), 'Asia/Jakarta');
    expect(fromInstant.start.toISOString()).toBe('2026-01-15T17:00:00.000Z');
    expect(fromInstant.endExclusive.toISOString()).toBe('2026-01-16T17:00:00.000Z');
    expect(
      startOfLocalDay(new Date('2026-01-15T18:30:00.000Z'), 'Asia/Jakarta').toISOString(),
    ).toBe('2026-01-15T17:00:00.000Z');
  });

  it('handles 23-hour and 25-hour DST days in Europe/Berlin', () => {
    const spring = localDateKeyToRange('2026-03-29', 'Europe/Berlin');
    expect(spring.start.toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(spring.endExclusive.toISOString()).toBe('2026-03-29T22:00:00.000Z');
    expect((spring.endExclusive.getTime() - spring.start.getTime()) / 3_600_000).toBe(23);

    const autumn = localDateKeyToRange('2026-10-25', 'Europe/Berlin');
    expect(autumn.start.toISOString()).toBe('2026-10-24T22:00:00.000Z');
    expect(autumn.endExclusive.toISOString()).toBe('2026-10-25T23:00:00.000Z');
    expect((autumn.endExclusive.getTime() - autumn.start.getTime()) / 3_600_000).toBe(25);
  });

  it('handles fixed-offset zones without DST', () => {
    const tokyo = localDateKeyToRange('2026-06-01', 'Asia/Tokyo');
    expect(tokyo.start.toISOString()).toBe('2026-05-31T15:00:00.000Z');
    expect(tokyo.endExclusive.toISOString()).toBe('2026-06-01T15:00:00.000Z');
  });

  it('rejects invalid keys and timezones', () => {
    expect(() => localDateKeyToRange('2026-02-30', 'Asia/Jakarta')).toThrow(RangeError);
    expect(() => localDateKeyToRange('2026-02-10', 'Not/AZone')).toThrow(RangeError);
  });
});
