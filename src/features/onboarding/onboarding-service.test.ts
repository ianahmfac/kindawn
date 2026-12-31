import { TEST_IDS } from '../../../tests/fixtures/factories';
import { createInMemoryLocalDatabase } from '../../../tests/fixtures/local-db';
import { loadLocalPreferences } from '@/db/local-preferences';

import { createDefaultOnboardingBackend } from './onboarding-service';

describe('default onboarding backend local writes', () => {
  it('saves the child locally and sets active child and onboarding preferences', async () => {
    const local = createInMemoryLocalDatabase();
    try {
      const backend = createDefaultOnboardingBackend(async () => ({ powerSync: local.executor }));
      const created = await backend.createChild(
        {
          spaceId: TEST_IDS.space,
          name: 'Alya',
          birthDate: '2026-05-20',
          dueDate: null,
          sexForGrowth: 'female',
          timezone: 'Asia/Jakarta',
        },
        TEST_IDS.userA,
      );
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      expect(created.value.name).toBe('Alya');
      const row = local.db
        .prepare('select * from children where id = ?')
        .get(created.value.id) as Record<string, unknown>;
      expect(row).toMatchObject({
        space_id: TEST_IDS.space,
        name: 'Alya',
        birth_date: '2026-05-20',
        due_date: null,
        sex_for_growth: 'female',
        timezone: 'Asia/Jakarta',
        created_by: TEST_IDS.userA,
        deleted_at: null,
      });
      let prefs = await loadLocalPreferences(local.executor);
      expect(prefs.activeChildId).toBe(created.value.id);
      expect(await backend.isComplete()).toBe(false);
      expect(await backend.markComplete()).toEqual({ ok: true, value: undefined });
      prefs = await loadLocalPreferences(local.executor);
      expect(prefs.onboardingComplete).toBe(true);
    } finally {
      local.close();
    }
  });
});
