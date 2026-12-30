import { localDateKey } from '@/domain/age/timezone';

export type LocalDayGroup<T> = {
  dateKey: string;
  entries: T[];
};

export type GroupByLocalDayOptions<T> = {
  timeZone: string;
  getTimestamp: (entry: T) => string;
  /** desc (default) puts the newest day and newest entries first. */
  order?: 'asc' | 'desc';
};

function timestampMs(timestamp: string): number {
  const ms = Date.parse(timestamp);
  if (!Number.isFinite(ms)) {
    throw new RangeError(`Invalid timestamp: ${timestamp}`);
  }
  return ms;
}

export function localDayKeyForTimestamp(timestamp: string, timeZone: string): string {
  return localDateKey(new Date(timestampMs(timestamp)), timeZone);
}

/**
 * Groups care entries by device-local calendar day with correct IANA timezone
 * boundaries (including 23-hour and 25-hour DST days). Groups and entries follow
 * `order`; equal timestamps keep their input order.
 */
export function groupByLocalDay<T>(
  entries: T[],
  options: GroupByLocalDayOptions<T>,
): LocalDayGroup<T>[] {
  const { timeZone, getTimestamp, order = 'desc' } = options;
  const direction = order === 'asc' ? 1 : -1;

  const decorated = entries.map((entry, index) => ({
    entry,
    index,
    ms: timestampMs(getTimestamp(entry)),
  }));
  decorated.sort((a, b) => {
    if (a.ms === b.ms) return a.index - b.index;
    return (a.ms - b.ms) * direction;
  });

  const groups: LocalDayGroup<T>[] = [];
  for (const item of decorated) {
    const dateKey = localDateKey(new Date(item.ms), timeZone);
    const last = groups[groups.length - 1];
    if (last && last.dateKey === dateKey) {
      last.entries.push(item.entry);
    } else {
      groups.push({ dateKey, entries: [item.entry] });
    }
  }
  return groups;
}

export function isSameLocalDay(first: string, second: string, timeZone: string): boolean {
  return localDayKeyForTimestamp(first, timeZone) === localDayKeyForTimestamp(second, timeZone);
}
