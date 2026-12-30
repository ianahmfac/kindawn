import {
  localActiveTimerInputSchema,
  localActiveTimerSchema,
  localPreferenceRowSchema,
  localPreferenceValueSchemas,
  localReminderSchema,
  parseLocalPreferenceValue,
  photoUploadSchema,
  syncFailureSchema,
} from './local-schema';

const spaceId = '11111111-1111-7111-8111-111111111111';
const childId = '22222222-2222-7222-8222-222222222222';
const achievementId = '33333333-3333-7333-8333-333333333333';
const userId = '44444444-4444-7444-8444-444444444444';
const photoId = '55555555-5555-7555-8555-555555555555';
const now = '2026-12-30T01:02:03.000Z';
const baseReminder = {
  id: '66666666-6666-7666-8666-666666666666',
  space_id: spaceId,
  child_id: childId,
  kind: 'pump_interval',
  title: null,
  times_local_json: null,
  interval_minutes: 180,
  gap_minutes: null,
  days_of_week_json: null,
  enabled: 1,
  snoozed_until: null,
  created_at: now,
  updated_at: now,
};

describe('local-only schemas', () => {
  it('validates active timers for nursing and pump kinds', () => {
    const nursing = {
      id: '77777777-7777-7777-8777-777777777777',
      child_id: childId,
      kind: 'nursing',
      started_at: now,
      active_side: 'left',
      left_seconds: 120,
      right_seconds: 0,
      updated_at: now,
    };
    expect(localActiveTimerSchema.safeParse(nursing).success).toBe(true);
    const inputParsed = localActiveTimerInputSchema.parse(nursing);
    expect(inputParsed).not.toHaveProperty('id');
    expect(inputParsed.left_seconds).toBe(120);

    expect(localActiveTimerSchema.safeParse({ ...nursing, kind: 'pump' }).success).toBe(false);
    expect(
      localActiveTimerSchema.safeParse({
        ...nursing,
        kind: 'pump',
        active_side: null,
        left_seconds: 60,
        right_seconds: 90,
      }).success,
    ).toBe(true);
    expect(localActiveTimerSchema.safeParse({ ...nursing, active_side: null }).success).toBe(false);
    expect(localActiveTimerSchema.safeParse({ ...nursing, left_seconds: -1 }).success).toBe(false);
  });

  it('enforces reminder kind-specific fields and JSON lists', () => {
    expect(localReminderSchema.safeParse(baseReminder).success).toBe(true);

    expect(
      localReminderSchema.safeParse({
        ...baseReminder,
        kind: 'milk_gap',
        interval_minutes: null,
        gap_minutes: 120,
      }).success,
    ).toBe(true);
    expect(
      localReminderSchema.safeParse({ ...baseReminder, kind: 'milk_gap', gap_minutes: 120 })
        .success,
    ).toBe(false);

    const medicine = {
      ...baseReminder,
      kind: 'medicine',
      title: 'Vitamin D',
      times_local_json: JSON.stringify(['08:00', '20:00']),
      interval_minutes: null,
      days_of_week_json: JSON.stringify([1, 3, 5]),
    };
    expect(localReminderSchema.safeParse(medicine).success).toBe(true);
    expect(localReminderSchema.safeParse({ ...medicine, title: null }).success).toBe(false);
    expect(
      localReminderSchema.safeParse({ ...medicine, days_of_week_json: JSON.stringify([1, 1]) })
        .success,
    ).toBe(false);
    expect(
      localReminderSchema.safeParse({ ...medicine, days_of_week_json: JSON.stringify([7]) })
        .success,
    ).toBe(false);
    expect(
      localReminderSchema.safeParse({ ...medicine, times_local_json: JSON.stringify(['24:00']) })
        .success,
    ).toBe(false);

    const fixedTimes = {
      ...baseReminder,
      kind: 'milk_fixed_times',
      interval_minutes: null,
      times_local_json: JSON.stringify(['07:00', '10:00', '13:00']),
    };
    expect(localReminderSchema.safeParse(fixedTimes).success).toBe(true);
    expect(localReminderSchema.safeParse({ ...fixedTimes, times_local_json: null }).success).toBe(
      false,
    );
    expect(
      localReminderSchema.safeParse({ ...baseReminder, days_of_week_json: JSON.stringify([0]) })
        .success,
    ).toBe(false);
    expect(localReminderSchema.safeParse({ ...baseReminder, enabled: 2 }).success).toBe(false);
  });

  it('validates photo upload paths and sync failure payloads', () => {
    const upload = {
      id: '88888888-8888-7888-8888-888888888888',
      space_id: spaceId,
      child_id: childId,
      achievement_id: achievementId,
      local_uri: 'file:///private/photos/one.jpg',
      storage_path: `${spaceId}/${childId}/${achievementId}/${photoId}.jpg`,
      state: 'pending',
      attempts: 0,
      last_error: null,
      created_at: now,
      updated_at: now,
    };
    expect(photoUploadSchema.safeParse(upload).success).toBe(true);
    expect(
      photoUploadSchema.safeParse({ ...upload, storage_path: `${spaceId}/photo.png` }).success,
    ).toBe(false);
    expect(photoUploadSchema.safeParse({ ...upload, state: 'uploaded' }).success).toBe(false);

    const failure = {
      id: '99999999-9999-7999-8999-999999999999',
      table_name: 'feedings',
      op: 'PUT',
      row_id: userId,
      payload_json: JSON.stringify({ id: userId, method: 'bottle_formula' }),
      error_code: '23514',
      error_message: 'check constraint failed',
      created_at: now,
      resolved_at: null,
    };
    expect(syncFailureSchema.safeParse(failure).success).toBe(true);
    expect(syncFailureSchema.safeParse({ ...failure, payload_json: '{not json' }).success).toBe(
      false,
    );
    expect(syncFailureSchema.safeParse({ ...failure, op: 'UPSERT' }).success).toBe(false);
  });

  it('validates known preference values and rows', () => {
    expect(parseLocalPreferenceValue('theme_mode', 'night').success).toBe(true);
    expect(parseLocalPreferenceValue('theme_mode', 'midnight').success).toBe(false);
    expect(parseLocalPreferenceValue('locale', 'en').success).toBe(true);
    expect(parseLocalPreferenceValue('last_bottle_ml', 1).success).toBe(true);
    expect(parseLocalPreferenceValue('last_bottle_ml', 2000).success).toBe(true);
    expect(parseLocalPreferenceValue('last_bottle_ml', 2001).success).toBe(false);
    expect(parseLocalPreferenceValue('thaw_lead_minutes', 60).success).toBe(true);
    expect(parseLocalPreferenceValue('thaw_lead_minutes', 59).success).toBe(false);
    expect(parseLocalPreferenceValue('thaw_lead_minutes', 1440).success).toBe(true);
    expect(parseLocalPreferenceValue('ads_explanation_acknowledged_version', 0).success).toBe(true);
    expect(parseLocalPreferenceValue('ads_explanation_acknowledged_version', -1).success).toBe(
      false,
    );
    expect(localPreferenceValueSchemas.active_child_id.safeParse(null).success).toBe(true);
    expect(localPreferenceValueSchemas.active_child_id.safeParse('not-a-uuid').success).toBe(false);

    expect(
      localPreferenceRowSchema.safeParse({
        key: 'theme_mode',
        value_json: JSON.stringify('night'),
        updated_at: now,
      }).success,
    ).toBe(true);
    expect(
      localPreferenceRowSchema.safeParse({
        key: 'theme_mode',
        value_json: JSON.stringify('midnight'),
        updated_at: now,
      }).success,
    ).toBe(false);
    expect(
      localPreferenceRowSchema.safeParse({
        key: 'theme_mode',
        value_json: '{bad',
        updated_at: now,
      }).success,
    ).toBe(false);
    expect(
      localPreferenceRowSchema.safeParse({
        key: 'unknown_key',
        value_json: 'true',
        updated_at: now,
      }).success,
    ).toBe(false);
  });
});
