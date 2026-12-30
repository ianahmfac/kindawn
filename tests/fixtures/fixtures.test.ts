import { setLocalPreference, loadLocalPreferences } from '@/db/local-preferences';

import { createTestClock, FIXED_NOW } from './clock';
import { createTestChild, createTestFeeding, createTestMilkItem, TEST_IDS } from './factories';
import { createInMemoryLocalDatabase } from './local-db';
import { createMockSupabaseClient } from './mock-supabase';

describe('test fixtures', () => {
  it('provides a deterministic clock and valid row factories', () => {
    const clock = createTestClock();
    expect(clock.now().toISOString()).toBe(FIXED_NOW);
    clock.advance(1000);
    expect(clock.now().toISOString()).toBe('2026-12-30T01:02:04.000Z');

    const child = createTestChild({ name: 'Bima', sex_for_growth: 'male' });
    expect(child).toMatchObject({
      id: TEST_IDS.child,
      name: 'Bima',
      sex_for_growth: 'male',
      space_id: TEST_IDS.space,
    });
    expect(createTestFeeding().bottle_ml).toBe(120);
    expect(createTestMilkItem().status).toBe('stored');
  });

  it('runs real in-memory SQLite against the local preference store', async () => {
    const local = createInMemoryLocalDatabase();
    await setLocalPreference(local.executor, 'locale', 'en', {
      now: () => new Date(FIXED_NOW),
    });
    const preferences = await loadLocalPreferences(local.executor);
    expect(preferences.locale).toBe('en');
    local.close();
  });

  it('records mock Supabase upsert and update calls', async () => {
    const client = createMockSupabaseClient({
      upsertResponses: [{ data: [{ id: 'row-1' }], error: null, status: 201 }],
    });
    const response = await client.from('feedings').upsert({ id: 'row-1' }).select('id');
    expect(response.data).toEqual([{ id: 'row-1' }]);
    expect(client.state.calls).toEqual([
      { action: 'upsert', table: 'feedings', payload: { id: 'row-1' }, returning: 'id' },
    ]);
  });
});
