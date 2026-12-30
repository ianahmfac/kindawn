import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';

import { isCalendarDateString } from '@/domain/age/calendar';

/**
 * Device-local tables (data-model.md section 3). Marked localOnly in the PowerSync
 * schema so they never enter the upload queue and never exist in Postgres.
 * local_preferences keeps key as its logical primary key; PowerSync adds an implicit
 * id column, so callers set id equal to key when writing through raw SQL.
 */

export const localPreferences = sqliteTable('local_preferences', {
  id: text('id').notNull(),
  key: text('key').primaryKey(),
  valueJson: text('value_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const localActiveTimers = sqliteTable(
  'local_active_timers',
  {
    id: text('id').primaryKey(),
    childId: text('child_id').notNull(),
    kind: text('kind', { enum: ['nursing', 'pump'] }).notNull(),
    startedAt: text('started_at').notNull(),
    activeSide: text('active_side', { enum: ['left', 'right'] }),
    leftSeconds: integer('left_seconds').notNull(),
    rightSeconds: integer('right_seconds').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [uniqueIndex('local_active_timers_child_kind_idx').on(table.childId, table.kind)],
);

export const localReminders = sqliteTable(
  'local_reminders',
  {
    id: text('id').primaryKey(),
    spaceId: text('space_id').notNull(),
    childId: text('child_id').notNull(),
    kind: text('kind', {
      enum: ['pump_interval', 'milk_fixed_times', 'milk_gap', 'medicine'],
    }).notNull(),
    title: text('title'),
    timesLocalJson: text('times_local_json'),
    intervalMinutes: integer('interval_minutes'),
    gapMinutes: integer('gap_minutes'),
    daysOfWeekJson: text('days_of_week_json'),
    enabled: integer('enabled').notNull(),
    snoozedUntil: text('snoozed_until'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('local_reminders_space_idx').on(table.spaceId),
    index('local_reminders_child_idx').on(table.childId),
  ],
);

export const photoUploads = sqliteTable(
  'photo_uploads',
  {
    id: text('id').primaryKey(),
    spaceId: text('space_id').notNull(),
    childId: text('child_id').notNull(),
    achievementId: text('achievement_id').notNull(),
    localUri: text('local_uri').notNull(),
    storagePath: text('storage_path').notNull(),
    state: text('state', { enum: ['pending', 'uploading', 'failed'] }).notNull(),
    attempts: integer('attempts').notNull(),
    lastError: text('last_error'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('photo_uploads_space_idx').on(table.spaceId),
    index('photo_uploads_achievement_idx').on(table.achievementId),
  ],
);

export const syncFailures = sqliteTable(
  'sync_failures',
  {
    id: text('id').primaryKey(),
    tableName: text('table_name').notNull(),
    op: text('op', { enum: ['PUT', 'PATCH', 'DELETE'] }).notNull(),
    rowId: text('row_id'),
    payloadJson: text('payload_json').notNull(),
    errorCode: text('error_code'),
    errorMessage: text('error_message').notNull(),
    createdAt: text('created_at').notNull(),
    resolvedAt: text('resolved_at'),
  },
  (table) => [index('sync_failures_created_idx').on(table.createdAt)],
);

export const localOnlyOptions = { localOnly: true } as const;

export const localDrizzleSchema = {
  localPreferences: { tableDefinition: localPreferences, options: localOnlyOptions },
  localActiveTimers: { tableDefinition: localActiveTimers, options: localOnlyOptions },
  localReminders: { tableDefinition: localReminders, options: localOnlyOptions },
  photoUploads: { tableDefinition: photoUploads, options: localOnlyOptions },
  syncFailures: { tableDefinition: syncFailures, options: localOnlyOptions },
} as const;

// ---------------------------------------------------------------------------
// Zod schemas for device-local rows and preference values
// ---------------------------------------------------------------------------

const isoUtcPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/;
export const isoUtcStringSchema = z
  .string()
  .regex(isoUtcPattern, { message: 'Expected an ISO-8601 UTC timestamp' })
  .refine((value) => !Number.isNaN(Date.parse(value)), { message: 'Invalid timestamp' });

const calendarDateSchema = z
  .string()
  .refine((value) => isCalendarDateString(value), { message: 'Expected YYYY-MM-DD' });

export const themeModeSchema = z.enum(['system', 'day', 'dark', 'night']);
export const appLocaleSchema = z.enum(['id', 'en']);
export const bottleTypeSchema = z.enum(['bottle_breast', 'bottle_formula']);

export const localPreferenceValueSchemas = {
  theme_mode: themeModeSchema,
  locale: appLocaleSchema,
  active_child_id: z.uuid().nullable(),
  onboarding_complete: z.boolean(),
  last_bottle_type: bottleTypeSchema,
  last_bottle_ml: z.number().int().min(1).max(2000),
  thaw_lead_minutes: z.number().int().min(60).max(1440).nullable(),
  notification_education_shown: z.boolean(),
  ads_explanation_acknowledged_version: z.number().int().min(0),
} as const;

export type LocalPreferenceKey = keyof typeof localPreferenceValueSchemas;
export type LocalPreferenceValue<K extends LocalPreferenceKey> = z.infer<
  (typeof localPreferenceValueSchemas)[K]
>;

export const localPreferenceKeySchema = z.enum([
  'theme_mode',
  'locale',
  'active_child_id',
  'onboarding_complete',
  'last_bottle_type',
  'last_bottle_ml',
  'thaw_lead_minutes',
  'notification_education_shown',
  'ads_explanation_acknowledged_version',
]);

export type ParsedPreferenceValue<K extends LocalPreferenceKey> =
  { success: true; data: LocalPreferenceValue<K> } | { success: false };

export function parseLocalPreferenceValue<K extends LocalPreferenceKey>(
  key: K,
  value: unknown,
): ParsedPreferenceValue<K> {
  const result = localPreferenceValueSchemas[key].safeParse(value);
  if (!result.success) return { success: false };
  return { success: true, data: result.data as LocalPreferenceValue<K> };
}

export const localPreferenceRowSchema = z
  .object({
    key: localPreferenceKeySchema,
    value_json: z.string().min(1),
    updated_at: isoUtcStringSchema,
  })
  .superRefine((row, ctx) => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value_json);
    } catch {
      ctx.addIssue({ code: 'custom', path: ['value_json'], message: 'Invalid JSON value' });
      return;
    }
    const result = parseLocalPreferenceValue(row.key, parsed);
    if (!result.success) {
      ctx.addIssue({
        code: 'custom',
        path: ['value_json'],
        message: `Invalid value for ${row.key}`,
      });
    }
  });

export const timerKindSchema = z.enum(['nursing', 'pump']);
export const activeSideSchema = z.enum(['left', 'right']).nullable();

function refineTimerShape(
  timer: { kind: 'nursing' | 'pump'; active_side: 'left' | 'right' | null },
  ctx: z.RefinementCtx,
): void {
  if (timer.kind === 'pump' && timer.active_side !== null) {
    ctx.addIssue({
      code: 'custom',
      path: ['active_side'],
      message: 'Pump timers have no active side',
    });
  }
  if (timer.kind === 'nursing' && timer.active_side === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['active_side'],
      message: 'Nursing timers need an active side',
    });
  }
}

export const localActiveTimerBaseSchema = z.object({
  id: z.uuid(),
  child_id: z.uuid(),
  kind: timerKindSchema,
  started_at: isoUtcStringSchema,
  active_side: activeSideSchema,
  left_seconds: z.number().int().min(0),
  right_seconds: z.number().int().min(0),
  updated_at: isoUtcStringSchema,
});

export const localActiveTimerSchema = localActiveTimerBaseSchema.superRefine(refineTimerShape);

const hhmmPattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function parseStringArrayJson(value: string): unknown[] | null {
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export const reminderKindSchema = z.enum([
  'pump_interval',
  'milk_fixed_times',
  'milk_gap',
  'medicine',
]);

export const localReminderSchema = z
  .object({
    id: z.uuid(),
    space_id: z.uuid(),
    child_id: z.uuid(),
    kind: reminderKindSchema,
    title: z.string().min(1).max(60).nullable(),
    times_local_json: z.string().nullable(),
    interval_minutes: z.number().int().min(30).max(720).nullable(),
    gap_minutes: z.number().int().min(15).max(720).nullable(),
    days_of_week_json: z.string().nullable(),
    enabled: z.union([z.literal(0), z.literal(1)]),
    snoozed_until: isoUtcStringSchema.nullable(),
    created_at: isoUtcStringSchema,
    updated_at: isoUtcStringSchema,
  })
  .superRefine((reminder, ctx) => {
    const timesRequired = reminder.kind === 'milk_fixed_times' || reminder.kind === 'medicine';
    if (reminder.title !== null && reminder.title.trim() !== reminder.title) {
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'Title must be trimmed' });
    }
    if (reminder.kind === 'medicine' && reminder.title === null) {
      ctx.addIssue({ code: 'custom', path: ['title'], message: 'Medicine reminders need a title' });
    }

    if (timesRequired) {
      if (reminder.times_local_json === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['times_local_json'],
          message: 'Fixed-time reminders need at least one time',
        });
      } else {
        const times = parseStringArrayJson(reminder.times_local_json);
        if (
          !times ||
          times.length < 1 ||
          times.length > 8 ||
          times.some((time) => typeof time !== 'string' || !hhmmPattern.test(time))
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['times_local_json'],
            message: 'Expected 1 to 8 HH:mm times',
          });
        }
      }
    } else if (reminder.times_local_json !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['times_local_json'],
        message: 'Times are only allowed for fixed-time reminders',
      });
    }

    if (reminder.kind === 'pump_interval') {
      if (reminder.interval_minutes === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['interval_minutes'],
          message: 'Interval reminders need interval_minutes',
        });
      }
    } else if (reminder.interval_minutes !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['interval_minutes'],
        message: 'interval_minutes is only allowed for pump_interval',
      });
    }

    if (reminder.kind === 'milk_gap') {
      if (reminder.gap_minutes === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['gap_minutes'],
          message: 'Gap reminders need gap_minutes',
        });
      }
    } else if (reminder.gap_minutes !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['gap_minutes'],
        message: 'gap_minutes is only allowed for milk_gap',
      });
    }

    if (reminder.kind !== 'medicine') {
      if (reminder.days_of_week_json !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['days_of_week_json'],
          message: 'days_of_week_json is only allowed for medicine',
        });
      }
    } else if (reminder.days_of_week_json !== null) {
      const days = parseStringArrayJson(reminder.days_of_week_json);
      const valid =
        days !== null &&
        days.every(
          (day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6,
        ) &&
        new Set(days).size === days.length;
      if (!valid) {
        ctx.addIssue({
          code: 'custom',
          path: ['days_of_week_json'],
          message: 'Expected unique weekday integers from 0 to 6',
        });
      }
    }
  });

const uuidSegment = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const photoStoragePathPattern = new RegExp(
  `^${uuidSegment}/${uuidSegment}/${uuidSegment}/${uuidSegment}\\.jpg$`,
);

export const photoUploadStateSchema = z.enum(['pending', 'uploading', 'failed']);
export const syncFailureOpSchema = z.enum(['PUT', 'PATCH', 'DELETE']);

export const photoUploadSchema = z.object({
  id: z.uuid(),
  space_id: z.uuid(),
  child_id: z.uuid(),
  achievement_id: z.uuid(),
  local_uri: z.string().min(1),
  storage_path: z.string().regex(photoStoragePathPattern, {
    message: 'Expected {space_id}/{child_id}/{achievement_id}/{uuid}.jpg',
  }),
  state: photoUploadStateSchema,
  attempts: z.number().int().min(0),
  last_error: z.string().max(500).nullable(),
  created_at: isoUtcStringSchema,
  updated_at: isoUtcStringSchema,
});

export const syncFailureSchema = z
  .object({
    id: z.uuid(),
    table_name: z.string().min(1).max(80),
    op: syncFailureOpSchema,
    row_id: z.string().min(1).max(80).nullable(),
    payload_json: z.string().min(1),
    error_code: z.string().min(1).max(80).nullable(),
    error_message: z.string().min(1).max(500),
    created_at: isoUtcStringSchema,
    resolved_at: isoUtcStringSchema.nullable(),
  })
  .superRefine((failure, ctx) => {
    try {
      JSON.parse(failure.payload_json);
    } catch {
      ctx.addIssue({
        code: 'custom',
        path: ['payload_json'],
        message: 'payload_json must be valid JSON',
      });
    }
  });

export const localActiveTimerInputSchema = localActiveTimerBaseSchema
  .omit({ id: true })
  .superRefine(refineTimerShape);
export const calendarDateStringSchema = calendarDateSchema;
