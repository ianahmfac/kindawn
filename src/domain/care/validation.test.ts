import {
  CARE_MAX_FUTURE_SKEW_MS,
  validateDiaperInput,
  validateFeedingInput,
  validatePumpInput,
  validateSleepInput,
} from './validation';

// Fixed reference time keeps clock-skew boundary tests deterministic.
const NOW = '2026-12-30T01:02:03.000Z';
const START = '2026-12-30T00:50:00.000Z';
const END = '2026-12-30T01:00:00.000Z';

describe('care input validation', () => {
  describe('feedings (data-model.md section 2.7)', () => {
    it('accepts a valid nursing feeding and normalizes defaults', () => {
      const result = validateFeedingInput(
        {
          method: 'nursing',
          startedAt: START,
          endedAt: END,
          leftSeconds: 300,
          rightSeconds: 300,
          note: '  sesi pagi  ',
        },
        { now: NOW },
      );

      expect(result).toEqual({
        ok: true,
        value: {
          method: 'nursing',
          startedAt: START,
          endedAt: END,
          leftSeconds: 300,
          rightSeconds: 300,
          bottleMl: null,
          milkItemId: null,
          note: '  sesi pagi  ',
        },
      });
    });

    it('rejects nursing without end time, duration, or valid shape', () => {
      expect(
        validateFeedingInput(
          { method: 'nursing', startedAt: START, leftSeconds: 300 },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'endedAt', code: 'ended_required' },
      });

      expect(
        validateFeedingInput(
          { method: 'nursing', startedAt: START, endedAt: END, leftSeconds: 0, rightSeconds: 0 },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'duration', code: 'duration_required' },
      });

      expect(
        validateFeedingInput(
          {
            method: 'nursing',
            startedAt: START,
            endedAt: END,
            leftSeconds: 21601,
            rightSeconds: 0,
          },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'leftSeconds', code: 'out_of_range' },
      });

      expect(
        validateFeedingInput(
          {
            method: 'nursing',
            startedAt: START,
            endedAt: END,
            leftSeconds: 15000,
            rightSeconds: 15000,
          },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'duration', code: 'out_of_range' },
      });

      expect(
        validateFeedingInput(
          { method: 'nursing', startedAt: START, endedAt: END, leftSeconds: 300, bottleMl: 90 },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'bottleMl', code: 'bottle_not_allowed' },
      });

      expect(
        validateFeedingInput(
          {
            method: 'nursing',
            startedAt: START,
            endedAt: END,
            leftSeconds: 300,
            milkItemId: '14141414-1414-7414-8414-141414141414',
          },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'milkItemId', code: 'milk_item_not_allowed' },
      });

      expect(
        validateFeedingInput(
          { method: 'nursing', startedAt: END, endedAt: START, leftSeconds: 300 },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'endedAt', code: 'ended_before_started' },
      });
    });

    it('accepts breast-milk and formula bottles and rejects invalid volumes or fields', () => {
      const breast = validateFeedingInput(
        {
          method: 'bottle_breast',
          startedAt: START,
          bottleMl: 120,
          milkItemId: '14141414-1414-7414-8414-141414141414',
        },
        { now: NOW },
      );
      expect(breast).toEqual({
        ok: true,
        value: {
          method: 'bottle_breast',
          startedAt: START,
          endedAt: null,
          leftSeconds: 0,
          rightSeconds: 0,
          bottleMl: 120,
          milkItemId: '14141414-1414-7414-8414-141414141414',
          note: null,
        },
      });

      const formula = validateFeedingInput(
        { method: 'bottle_formula', startedAt: START, endedAt: END, bottleMl: 90 },
        { now: NOW },
      );
      expect(formula.ok).toBe(true);

      expect(
        validateFeedingInput(
          {
            method: 'bottle_formula',
            startedAt: START,
            milkItemId: '14141414-1414-7414-8414-141414141414',
            bottleMl: 90,
          },
          { now: NOW },
        ),
      ).toEqual({
        ok: false,
        error: { field: 'milkItemId', code: 'milk_item_not_allowed' },
      });

      expect(
        validateFeedingInput({ method: 'bottle_breast', startedAt: START }, { now: NOW }),
      ).toEqual({
        ok: false,
        error: { field: 'bottleMl', code: 'bottle_volume_required' },
      });

      expect(
        validateFeedingInput(
          { method: 'bottle_breast', startedAt: START, bottleMl: 0 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'bottleMl', code: 'out_of_range' } });

      expect(
        validateFeedingInput(
          { method: 'bottle_breast', startedAt: START, bottleMl: 2001 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'bottleMl', code: 'out_of_range' } });

      expect(
        validateFeedingInput(
          { method: 'bottle_breast', startedAt: START, bottleMl: 100.5 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'bottleMl', code: 'invalid_number' } });

      expect(
        validateFeedingInput(
          { method: 'bottle_breast', startedAt: START, bottleMl: 90, leftSeconds: 30 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'leftSeconds', code: 'out_of_range' } });
    });

    it('rejects unknown methods, future timestamps beyond 5 minutes, and long notes', () => {
      expect(
        validateFeedingInput(
          { method: 'solid' as never, startedAt: START, bottleMl: 90 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'method', code: 'invalid_method' } });

      const skewEdge = new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS).toISOString();
      expect(
        validateFeedingInput(
          { method: 'bottle_formula', startedAt: skewEdge, bottleMl: 90 },
          { now: NOW },
        ).ok,
      ).toBe(true);

      const beyondSkew = new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS + 1000).toISOString();
      expect(
        validateFeedingInput(
          { method: 'bottle_formula', startedAt: beyondSkew, bottleMl: 90 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'startedAt', code: 'future_time' } });

      expect(
        validateFeedingInput(
          {
            method: 'bottle_formula',
            startedAt: START,
            endedAt: new Date(Date.parse(NOW) + 10 * 60 * 1000).toISOString(),
            bottleMl: 90,
          },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'endedAt', code: 'future_time' } });

      expect(
        validateFeedingInput(
          { method: 'bottle_formula', startedAt: START, bottleMl: 90, note: 'x'.repeat(501) },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'note', code: 'note_too_long' } });

      expect(
        validateFeedingInput(
          { method: 'bottle_formula', startedAt: 'not-a-date', bottleMl: 90 },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'startedAt', code: 'invalid_timestamp' } });
    });
  });

  describe('pump sessions (data-model.md section 2.8)', () => {
    it('accepts per-side millilitres within sanity limits', () => {
      expect(
        validatePumpInput(
          {
            startedAt: START,
            endedAt: END,
            leftMl: 60,
            rightMl: 50,
            note: null,
          },
          { now: NOW },
        ),
      ).toEqual({
        ok: true,
        value: {
          startedAt: START,
          endedAt: END,
          leftMl: 60,
          rightMl: 50,
          note: null,
        },
      });
    });

    it('rejects zero volume, out-of-range sides, invalid ranges, and long notes', () => {
      expect(validatePumpInput({ startedAt: START, leftMl: 0, rightMl: 0 }, { now: NOW })).toEqual({
        ok: false,
        error: { field: 'volume', code: 'volume_required' },
      });

      expect(
        validatePumpInput({ startedAt: START, leftMl: 1001, rightMl: 0 }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'leftMl', code: 'out_of_range' } });

      expect(
        validatePumpInput({ startedAt: START, leftMl: -1, rightMl: 60 }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'leftMl', code: 'out_of_range' } });

      expect(
        validatePumpInput({ startedAt: START, leftMl: 60.5, rightMl: 0 }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'leftMl', code: 'invalid_number' } });

      expect(
        validatePumpInput({ startedAt: END, endedAt: START, leftMl: 60, rightMl: 0 }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'endedAt', code: 'ended_before_started' } });

      expect(
        validatePumpInput(
          { startedAt: START, leftMl: 60, rightMl: 0, note: 'n'.repeat(501) },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'note', code: 'note_too_long' } });

      expect(
        validatePumpInput(
          {
            startedAt: new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS + 1000).toISOString(),
            leftMl: 60,
            rightMl: 0,
          },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'startedAt', code: 'future_time' } });
    });
  });

  describe('diaper changes (data-model.md section 2.9)', () => {
    it('accepts wet, dirty, and mixed changes', () => {
      for (const kind of ['wet', 'dirty', 'mixed'] as const) {
        const result = validateDiaperInput({ occurredAt: START, kind, note: null }, { now: NOW });
        expect(result).toEqual({
          ok: true,
          value: { occurredAt: START, kind, note: null },
        });
      }
    });

    it('rejects invalid kinds, future times, and long notes', () => {
      expect(
        validateDiaperInput({ occurredAt: START, kind: 'other' as never }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'kind', code: 'invalid_kind' } });

      expect(
        validateDiaperInput(
          {
            occurredAt: new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS + 1000).toISOString(),
            kind: 'wet',
          },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'occurredAt', code: 'future_time' } });

      expect(
        validateDiaperInput(
          { occurredAt: START, kind: 'wet', note: 'd'.repeat(501) },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'note', code: 'note_too_long' } });
    });
  });

  describe('sleep sessions (data-model.md section 2.10)', () => {
    it('accepts an active sleep with null ended_at and a completed sleep after start', () => {
      expect(validateSleepInput({ startedAt: START, endedAt: null }, { now: NOW })).toEqual({
        ok: true,
        value: { startedAt: START, endedAt: null, note: null },
      });

      expect(
        validateSleepInput({ startedAt: START, endedAt: END, note: 'tidur siang' }, { now: NOW }),
      ).toEqual({
        ok: true,
        value: { startedAt: START, endedAt: END, note: 'tidur siang' },
      });
    });

    it('rejects ended_at equal to or before started_at, future times, and long notes', () => {
      expect(validateSleepInput({ startedAt: START, endedAt: START }, { now: NOW })).toEqual({
        ok: false,
        error: { field: 'endedAt', code: 'ended_before_started' },
      });

      expect(validateSleepInput({ startedAt: END, endedAt: START }, { now: NOW })).toEqual({
        ok: false,
        error: { field: 'endedAt', code: 'ended_before_started' },
      });

      expect(
        validateSleepInput(
          {
            startedAt: new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS + 1000).toISOString(),
            endedAt: null,
          },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'startedAt', code: 'future_time' } });

      expect(
        validateSleepInput(
          {
            startedAt: START,
            endedAt: new Date(Date.parse(NOW) + CARE_MAX_FUTURE_SKEW_MS + 1000).toISOString(),
          },
          { now: NOW },
        ),
      ).toEqual({ ok: false, error: { field: 'endedAt', code: 'future_time' } });

      expect(
        validateSleepInput({ startedAt: START, endedAt: END, note: 's'.repeat(501) }, { now: NOW }),
      ).toEqual({ ok: false, error: { field: 'note', code: 'note_too_long' } });
    });
  });
});
