import { groupByLocalDay, isSameLocalDay, localDayKeyForTimestamp } from './grouping';

type Entry = { id: string; occurredAt: string };

const getTimestamp = (entry: Entry) => entry.occurredAt;

describe('local-day grouping', () => {
  it('groups instants by device local calendar day in Asia/Jakarta', () => {
    const entries: Entry[] = [
      { id: 'a', occurredAt: '2026-01-15T16:59:59.000Z' },
      { id: 'b', occurredAt: '2026-01-15T17:00:00.000Z' },
      { id: 'c', occurredAt: '2026-01-15T18:30:00.000Z' },
    ];

    expect(localDayKeyForTimestamp('2026-01-15T16:59:59.000Z', 'Asia/Jakarta')).toBe('2026-01-15');
    expect(localDayKeyForTimestamp('2026-01-15T17:00:00.000Z', 'Asia/Jakarta')).toBe('2026-01-16');

    expect(groupByLocalDay(entries, { timeZone: 'Asia/Jakarta', getTimestamp })).toEqual([
      {
        dateKey: '2026-01-16',
        entries: [
          { id: 'c', occurredAt: '2026-01-15T18:30:00.000Z' },
          { id: 'b', occurredAt: '2026-01-15T17:00:00.000Z' },
        ],
      },
      {
        dateKey: '2026-01-15',
        entries: [{ id: 'a', occurredAt: '2026-01-15T16:59:59.000Z' }],
      },
    ]);

    expect(
      groupByLocalDay(entries, { timeZone: 'Asia/Jakarta', getTimestamp, order: 'asc' }),
    ).toEqual([
      {
        dateKey: '2026-01-15',
        entries: [{ id: 'a', occurredAt: '2026-01-15T16:59:59.000Z' }],
      },
      {
        dateKey: '2026-01-16',
        entries: [
          { id: 'b', occurredAt: '2026-01-15T17:00:00.000Z' },
          { id: 'c', occurredAt: '2026-01-15T18:30:00.000Z' },
        ],
      },
    ]);
  });

  it('uses the supplied timezone rather than UTC', () => {
    const entries: Entry[] = [
      { id: 'late', occurredAt: '2026-01-15T18:30:00.000Z' },
      { id: 'utc-next', occurredAt: '2026-01-16T02:00:00.000Z' },
    ];

    const groups = groupByLocalDay(entries, {
      timeZone: 'America/Los_Angeles',
      getTimestamp,
    });
    expect(groups.map((group) => group.dateKey)).toEqual(['2026-01-15']);
    expect(groups[0].entries.map((entry) => entry.id)).toEqual(['utc-next', 'late']);
  });

  it('handles 23-hour and 25-hour DST days correctly', () => {
    const entries: Entry[] = [
      { id: 'before-midnight', occurredAt: '2026-03-28T22:59:59.000Z' },
      { id: 'dst-morning', occurredAt: '2026-03-29T06:00:00.000Z' },
      { id: 'dst-last-second', occurredAt: '2026-03-29T21:59:59.000Z' },
      { id: 'next-day', occurredAt: '2026-03-29T22:00:00.000Z' },
      { id: 'autumn', occurredAt: '2026-10-25T22:59:59.000Z' },
    ];

    const groups = groupByLocalDay(entries, { timeZone: 'Europe/Berlin', getTimestamp });
    expect(groups.map((group) => [group.dateKey, group.entries.map((entry) => entry.id)])).toEqual([
      ['2026-10-25', ['autumn']],
      ['2026-03-30', ['next-day']],
      ['2026-03-29', ['dst-last-second', 'dst-morning']],
      ['2026-03-28', ['before-midnight']],
    ]);
  });

  it('checks whether two timestamps fall on the same local day', () => {
    expect(
      isSameLocalDay('2026-01-15T16:59:59.000Z', '2026-01-15T17:00:00.000Z', 'Asia/Jakarta'),
    ).toBe(false);
    expect(
      isSameLocalDay('2026-01-15T17:00:00.000Z', '2026-01-15T18:30:00.000Z', 'Asia/Jakarta'),
    ).toBe(true);
  });

  it('rejects invalid timestamps instead of silently grouping them', () => {
    expect(() =>
      groupByLocalDay([{ id: 'bad', occurredAt: 'not-a-date' }], {
        timeZone: 'Asia/Jakarta',
        getTimestamp,
      }),
    ).toThrow(RangeError);
    expect(() => localDayKeyForTimestamp('not-a-date', 'Asia/Jakarta')).toThrow(RangeError);
  });
});
