import { DrizzleAppSchema } from '@powersync/drizzle-driver';
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Local Drizzle schema for synced Postgres tables (data-model.md sections 2.1-2.13).
 * SQLite stores UUIDs, dates, and timestamptz values as ISO text, matching PowerSync.
 * profiles and space_members expose a synthetic text id in sync rules because PowerSync
 * requires an id column; their real Postgres primary keys remain user_id and
 * (space_id, user_id).
 */

export const profiles = sqliteTable('profiles', {
  id: text('id').notNull(),
  userId: text('user_id').primaryKey(),
  displayName: text('display_name').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const spaces = sqliteTable('spaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdBy: text('created_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const spaceMembers = sqliteTable(
  'space_members',
  {
    id: text('id').notNull(),
    spaceId: text('space_id').notNull(),
    userId: text('user_id').notNull(),
    role: text('role', { enum: ['owner', 'caregiver'] }).notNull(),
    joinedAt: text('joined_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.spaceId, table.userId] })],
);

export const children = sqliteTable('children', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  name: text('name').notNull(),
  birthDate: text('birth_date').notNull(),
  dueDate: text('due_date'),
  sexForGrowth: text('sex_for_growth', { enum: ['male', 'female'] }).notNull(),
  timezone: text('timezone').notNull(),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const feedings = sqliteTable('feedings', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  method: text('method', { enum: ['nursing', 'bottle_breast', 'bottle_formula'] }).notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  leftSeconds: integer('left_seconds').notNull(),
  rightSeconds: integer('right_seconds').notNull(),
  bottleMl: integer('bottle_ml'),
  milkItemId: text('milk_item_id'),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const pumpSessions = sqliteTable('pump_sessions', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  leftMl: integer('left_ml').notNull(),
  rightMl: integer('right_ml').notNull(),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const diaperChanges = sqliteTable('diaper_changes', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  occurredAt: text('occurred_at').notNull(),
  kind: text('kind', { enum: ['wet', 'dirty', 'mixed'] }).notNull(),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const sleepSessions = sqliteTable('sleep_sessions', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const growthMeasurements = sqliteTable('growth_measurements', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  measuredOn: text('measured_on').notNull(),
  weightG: integer('weight_g'),
  lengthMm: integer('length_mm'),
  headMm: integer('head_mm'),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const milestoneAchievements = sqliteTable('milestone_achievements', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  milestoneKey: text('milestone_key').notNull(),
  achievedOn: text('achieved_on').notNull(),
  note: text('note'),
  photoStoragePath: text('photo_storage_path'),
  photoUploadedAt: text('photo_uploaded_at'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const milkItems = sqliteTable('milk_items', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  childId: text('child_id').notNull(),
  pumpSessionId: text('pump_session_id'),
  volumeMl: integer('volume_ml').notNull(),
  expressedAt: text('expressed_at').notNull(),
  location: text('location', { enum: ['fridge', 'freezer'] }).notNull(),
  status: text('status', {
    enum: ['stored', 'thawing', 'thawed', 'used', 'discarded'],
  }).notNull(),
  thawStartedAt: text('thaw_started_at'),
  thawedAt: text('thawed_at'),
  endedAt: text('ended_at'),
  note: text('note'),
  createdBy: text('created_by'),
  updatedBy: text('updated_by'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
});

export const syncedDrizzleSchema = {
  profiles,
  spaces,
  spaceMembers,
  children,
  feedings,
  pumpSessions,
  diaperChanges,
  sleepSessions,
  growthMeasurements,
  milestoneAchievements,
  milkItems,
} as const;

export const syncedAppSchema = new DrizzleAppSchema(syncedDrizzleSchema);
