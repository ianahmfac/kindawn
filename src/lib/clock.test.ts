import { createFixedClock, systemClock } from './clock';

describe('Clock', () => {
  it('creates fixed mutable clocks for deterministic planning tests', () => {
    const clock = createFixedClock('2026-12-29T03:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-12-29T03:00:00.000Z');
    clock.advance(90 * 60 * 1000);
    expect(clock.now().toISOString()).toBe('2026-12-29T04:30:00.000Z');
    clock.set('2027-01-01T00:00:00.000Z');
    expect(clock.now().toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('rejects invalid timestamps', () => {
    expect(() => createFixedClock('not-a-date')).toThrow(RangeError);
  });

  it('exposes a system clock returning a real Date', () => {
    expect(systemClock.now()).toBeInstanceOf(Date);
    expect(Number.isFinite(systemClock.now().getTime())).toBe(true);
  });
});
