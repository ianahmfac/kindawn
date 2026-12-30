import { and, asc, desc, eq, isNull } from 'drizzle-orm';

import type { KindawnDatabase } from '../client';
import {
  children,
  diaperChanges,
  feedings,
  growthMeasurements,
  milkItems,
  milestoneAchievements,
  profiles,
  pumpSessions,
  sleepSessions,
  spaceMembers,
  spaces,
} from '../schema';
import { syncFailures } from '../local-schema';

export type QueryDatabase = KindawnDatabase['db'];

/**
 * Typed Drizzle query builders for synced and local tables. UI code wraps these with
 * toCompilableQuery(...) and PowerSync useQuery so reads stay reactive; mutations and
 * components never copy synced rows into a second cache.
 */

export function selectSpaces(db: QueryDatabase) {
  return db.select().from(spaces).orderBy(asc(spaces.createdAt));
}

export function selectSpaceById(db: QueryDatabase, spaceId: string) {
  return db.select().from(spaces).where(eq(spaces.id, spaceId)).limit(1);
}

export function selectSpaceMembers(db: QueryDatabase, spaceId: string) {
  return db
    .select()
    .from(spaceMembers)
    .where(eq(spaceMembers.spaceId, spaceId))
    .orderBy(asc(spaceMembers.joinedAt));
}

export function selectProfile(db: QueryDatabase, userId: string) {
  return db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
}

export function selectActiveChildren(db: QueryDatabase, spaceId: string) {
  return db
    .select()
    .from(children)
    .where(and(eq(children.spaceId, spaceId), isNull(children.deletedAt)))
    .orderBy(asc(children.createdAt));
}

export function selectActiveChild(db: QueryDatabase, childId: string) {
  return db
    .select()
    .from(children)
    .where(and(eq(children.id, childId), isNull(children.deletedAt)))
    .limit(1);
}

export function selectRecentFeedings(db: QueryDatabase, childId: string, limit = 50) {
  return db
    .select()
    .from(feedings)
    .where(and(eq(feedings.childId, childId), isNull(feedings.deletedAt)))
    .orderBy(desc(feedings.startedAt))
    .limit(limit);
}

export function selectRecentPumpSessions(db: QueryDatabase, childId: string, limit = 50) {
  return db
    .select()
    .from(pumpSessions)
    .where(and(eq(pumpSessions.childId, childId), isNull(pumpSessions.deletedAt)))
    .orderBy(desc(pumpSessions.startedAt))
    .limit(limit);
}

export function selectRecentDiaperChanges(db: QueryDatabase, childId: string, limit = 50) {
  return db
    .select()
    .from(diaperChanges)
    .where(and(eq(diaperChanges.childId, childId), isNull(diaperChanges.deletedAt)))
    .orderBy(desc(diaperChanges.occurredAt))
    .limit(limit);
}

export function selectRecentSleepSessions(db: QueryDatabase, childId: string, limit = 50) {
  return db
    .select()
    .from(sleepSessions)
    .where(and(eq(sleepSessions.childId, childId), isNull(sleepSessions.deletedAt)))
    .orderBy(desc(sleepSessions.startedAt))
    .limit(limit);
}

export function selectActiveSleep(db: QueryDatabase, childId: string) {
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

export function selectGrowthMeasurements(db: QueryDatabase, childId: string) {
  return db
    .select()
    .from(growthMeasurements)
    .where(and(eq(growthMeasurements.childId, childId), isNull(growthMeasurements.deletedAt)))
    .orderBy(asc(growthMeasurements.measuredOn));
}

export function selectMilestoneAchievements(db: QueryDatabase, childId: string) {
  return db
    .select()
    .from(milestoneAchievements)
    .where(and(eq(milestoneAchievements.childId, childId), isNull(milestoneAchievements.deletedAt)))
    .orderBy(asc(milestoneAchievements.achievedOn));
}

export function selectMilkItems(db: QueryDatabase, childId: string) {
  return db
    .select()
    .from(milkItems)
    .where(and(eq(milkItems.childId, childId), isNull(milkItems.deletedAt)))
    .orderBy(asc(milkItems.expressedAt));
}

export function selectUnresolvedSyncFailures(db: QueryDatabase) {
  return db
    .select()
    .from(syncFailures)
    .where(isNull(syncFailures.resolvedAt))
    .orderBy(asc(syncFailures.createdAt));
}
