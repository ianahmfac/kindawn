import {
  BOTTLE_VOLUME_PRESETS_ML,
  DEFAULT_BOTTLE_ML,
  DEFAULT_BOTTLE_TYPE,
  DURATION_PRESETS_SECONDS,
  buildQuickBottleFeeding,
  buildQuickDiaperChange,
  buildSleepStart,
  buildSleepStop,
  needsSleepReview,
  resolveBottleDefaults,
  stepBottleVolume,
} from './defaults';
import { validateDiaperInput, validateFeedingInput, validateSleepInput } from './validation';

const NOW = '2026-12-30T01:02:03.000Z';
const END = '2026-12-30T01:15:00.000Z';
const LATER = '2026-12-30T02:00:00.000Z';

describe('care quick-log defaults and presets', () => {
  it('resolves remembered bottle defaults with safe fallbacks for invalid or missing values', () => {
    expect(resolveBottleDefaults({ lastBottleType: null, lastBottleMl: null })).toEqual({
      type: DEFAULT_BOTTLE_TYPE,
      volumeMl: DEFAULT_BOTTLE_ML,
    });
    expect(resolveBottleDefaults({ lastBottleType: 'bottle_formula', lastBottleMl: 150 })).toEqual({
      type: 'bottle_formula',
      volumeMl: 150,
    });
    expect(resolveBottleDefaults({ lastBottleType: 'bottle_breast', lastBottleMl: 9999 })).toEqual({
      type: 'bottle_breast',
      volumeMl: DEFAULT_BOTTLE_ML,
    });
    expect(resolveBottleDefaults({ lastBottleType: null, lastBottleMl: 90 })).toEqual({
      type: DEFAULT_BOTTLE_TYPE,
      volumeMl: 90,
    });
  });

  it('exposes sorted volume and duration presets inside sanity bounds', () => {
    expect([...BOTTLE_VOLUME_PRESETS_ML].sort((a, b) => a - b)).toEqual([
      ...BOTTLE_VOLUME_PRESETS_ML,
    ]);
    expect(BOTTLE_VOLUME_PRESETS_ML).toContain(DEFAULT_BOTTLE_ML);
    for (const volume of BOTTLE_VOLUME_PRESETS_ML) {
      expect(Number.isInteger(volume)).toBe(true);
      expect(volume).toBeGreaterThanOrEqual(1);
      expect(volume).toBeLessThanOrEqual(2000);
    }

    expect([...DURATION_PRESETS_SECONDS].sort((a, b) => a - b)).toEqual([
      ...DURATION_PRESETS_SECONDS,
    ]);
    for (const seconds of DURATION_PRESETS_SECONDS) {
      expect(Number.isInteger(seconds)).toBe(true);
      expect(seconds).toBeGreaterThanOrEqual(1);
      expect(seconds).toBeLessThanOrEqual(21600);
    }
  });

  it('steps bottle volume in 10 ml increments and clamps to sanity limits', () => {
    expect(stepBottleVolume(120, 'up')).toBe(130);
    expect(stepBottleVolume(120, 'down')).toBe(110);
    expect(stepBottleVolume(1995, 'up')).toBe(2000);
    expect(stepBottleVolume(4, 'down')).toBe(1);
  });

  it('builds one-tap bottle and diaper drafts using the current time', () => {
    const bottle = buildQuickBottleFeeding(
      { lastBottleType: 'bottle_formula', lastBottleMl: 150 },
      NOW,
    );
    expect(bottle).toEqual({
      method: 'bottle_formula',
      startedAt: NOW,
      bottleMl: 150,
    });
    expect(validateFeedingInput(bottle, { now: NOW }).ok).toBe(true);

    const diaper = buildQuickDiaperChange('wet', NOW);
    expect(diaper).toEqual({ occurredAt: NOW, kind: 'wet', note: null });
    expect(validateDiaperInput(diaper, { now: NOW }).ok).toBe(true);
  });

  it('builds sleep start and stop times and flags completions over 24 hours for review', () => {
    const start = buildSleepStart(NOW);
    expect(start).toEqual({ startedAt: NOW, endedAt: null, note: null });
    expect(validateSleepInput(start, { now: NOW }).ok).toBe(true);

    const stop = buildSleepStop(NOW, END);
    expect(stop).toEqual({ startedAt: NOW, endedAt: END, note: null });
    expect(validateSleepInput(stop, { now: LATER }).ok).toBe(true);

    const exactlyOneDayLater = '2026-12-31T01:02:03.000Z';
    const beyondOneDay = '2026-12-31T01:02:04.000Z';
    expect(needsSleepReview(NOW, END)).toBe(false);
    expect(needsSleepReview(NOW, exactlyOneDayLater)).toBe(false);
    expect(needsSleepReview(NOW, beyondOneDay)).toBe(true);
    expect(needsSleepReview(END, NOW)).toBe(false);
  });
});
