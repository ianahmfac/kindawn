import {
  elapsedNursingSeconds,
  elapsedPumpSeconds,
  finishNursingTimer,
  finishPumpTimer,
  formatElapsedTimer,
  snapshotNursingTimer,
  startNursingTimer,
  startPumpTimer,
  switchNursingSide,
} from './timers';
import { validateFeedingInput, validatePumpInput } from './validation';

// Active timer snapshots follow local_active_timers fields in data-model.md section 3.2:
// started_at, active_side, left_seconds, right_seconds, updated_at.
const T0 = '2026-12-30T01:00:00.000Z';
const T1 = '2026-12-30T01:02:03.000Z';
const T2 = '2026-12-30T01:05:00.000Z';
const T3 = '2026-12-30T01:06:00.000Z';
const NOW = '2026-12-30T01:10:00.000Z';

describe('care timer math', () => {
  it('starts a nursing timer on the chosen side with zero accrued seconds', () => {
    const timer = startNursingTimer(T0);
    expect(timer).toEqual({
      kind: 'nursing',
      startedAt: T0,
      activeSide: 'left',
      leftSeconds: 0,
      rightSeconds: 0,
      updatedAt: T0,
    });
    expect(startNursingTimer(T0, 'right').activeSide).toBe('right');
  });

  it('accounts elapsed seconds per side and switches sides without double counting', () => {
    const started = startNursingTimer(T0);
    expect(elapsedNursingSeconds(started, T1)).toEqual({
      leftSeconds: 123,
      rightSeconds: 0,
      totalSeconds: 123,
    });

    const switchedRight = switchNursingSide(started, T1);
    expect(switchedRight).toMatchObject({
      activeSide: 'right',
      leftSeconds: 123,
      rightSeconds: 0,
      updatedAt: T1,
    });
    expect(elapsedNursingSeconds(switchedRight, T2)).toEqual({
      leftSeconds: 123,
      rightSeconds: 177,
      totalSeconds: 300,
    });

    const switchedLeft = switchNursingSide(switchedRight, T2);
    expect(elapsedNursingSeconds(switchedLeft, T3)).toEqual({
      leftSeconds: 183,
      rightSeconds: 177,
      totalSeconds: 360,
    });
    expect(elapsedNursingSeconds(switchedLeft, T3)).toEqual(
      elapsedNursingSeconds(switchedLeft, T3),
    );
  });

  it('snapshots accrued seconds without switching sides and ignores backward clock steps', () => {
    const started = startNursingTimer(T0, 'right');
    const snapshot = snapshotNursingTimer(started, T1);
    expect(snapshot).toEqual({
      kind: 'nursing',
      startedAt: T0,
      activeSide: 'right',
      leftSeconds: 0,
      rightSeconds: 123,
      updatedAt: T1,
    });
    expect(elapsedNursingSeconds(snapshot, T1).totalSeconds).toBe(123);

    // A wall clock that jumps backwards must not subtract recorded time.
    const earlier = '2026-12-30T00:59:00.000Z';
    expect(elapsedNursingSeconds(snapshot, earlier)).toEqual({
      leftSeconds: 0,
      rightSeconds: 123,
      totalSeconds: 123,
    });
    const switched = switchNursingSide(started, T1);
    expect(switched).toMatchObject({
      activeSide: 'left',
      leftSeconds: 0,
      rightSeconds: 123,
    });
    expect(switchNursingSide(switched, T1)).toMatchObject({
      activeSide: 'right',
      leftSeconds: 0,
      rightSeconds: 123,
    });
  });

  it('finishes nursing into a feeding draft that validates against feedings rules', () => {
    const timer = switchNursingSide(switchNursingSide(startNursingTimer(T0), T1), T2);
    const draft = finishNursingTimer(timer, T3);
    expect(draft).toEqual({
      method: 'nursing',
      startedAt: T0,
      endedAt: T3,
      leftSeconds: 183,
      rightSeconds: 177,
    });
    expect(validateFeedingInput(draft, { now: NOW }).ok).toBe(true);
  });

  it('tracks pump elapsed time and finishes into a pump draft with per-side millilitres', () => {
    const timer = startPumpTimer(T0);
    expect(timer).toEqual({
      kind: 'pump',
      startedAt: T0,
      activeSide: null,
      leftSeconds: 0,
      rightSeconds: 0,
      updatedAt: T0,
    });
    expect(elapsedPumpSeconds(timer, '2026-12-30T01:07:30.000Z')).toBe(450);
    const draft = {
      ...finishPumpTimer(timer, T0.replace('01:00:00', '01:07:30')),
      leftMl: 60,
      rightMl: 50,
    };
    expect(draft).toEqual({
      startedAt: T0,
      endedAt: '2026-12-30T01:07:30.000Z',
      leftMl: 60,
      rightMl: 50,
    });
    expect(validatePumpInput(draft, { now: NOW }).ok).toBe(true);
  });

  it('formats elapsed seconds for timer displays', () => {
    expect(formatElapsedTimer(0)).toBe('00:00');
    expect(formatElapsedTimer(59)).toBe('00:59');
    expect(formatElapsedTimer(60)).toBe('01:00');
    expect(formatElapsedTimer(3599)).toBe('59:59');
    expect(formatElapsedTimer(3600)).toBe('1:00:00');
    expect(formatElapsedTimer(3661)).toBe('1:01:01');
    expect(formatElapsedTimer(-5)).toBe('00:00');
  });

  it('rejects invalid start timestamps', () => {
    expect(() => startNursingTimer('not-a-date')).toThrow(RangeError);
    expect(() => startPumpTimer('not-a-date')).toThrow(RangeError);
  });
});
