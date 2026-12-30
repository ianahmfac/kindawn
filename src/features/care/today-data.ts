import { groupByLocalDay, type LocalDayGroup } from '@/domain/care';

export type TodayChildRow = {
  id: string;
  space_id: string;
  name: string;
  birth_date: string;
  timezone: string;
};

export type TodayProfileRow = {
  user_id: string;
  display_name: string;
};

export type TodayFeedingRow = {
  id: string;
  space_id: string;
  child_id: string;
  method: 'nursing' | 'bottle_breast' | 'bottle_formula';
  started_at: string;
  ended_at: string | null;
  left_seconds: number;
  right_seconds: number;
  bottle_ml: number | null;
  note: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type TodayPumpRow = {
  id: string;
  space_id: string;
  child_id: string;
  started_at: string;
  ended_at: string | null;
  left_ml: number;
  right_ml: number;
  note: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type TodayDiaperRow = {
  id: string;
  space_id: string;
  child_id: string;
  occurred_at: string;
  kind: 'wet' | 'dirty' | 'mixed';
  note: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type TodaySleepRow = {
  id: string;
  space_id: string;
  child_id: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type CareTimelineEntry =
  | { key: string; kind: 'feeding'; occurredAt: string; row: TodayFeedingRow }
  | { key: string; kind: 'pump'; occurredAt: string; row: TodayPumpRow }
  | { key: string; kind: 'diaper'; occurredAt: string; row: TodayDiaperRow }
  | { key: string; kind: 'sleep'; occurredAt: string; row: TodaySleepRow };

export function parseActiveChildId(valueJson: string | undefined): string | null {
  if (!valueJson) return null;
  try {
    const parsed: unknown = JSON.parse(valueJson);
    return typeof parsed === 'string' && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function resolveActiveChild(
  children: TodayChildRow[],
  activeChildValueJson: string | undefined,
): TodayChildRow | null {
  const preferredId = parseActiveChildId(activeChildValueJson);
  return children.find((child) => child.id === preferredId) ?? children[0] ?? null;
}

export function buildCareTimelineEntries(input: {
  feedings: TodayFeedingRow[];
  pumpSessions: TodayPumpRow[];
  diaperChanges: TodayDiaperRow[];
  sleepSessions: TodaySleepRow[];
}): CareTimelineEntry[] {
  return [
    ...input.feedings.map<CareTimelineEntry>((row) => ({
      key: `feeding:${row.id}`,
      kind: 'feeding',
      occurredAt: row.started_at,
      row,
    })),
    ...input.pumpSessions.map<CareTimelineEntry>((row) => ({
      key: `pump:${row.id}`,
      kind: 'pump',
      occurredAt: row.started_at,
      row,
    })),
    ...input.diaperChanges.map<CareTimelineEntry>((row) => ({
      key: `diaper:${row.id}`,
      kind: 'diaper',
      occurredAt: row.occurred_at,
      row,
    })),
    ...input.sleepSessions.map<CareTimelineEntry>((row) => ({
      key: `sleep:${row.id}`,
      kind: 'sleep',
      occurredAt: row.started_at,
      row,
    })),
  ];
}

export function groupCareTimelineByLocalDay(
  entries: CareTimelineEntry[],
  timeZone: string,
): LocalDayGroup<CareTimelineEntry>[] {
  return groupByLocalDay(entries, {
    timeZone,
    getTimestamp: (entry) => entry.occurredAt,
    order: 'desc',
  });
}
