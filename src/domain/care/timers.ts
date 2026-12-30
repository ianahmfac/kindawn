export type NursingSide = 'left' | 'right';

/**
 * Timer snapshots mirror local_active_timers fields in data-model.md section 3.2:
 * started_at, active_side, left_seconds, right_seconds, updated_at. Nursing accrues
 * elapsed time into the active side; pump tracks time from started_at and has no side.
 */
export type NursingTimer = {
  kind: 'nursing';
  startedAt: string;
  activeSide: NursingSide;
  leftSeconds: number;
  rightSeconds: number;
  updatedAt: string;
};

export type PumpTimer = {
  kind: 'pump';
  startedAt: string;
  activeSide: null;
  leftSeconds: number;
  rightSeconds: number;
  updatedAt: string;
};

export type ActiveTimer = NursingTimer | PumpTimer;

export type NursingTimerElapsed = {
  leftSeconds: number;
  rightSeconds: number;
  totalSeconds: number;
};

export type NursingFeedingDraft = {
  method: 'nursing';
  startedAt: string;
  endedAt: string;
  leftSeconds: number;
  rightSeconds: number;
};

export type PumpDraft = {
  startedAt: string;
  endedAt: string;
};

function timestampMs(value: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new RangeError(`Invalid timestamp: ${value}`);
  }
  return ms;
}

function iso(value: string): string {
  return new Date(timestampMs(value)).toISOString();
}

function wholeElapsedSeconds(fromMs: number, toMs: number): number {
  return Math.max(0, Math.floor((toMs - fromMs) / 1000));
}

export function startNursingTimer(startedAt: string, side: NursingSide = 'left'): NursingTimer {
  const startedIso = iso(startedAt);
  return {
    kind: 'nursing',
    startedAt: startedIso,
    activeSide: side,
    leftSeconds: 0,
    rightSeconds: 0,
    updatedAt: startedIso,
  };
}

export function startPumpTimer(startedAt: string): PumpTimer {
  const startedIso = iso(startedAt);
  return {
    kind: 'pump',
    startedAt: startedIso,
    activeSide: null,
    leftSeconds: 0,
    rightSeconds: 0,
    updatedAt: startedIso,
  };
}

export function elapsedNursingSeconds(timer: NursingTimer, now: string): NursingTimerElapsed {
  const delta = wholeElapsedSeconds(timestampMs(timer.updatedAt), timestampMs(now));
  const leftSeconds = timer.leftSeconds + (timer.activeSide === 'left' ? delta : 0);
  const rightSeconds = timer.rightSeconds + (timer.activeSide === 'right' ? delta : 0);
  return {
    leftSeconds,
    rightSeconds,
    totalSeconds: leftSeconds + rightSeconds,
  };
}

export function elapsedPumpSeconds(timer: PumpTimer, now: string): number {
  return wholeElapsedSeconds(timestampMs(timer.startedAt), timestampMs(now));
}

/** Persists accrued whole seconds at `now` without changing the active side. */
export function snapshotNursingTimer(timer: NursingTimer, now: string): NursingTimer {
  const elapsed = elapsedNursingSeconds(timer, now);
  return {
    ...timer,
    leftSeconds: elapsed.leftSeconds,
    rightSeconds: elapsed.rightSeconds,
    updatedAt: iso(now),
  };
}

export function switchNursingSide(timer: NursingTimer, now: string): NursingTimer {
  const snapshot = snapshotNursingTimer(timer, now);
  return {
    ...snapshot,
    activeSide: snapshot.activeSide === 'left' ? 'right' : 'left',
  };
}

export function finishNursingTimer(timer: NursingTimer, now: string): NursingFeedingDraft {
  const elapsed = elapsedNursingSeconds(timer, now);
  return {
    method: 'nursing',
    startedAt: timer.startedAt,
    endedAt: iso(now),
    leftSeconds: elapsed.leftSeconds,
    rightSeconds: elapsed.rightSeconds,
  };
}

export function finishPumpTimer(timer: PumpTimer, now: string): PumpDraft {
  return {
    startedAt: timer.startedAt,
    endedAt: iso(now),
  };
}

/** Formats elapsed seconds as MM:SS or H:MM:SS for timer displays. */
export function formatElapsedTimer(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const two = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${two(minutes)}:${two(seconds)}`;
}

export type { PumpDraft as PumpTimerDraft };
