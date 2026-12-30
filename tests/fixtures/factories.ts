export const TEST_IDS = {
  userA: '11111111-1111-7111-8111-111111111111',
  userB: '22222222-2222-7222-8222-222222222222',
  space: 'aaaaaaaa-aaaa-7aaa-8aaa-aaaaaaaaaaaa',
  child: 'bbbbbbbb-bbbb-7bbb-8bbb-bbbbbbbbbbbb',
  feeding: 'cccccccc-cccc-7ccc-8ccc-cccccccccccc',
  pump: 'dddddddd-dddd-7ddd-8ddd-dddddddddddd',
  diaper: 'eeeeeeee-eeee-7eee-8eee-eeeeeeeeeeee',
  sleep: 'ffffffff-ffff-7fff-8fff-ffffffffffff',
  measurement: '12121212-1212-7212-8212-121212121212',
  milestone: '13131313-1313-7313-8313-131313131313',
  milkItem: '14141414-1414-7414-8414-141414141414',
} as const;

export const FIXED_TIMESTAMP = '2026-12-30T01:00:00.000Z';

export function createTestUser(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.userA,
    email: 'siti@example.test',
    displayName: 'Siti',
    ...overrides,
  };
}

export function createTestProfile(overrides: Record<string, unknown> = {}) {
  return {
    user_id: TEST_IDS.userA,
    display_name: 'Siti',
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    ...overrides,
  };
}

export function createTestSpace(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.space,
    name: 'Rumah Kami',
    created_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    ...overrides,
  };
}

export function createTestSpaceMember(overrides: Record<string, unknown> = {}) {
  return {
    space_id: TEST_IDS.space,
    user_id: TEST_IDS.userA,
    role: 'owner' as const,
    joined_at: FIXED_TIMESTAMP,
    ...overrides,
  };
}

export function createTestChild(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.child,
    space_id: TEST_IDS.space,
    name: 'Alya',
    birth_date: '2026-05-20',
    due_date: null as string | null,
    sex_for_growth: 'female' as const,
    timezone: 'Asia/Jakarta',
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestFeeding(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.feeding,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    method: 'bottle_formula' as const,
    started_at: FIXED_TIMESTAMP,
    ended_at: null as string | null,
    left_seconds: 0,
    right_seconds: 0,
    bottle_ml: 120 as number | null,
    milk_item_id: null as string | null,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestPumpSession(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.pump,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    started_at: FIXED_TIMESTAMP,
    ended_at: FIXED_TIMESTAMP,
    left_ml: 60,
    right_ml: 50,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestDiaperChange(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.diaper,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    occurred_at: FIXED_TIMESTAMP,
    kind: 'wet' as const,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestSleepSession(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.sleep,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    started_at: FIXED_TIMESTAMP,
    ended_at: null as string | null,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestGrowthMeasurement(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.measurement,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    measured_on: '2026-12-29',
    weight_g: 6400 as number | null,
    length_mm: 62 as number | null,
    head_mm: null as number | null,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestMilestone(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.milestone,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    milestone_key: 'smiles_socially',
    achieved_on: '2026-12-29',
    note: null as string | null,
    photo_storage_path: null as string | null,
    photo_uploaded_at: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}

export function createTestMilkItem(overrides: Record<string, unknown> = {}) {
  return {
    id: TEST_IDS.milkItem,
    space_id: TEST_IDS.space,
    child_id: TEST_IDS.child,
    pump_session_id: null as string | null,
    volume_ml: 120,
    expressed_at: FIXED_TIMESTAMP,
    location: 'fridge' as const,
    status: 'stored' as const,
    thaw_started_at: null as string | null,
    thawed_at: null as string | null,
    ended_at: null as string | null,
    note: null as string | null,
    created_by: TEST_IDS.userA,
    updated_by: TEST_IDS.userA,
    created_at: FIXED_TIMESTAMP,
    updated_at: FIXED_TIMESTAMP,
    deleted_at: null as string | null,
    ...overrides,
  };
}
