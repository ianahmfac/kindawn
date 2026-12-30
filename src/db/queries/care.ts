import { and, desc, eq, isNull } from 'drizzle-orm';

import type { KindawnDatabase } from '../client';
import { diaperChanges, feedings, pumpSessions, sleepSessions } from '../schema';

export type CareQueryDatabase = KindawnDatabase['db'];

/**
 * Typed reactive query builders for daily care logs. UI code wraps these with
 * toCompilableQuery(...) and PowerSync useQuery so the timeline updates without
 * copying synced rows into component state.
 */

export function selectCareFeedings(db: CareQueryDatabase, childId: string, limit = 100) {
  return db
    .select()
    .from(feedings)
    .where(and(eq(feedings.childId, childId), isNull(feedings.deletedAt)))
    .orderBy(desc(feedings.startedAt))
    .limit(limit);
}

export function selectCarePumpSessions(db: CareQueryDatabase, childId: string, limit = 100) {
  return db
    .select()
    .from(pumpSessions)
    .where(and(eq(pumpSessions.childId, childId), isNull(pumpSessions.deletedAt)))
    .orderBy(desc(pumpSessions.startedAt))
    .limit(limit);
}

export function selectCareDiaperChanges(db: CareQueryDatabase, childId: string, limit = 100) {
  return db
    .select()
    .from(diaperChanges)
    .where(and(eq(diaperChanges.childId, childId), isNull(diaperChanges.deletedAt)))
    .orderBy(desc(diaperChanges.occurredAt))
    .limit(limit);
}

export function selectCareSleepSessions(db: CareQueryDatabase, childId: string, limit = 100) {
  return db
    .select()
    .from(sleepSessions)
    .where(and(eq(sleepSessions.childId, childId), isNull(sleepSessions.deletedAt)))
    .orderBy(desc(sleepSessions.startedAt))
    .limit(limit);
}

export function selectActiveSleepForChild(db: CareQueryDatabase, childId: string) {
  return db
    .select()
    .from(sleepSessions)
    .where(
      and(
        eq(sleepSessions.childId, childId),
        isNull(sleepSessions.endedAt),
        isNull(sleepSessions.deletedAt),
      ),
    )
    .limit(1);
}

export function selectCareFeedingById(db: CareQueryDatabase, id: string) {
  return db.select().from(feedings).where(eq(feedings.id, id)).limit(1);
}

export function selectCareSleepById(db: CareQueryDatabase, id: string) {
  return db.select().from(sleepSessions).where(eq(sleepSessions.id, id)).limit(1);
}
