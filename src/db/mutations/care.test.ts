import { TEST_IDS } from '../../../tests/fixtures/factories';
import { createInMemoryLocalDatabase } from '../../../tests/fixtures/local-db';

import {
  createDiaperChange,
  createFeeding,
  createPumpSession,
  createSleepSession,
  softDeleteDiaperChange,
  softDeleteFeeding,
  softDeletePumpSession,
  softDeleteSleepSession,
  undoCareMutation,
  updateDiaperChange,
  updateFeeding,
  updatePumpSession,
  updateSleepSession,
} from './care';

// Care columns referenced from data-model.md sections 2.7-2.10:
// feedings.method/started_at/ended_at/left_seconds/right_seconds/bottle_ml/note,
// pump_sessions.left_ml/right_ml/note, diaper_changes.kind/occurred_at/note,
// sleep_sessions.started_at/ended_at/note, plus deleted_at soft delete.

const NOW = '2026-12-30T01:02:03.000Z';
const LATER = '2026-12-30T01:05:00.000Z';
const START = '2026-12-30T00:50:00.000Z';
const END = '2026-12-30T01:00:00.000Z';

function createLocalDb() {
  return createInMemoryLocalDatabase();
}

function ids(...values: string[]) {
  let index = 0;
  return () => values[index++] ?? `missing-${index}`;
}

function readRow(
  db: ReturnType<typeof createLocalDb>['db'],
  table: string,
  id: string,
): Record<string, unknown> | undefined {
  return db.prepare(`select * from ${table} where id = ?`).get(id) as
    Record<string, unknown> | undefined;
}

const FEEDING_ID = '30000000-0000-7000-8000-000000000001';
const PUMP_ID = '30000000-0000-7000-8000-000000000002';
const DIAPER_ID = '30000000-0000-7000-8000-000000000003';
const SLEEP_ID = '30000000-0000-7000-8000-000000000004';
const SLEEP_DONE_ID = '30000000-0000-7000-8000-000000000005';

describe('care mutations', () => {
  it('creates, updates, soft-deletes, and restores a feeding with snapshots', async () => {
    const local = createLocalDb();
    try {
      const created = await createFeeding(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          feeding: {
            method: 'nursing',
            startedAt: START,
            endedAt: END,
            leftSeconds: 300,
            rightSeconds: 300,
            note: 'sesi pagi',
          },
        },
        { now: NOW, generateId: ids(FEEDING_ID) },
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      expect(created.value.snapshot).toMatchObject({
        table: 'feedings',
        id: FEEDING_ID,
        userId: TEST_IDS.userA,
        previous: null,
      });
      expect(created.value.row).toMatchObject({
        id: FEEDING_ID,
        space_id: TEST_IDS.space,
        child_id: TEST_IDS.child,
        method: 'nursing',
        started_at: START,
        ended_at: END,
        left_seconds: 300,
        right_seconds: 300,
        bottle_ml: null,
        note: 'sesi pagi',
        created_by: TEST_IDS.userA,
        updated_by: TEST_IDS.userA,
        created_at: NOW,
        updated_at: NOW,
        deleted_at: null,
      });
      expect(readRow(local.db, 'feedings', FEEDING_ID)).toMatchObject({
        method: 'nursing',
        note: 'sesi pagi',
        deleted_at: null,
      });

      const updated = await updateFeeding(
        local.executor,
        {
          id: FEEDING_ID,
          userId: TEST_IDS.userA,
          feeding: {
            method: 'bottle_breast',
            startedAt: START,
            bottleMl: 120,
            note: 'diganti botol',
          },
        },
        { now: LATER },
      );
      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      expect(updated.value.snapshot.previous).toMatchObject({
        method: 'nursing',
        note: 'sesi pagi',
        deleted_at: null,
      });
      expect(updated.value.row).toMatchObject({
        method: 'bottle_breast',
        left_seconds: 0,
        right_seconds: 0,
        bottle_ml: 120,
        note: 'diganti botol',
        space_id: TEST_IDS.space,
        child_id: TEST_IDS.child,
        created_by: TEST_IDS.userA,
        created_at: NOW,
        updated_by: TEST_IDS.userA,
        updated_at: LATER,
      });

      const deleted = await softDeleteFeeding(
        local.executor,
        { id: FEEDING_ID, userId: TEST_IDS.userA },
        { now: LATER },
      );
      expect(deleted.ok).toBe(true);
      if (!deleted.ok) return;
      expect(deleted.value.row.deleted_at).toBe(LATER);
      expect(readRow(local.db, 'feedings', FEEDING_ID)).toMatchObject({ deleted_at: LATER });

      const secondDelete = await softDeleteFeeding(local.executor, {
        id: FEEDING_ID,
        userId: TEST_IDS.userA,
      });
      expect(secondDelete).toEqual({ ok: false, error: { code: 'not_found' } });

      const restored = await undoCareMutation(local.executor, deleted.value.snapshot, {
        now: '2026-12-30T01:06:00.000Z',
      });
      expect(restored).toMatchObject({
        ok: true,
        value: {
          status: 'restored',
          row: {
            method: 'bottle_breast',
            bottle_ml: 120,
            note: 'diganti botol',
            deleted_at: null,
          },
        },
      });
      expect(readRow(local.db, 'feedings', FEEDING_ID)).toMatchObject({
        deleted_at: null,
        bottle_ml: 120,
      });

      const undoUpdate = await undoCareMutation(local.executor, updated.value.snapshot, {
        now: '2026-12-30T01:07:00.000Z',
      });
      expect(undoUpdate.ok).toBe(true);
      expect(readRow(local.db, 'feedings', FEEDING_ID)).toMatchObject({
        method: 'nursing',
        left_seconds: 300,
        right_seconds: 300,
        bottle_ml: null,
        note: 'sesi pagi',
      });

      const undoCreate = await undoCareMutation(local.executor, created.value.snapshot, {
        now: '2026-12-30T01:08:00.000Z',
      });
      expect(undoCreate).toMatchObject({
        ok: true,
        value: { status: 'soft_deleted' },
      });
      const rowAfterUndoCreate = readRow(local.db, 'feedings', FEEDING_ID);
      expect(rowAfterUndoCreate).toMatchObject({ deleted_at: '2026-12-30T01:08:00.000Z' });
      expect(rowAfterUndoCreate).toBeDefined();
    } finally {
      local.close();
    }
  });

  it('rejects invalid feeding edits without touching stored rows', async () => {
    const local = createLocalDb();
    try {
      await createFeeding(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          feeding: { method: 'bottle_formula', startedAt: START, bottleMl: 90 },
        },
        { now: NOW, generateId: ids(FEEDING_ID) },
      );

      const invalid = await updateFeeding(
        local.executor,
        {
          id: FEEDING_ID,
          userId: TEST_IDS.userA,
          feeding: { method: 'bottle_formula', startedAt: START, bottleMl: 0 },
        },
        { now: LATER },
      );
      expect(invalid).toEqual({
        ok: false,
        error: { code: 'validation_failed', field: 'bottleMl', validationCode: 'out_of_range' },
      });
      expect(readRow(local.db, 'feedings', FEEDING_ID)).toMatchObject({
        bottle_ml: 90,
        updated_at: NOW,
      });

      expect(
        await updateFeeding(
          local.executor,
          {
            id: 'ffffffff-ffff-7fff-8fff-ffffffffffff',
            userId: TEST_IDS.userA,
            feeding: { method: 'bottle_formula', startedAt: START, bottleMl: 90 },
          },
          { now: LATER },
        ),
      ).toEqual({ ok: false, error: { code: 'not_found' } });

      expect(
        await createFeeding(
          local.executor,
          {
            spaceId: TEST_IDS.space,
            childId: TEST_IDS.child,
            userId: TEST_IDS.userA,
            feeding: { method: 'bottle_formula', startedAt: START, bottleMl: 90 },
          },
          { now: 'not-a-date' },
        ),
      ).toEqual({ ok: false, error: { code: 'invalid_timestamp' } });
    } finally {
      local.close();
    }
  });

  it('creates, updates, soft-deletes, and restores pump sessions', async () => {
    const local = createLocalDb();
    try {
      const created = await createPumpSession(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          pump: { startedAt: START, endedAt: END, leftMl: 60, rightMl: 50, note: 'pagi' },
        },
        { now: NOW, generateId: ids(PUMP_ID) },
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;

      const updated = await updatePumpSession(
        local.executor,
        {
          id: PUMP_ID,
          userId: TEST_IDS.userB,
          pump: { startedAt: START, endedAt: END, leftMl: 70, rightMl: 60, note: 'diperbarui' },
        },
        { now: LATER },
      );
      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      expect(updated.value.row).toMatchObject({
        left_ml: 70,
        right_ml: 60,
        note: 'diperbarui',
        updated_by: TEST_IDS.userB,
        created_by: TEST_IDS.userA,
        updated_at: LATER,
      });

      const invalid = await createPumpSession(local.executor, {
        spaceId: TEST_IDS.space,
        childId: TEST_IDS.child,
        userId: TEST_IDS.userA,
        pump: { startedAt: START, leftMl: 0, rightMl: 0 },
      });
      expect(invalid).toEqual({
        ok: false,
        error: { code: 'validation_failed', field: 'volume', validationCode: 'volume_required' },
      });

      const deleted = await softDeletePumpSession(
        local.executor,
        { id: PUMP_ID, userId: TEST_IDS.userA },
        { now: LATER },
      );
      expect(deleted.ok).toBe(true);
      if (!deleted.ok) return;
      expect(deleted.value.row.deleted_at).toBe(LATER);

      const undone = await undoCareMutation(local.executor, deleted.value.snapshot, {
        now: '2026-12-30T01:06:00.000Z',
      });
      expect(undone.ok).toBe(true);
      expect(readRow(local.db, 'pump_sessions', PUMP_ID)).toMatchObject({
        left_ml: 70,
        right_ml: 60,
        note: 'diperbarui',
        deleted_at: null,
      });
    } finally {
      local.close();
    }
  });

  it('creates, updates, soft-deletes, and restores diaper changes', async () => {
    const local = createLocalDb();
    try {
      const created = await createDiaperChange(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          diaper: { occurredAt: START, kind: 'wet', note: null },
        },
        { now: NOW, generateId: ids(DIAPER_ID) },
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      expect(created.value.row).toMatchObject({
        occurred_at: START,
        kind: 'wet',
        note: null,
        deleted_at: null,
      });

      const updated = await updateDiaperChange(
        local.executor,
        {
          id: DIAPER_ID,
          userId: TEST_IDS.userA,
          diaper: { occurredAt: END, kind: 'mixed', note: 'dua kali' },
        },
        { now: LATER },
      );
      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      expect(updated.value.row).toMatchObject({
        occurred_at: END,
        kind: 'mixed',
        note: 'dua kali',
        updated_at: LATER,
      });

      const invalidKind = await updateDiaperChange(local.executor, {
        id: DIAPER_ID,
        userId: TEST_IDS.userA,
        diaper: { occurredAt: END, kind: 'unknown' as never },
      });
      expect(invalidKind).toEqual({
        ok: false,
        error: { code: 'validation_failed', field: 'kind', validationCode: 'invalid_kind' },
      });

      const deleted = await softDeleteDiaperChange(
        local.executor,
        { id: DIAPER_ID, userId: TEST_IDS.userA },
        { now: LATER },
      );
      expect(deleted.ok).toBe(true);
      if (!deleted.ok) return;
      expect(deleted.value.row.deleted_at).toBe(LATER);

      const undone = await undoCareMutation(local.executor, deleted.value.snapshot, {
        now: '2026-12-30T01:06:00.000Z',
      });
      expect(undone.ok).toBe(true);
      expect(readRow(local.db, 'diaper_changes', DIAPER_ID)).toMatchObject({
        kind: 'mixed',
        note: 'dua kali',
        deleted_at: null,
      });
    } finally {
      local.close();
    }
  });

  it('allows one active sleep per child and soft-deletes or restores sleep sessions', async () => {
    const local = createLocalDb();
    try {
      const active = await createSleepSession(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          sleep: { startedAt: START, endedAt: null, note: null },
        },
        { now: NOW, generateId: ids(SLEEP_ID) },
      );
      expect(active.ok).toBe(true);
      if (!active.ok) return;

      const secondActive = await createSleepSession(local.executor, {
        spaceId: TEST_IDS.space,
        childId: TEST_IDS.child,
        userId: TEST_IDS.userA,
        sleep: { startedAt: START, endedAt: null },
      });
      expect(secondActive).toEqual({ ok: false, error: { code: 'active_sleep_exists' } });

      const completed = await createSleepSession(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          sleep: { startedAt: START, endedAt: END, note: 'tidur pagi' },
        },
        { now: NOW, generateId: ids(SLEEP_DONE_ID) },
      );
      expect(completed.ok).toBe(true);

      const sameTime = await updateSleepSession(local.executor, {
        id: SLEEP_DONE_ID,
        userId: TEST_IDS.userA,
        sleep: { startedAt: START, endedAt: START, note: null },
      });
      expect(sameTime).toEqual({
        ok: false,
        error: {
          code: 'validation_failed',
          field: 'endedAt',
          validationCode: 'ended_before_started',
        },
      });

      const stopped = await updateSleepSession(
        local.executor,
        {
          id: SLEEP_ID,
          userId: TEST_IDS.userB,
          sleep: { startedAt: START, endedAt: END, note: 'bangun' },
        },
        { now: LATER },
      );
      expect(stopped.ok).toBe(true);
      if (!stopped.ok) return;
      expect(stopped.value.row).toMatchObject({
        started_at: START,
        ended_at: END,
        note: 'bangun',
        deleted_at: null,
      });

      const reopened = await updateSleepSession(local.executor, {
        id: SLEEP_DONE_ID,
        userId: TEST_IDS.userA,
        sleep: { startedAt: START, endedAt: null, note: null },
      });
      expect(reopened.ok).toBe(true);

      // Another active sleep now conflicts with reopening the completed one.
      await createSleepSession(
        local.executor,
        {
          spaceId: TEST_IDS.space,
          childId: TEST_IDS.child,
          userId: TEST_IDS.userA,
          sleep: { startedAt: END, endedAt: null },
        },
        { now: NOW, generateId: ids('30000000-0000-7000-8000-000000000006') },
      );
      const conflict = await updateSleepSession(local.executor, {
        id: SLEEP_ID,
        userId: TEST_IDS.userA,
        sleep: { startedAt: START, endedAt: null },
      });
      expect(conflict).toEqual({ ok: false, error: { code: 'active_sleep_exists' } });

      const deleted = await softDeleteSleepSession(
        local.executor,
        { id: SLEEP_DONE_ID, userId: TEST_IDS.userA },
        { now: LATER },
      );
      expect(deleted.ok).toBe(true);
      if (!deleted.ok) return;
      expect(deleted.value.row.deleted_at).toBe(LATER);

      const undone = await undoCareMutation(local.executor, deleted.value.snapshot, {
        now: '2026-12-30T01:06:00.000Z',
      });
      expect(undone).toMatchObject({ ok: true, value: { status: 'restored' } });

      expect(
        await undoCareMutation(local.executor, {
          table: 'feedings',
          id: 'ffffffff-ffff-7fff-8fff-ffffffffffff',
          userId: TEST_IDS.userA,
          previous: null,
          current: null,
        }),
      ).toEqual({ ok: false, error: { code: 'not_found' } });
    } finally {
      local.close();
    }
  });
});
