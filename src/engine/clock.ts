/**
 * Demo clock. The engine never reads the real time: callers pass real ms in
 * and get engine ms out, so tests and the demo share one code path.
 */
export interface DemoClock {
  speed: number
  realStartMs: number
  engineStartMs: number
}

export function createClock(speed: number, realStartMs: number, engineStartMs = 0): DemoClock {
  if (!(speed > 0) || !Number.isFinite(speed)) throw new RangeError('speed must be positive')
  return { speed, realStartMs, engineStartMs }
}

export function engineTime(clock: DemoClock, realNowMs: number): number {
  return clock.engineStartMs + (realNowMs - clock.realStartMs) * clock.speed
}

/** Multiplier that plays a full window in demoMs of real time (20 min in 90 s is about 13.3). */
export function speedFor(windowMs: number, demoMs: number): number {
  return windowMs / demoMs
}
