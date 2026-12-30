import { TEST_IDS } from '../../tests/fixtures/factories';
import { createInMemoryLocalDatabase } from '../../tests/fixtures/local-db';

import {
  discardTimer,
  finishNursingTimerToFeeding,
  finishPumpTimerToSession,
  getActiveTimer,
  listActiveTimers,
  snapshotActiveTimer,
  startTimer,
  switchNursingTimerSide,
} from './local-timers';

const T0 = '2026-12-30T01:00:00.000Z';
const T1 = '2026-12-30T01:02:03.000Z';
const T2 = '2026-12-30T01:05:00.000Z';
const T3 = '2026-12-30T01:06:00.000Z';
const NURSING_TIMER_ID = '20000000-0000-7000-8000-000000000001';
const PUMP_TIMER_ID = '20000000-0000-7000-8000-000000000002';
const OTHER_CHILD_ID = '33333333-3333-7333-8333-333333333333';

function createLocalDb() {
  return createInMemoryLocalDatabase();
}

// local_active_timers fields from data-model.md section 3.2:
// child_id, kind, started_at, active_side, left_seconds, right_seconds, updated_at.
describe('persisted local care timers', () => {
  it('starts one nursing and one pump timer per child and rejects duplicates', async () => {
    const local = createLocalDb();
    try {
      const nursing = await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'nursing', startedAt: T0, side: 'left' },
        { generateId: () => NURSING_TIMER_ID },
      );
      expect(nursing).toEqual({
        ok: true,
        value: {
          kind: 'nursing',
          startedAt: T0,
          activeSide: 'left',
          leftSeconds: 0,
          rightSeconds: 0,
          updatedAt: T0,
        },
      });

      const duplicate = await startTimer(local.executor, {
        childId: TEST_IDS.child,
        kind: 'nursing',
        startedAt: T1,
      });
      expect(duplicate).toEqual({ ok: false, error: { code: 'timer_already_running' } });

      const pump = await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'pump', startedAt: T0 },
        { generateId: () => PUMP_TIMER_ID },
      );
      expect(pump).toEqual({
        ok: true,
        value: {
          kind: 'pump',
          startedAt: T0,
          activeSide: null,
          leftSeconds: 0,
          rightSeconds: 0,
          updatedAt: T0,
        },
      });

      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'nursing')).toMatchObject({
        kind: 'nursing',
        activeSide: 'left',
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'pump')).toMatchObject({
        kind: 'pump',
        activeSide: null,
      });
      expect(await listActiveTimers(local.executor, TEST_IDS.child)).toHaveLength(2);
    } finally {
      local.close();
    }
  });

  it('switches sides, persists snapshots without double counting, and finishes into a feeding', async () => {
    const local = createLocalDb();
    try {
      await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'nursing', startedAt: T0 },
        { generateId: () => NURSING_TIMER_ID },
      );

      const right = await switchNursingTimerSide(local.executor, TEST_IDS.child, T1);
      expect(right).toEqual({
        ok: true,
        value: {
          kind: 'nursing',
          startedAt: T0,
          activeSide: 'right',
          leftSeconds: 123,
          rightSeconds: 0,
          updatedAt: T1,
        },
      });

      const stored = local.db
        .prepare(
          'select active_side, left_seconds, right_seconds, updated_at from local_active_timers',
        )
        .get() as Record<string, unknown>;
      expect(stored).toEqual({
        active_side: 'right',
        left_seconds: 123,
        right_seconds: 0,
        updated_at: T1,
      });

      const left = await switchNursingTimerSide(local.executor, TEST_IDS.child, T2);
      expect(left).toMatchObject({
        ok: true,
        value: { activeSide: 'left', leftSeconds: 123, rightSeconds: 177, updatedAt: T2 },
      });

      const snapshot = await snapshotActiveTimer(local.executor, TEST_IDS.child, 'nursing', T3);
      expect(snapshot).toMatchObject({
        ok: true,
        value: { activeSide: 'left', leftSeconds: 183, rightSeconds: 177, updatedAt: T3 },
      });
      const repeated = await snapshotActiveTimer(local.executor, TEST_IDS.child, 'nursing', T3);
      expect(repeated).toEqual(snapshot);

      const completed = await finishNursingTimerToFeeding(
        local.executor,
        {
          childId: TEST_IDS.child,
          spaceId: TEST_IDS.space,
          userId: TEST_IDS.userA,
          endedAt: T3,
          note: 'sesi pagi',
        },
        { now: T3, generateId: () => 'feeding-1' },
      );
      expect(completed).toEqual({
        ok: true,
        value: {
          feedingId: 'feeding-1',
          feeding: {
            method: 'nursing',
            startedAt: T0,
            endedAt: T3,
            leftSeconds: 183,
            rightSeconds: 177,
            bottleMl: null,
            milkItemId: null,
            note: 'sesi pagi',
          },
        },
      });

      const feedingRow = local.db
        .prepare('select * from feedings where id = ?')
        .get('feeding-1') as Record<string, unknown>;
      expect(feedingRow).toMatchObject({
        id: 'feeding-1',
        space_id: TEST_IDS.space,
        child_id: TEST_IDS.child,
        method: 'nursing',
        started_at: T0,
        ended_at: T3,
        left_seconds: 183,
        right_seconds: 177,
        bottle_ml: null,
        milk_item_id: null,
        note: 'sesi pagi',
        created_by: TEST_IDS.userA,
        updated_by: TEST_IDS.userA,
        created_at: T3,
        updated_at: T3,
        deleted_at: null,
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'nursing')).toBeNull();
      expect(
        await finishNursingTimerToFeeding(local.executor, {
          childId: TEST_IDS.child,
          spaceId: TEST_IDS.space,
          userId: TEST_IDS.userA,
          endedAt: T3,
        }),
      ).toEqual({ ok: false, error: { code: 'timer_not_found' } });
    } finally {
      local.close();
    }
  });

  it('keeps the timer active when finish validation fails, then discards on request', async () => {
    const local = createLocalDb();
    try {
      await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'nursing', startedAt: T0 },
        { generateId: () => NURSING_TIMER_ID },
      );

      const zeroDuration = await finishNursingTimerToFeeding(
        local.executor,
        {
          childId: TEST_IDS.child,
          spaceId: TEST_IDS.space,
          userId: TEST_IDS.userA,
          endedAt: T0,
        },
        { now: T0 },
      );
      expect(zeroDuration).toEqual({
        ok: false,
        error: {
          code: 'validation_failed',
          field: 'duration',
          validationCode: 'duration_required',
        },
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'nursing')).not.toBeNull();

      expect(await discardTimer(local.executor, TEST_IDS.child, 'nursing')).toEqual({
        ok: true,
        value: undefined,
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'nursing')).toBeNull();
      expect(await discardTimer(local.executor, TEST_IDS.child, 'nursing')).toEqual({
        ok: false,
        error: { code: 'timer_not_found' },
      });
    } finally {
      local.close();
    }
  });

  it('finishes a pump timer into a pump session and validates per-side millilitres', async () => {
    const local = createLocalDb();
    try {
      await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'pump', startedAt: T0 },
        { generateId: () => PUMP_TIMER_ID },
      );
      const snapshot = await snapshotActiveTimer(local.executor, TEST_IDS.child, 'pump', T1);
      expect(snapshot).toMatchObject({
        ok: true,
        value: { kind: 'pump', activeSide: null, leftSeconds: 0, rightSeconds: 0, updatedAt: T1 },
      });

      const invalid = await finishPumpTimerToSession(
        local.executor,
        {
          childId: TEST_IDS.child,
          spaceId: TEST_IDS.space,
          userId: TEST_IDS.userA,
          endedAt: T1,
          leftMl: 0,
          rightMl: 0,
        },
        { now: T1 },
      );
      expect(invalid).toEqual({
        ok: false,
        error: { code: 'validation_failed', field: 'volume', validationCode: 'volume_required' },
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'pump')).not.toBeNull();

      const completed = await finishPumpTimerToSession(
        local.executor,
        {
          childId: TEST_IDS.child,
          spaceId: TEST_IDS.space,
          userId: TEST_IDS.userA,
          endedAt: T1,
          leftMl: 60,
          rightMl: 50,
          note: 'pompa pagi',
        },
        { now: T1, generateId: () => 'pump-1' },
      );
      expect(completed).toEqual({
        ok: true,
        value: {
          pumpSessionId: 'pump-1',
          pump: {
            startedAt: T0,
            endedAt: T1,
            leftMl: 60,
            rightMl: 50,
            note: 'pompa pagi',
          },
        },
      });

      const pumpRow = local.db
        .prepare('select * from pump_sessions where id = ?')
        .get('pump-1') as Record<string, unknown>;
      expect(pumpRow).toMatchObject({
        id: 'pump-1',
        space_id: TEST_IDS.space,
        child_id: TEST_IDS.child,
        started_at: T0,
        ended_at: T1,
        left_ml: 60,
        right_ml: 50,
        note: 'pompa pagi',
        created_by: TEST_IDS.userA,
        created_at: T1,
        deleted_at: null,
      });
      expect(await getActiveTimer(local.executor, TEST_IDS.child, 'pump')).toBeNull();
    } finally {
      local.close();
    }
  });

  it('recovers original timers after an app kill and rejects invalid timestamps', async () => {
    const local = createLocalDb();
    try {
      await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'nursing', startedAt: T0, side: 'right' },
        { generateId: () => NURSING_TIMER_ID },
      );
      await startTimer(
        local.executor,
        { childId: TEST_IDS.child, kind: 'pump', startedAt: T0 },
        { generateId: () => PUMP_TIMER_ID },
      );

      // A fresh read simulates reopening the app against the same SQLite file.
      const recovered = await listActiveTimers(local.executor, TEST_IDS.child);
      expect(recovered).toEqual([
        {
          kind: 'nursing',
          startedAt: T0,
          activeSide: 'right',
          leftSeconds: 0,
          rightSeconds: 0,
          updatedAt: T0,
        },
        {
          kind: 'pump',
          startedAt: T0,
          activeSide: null,
          leftSeconds: 0,
          rightSeconds: 0,
          updatedAt: T0,
        },
      ]);

      expect(
        await startTimer(local.executor, {
          childId: OTHER_CHILD_ID,
          kind: 'nursing',
          startedAt: 'not-a-date',
        }),
      ).toEqual({ ok: false, error: { code: 'invalid_timestamp' } });

      expect(await switchNursingTimerSide(local.executor, TEST_IDS.child, 'not-a-date')).toEqual({
        ok: false,
        error: { code: 'invalid_timestamp' },
      });

      expect(
        await finishPumpTimerToSession(
          local.executor,
          {
            childId: TEST_IDS.child,
            spaceId: TEST_IDS.space,
            userId: TEST_IDS.userA,
            endedAt: 'not-a-date',
            leftMl: 40,
            rightMl: 0,
          },
          { now: T1 },
        ),
      ).toEqual({ ok: false, error: { code: 'invalid_timestamp' } });

      expect(await switchNursingTimerSide(local.executor, TEST_IDS.child, T1)).toMatchObject({
        ok: true,
        value: { activeSide: 'left', rightSeconds: 123, leftSeconds: 0 },
      });
    } finally {
      local.close();
    }
  });
});
