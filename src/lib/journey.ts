// Pure math for the Mission Strip rocket journey. UI-free so it is trivially testable
// (the stars.ts pattern) — the scene component consumes this and adds no logic.

export interface JourneyMilestone {
  /** Position along the track, 0..1. */
  at: number
  passed: boolean
}

export interface JourneyState {
  /** Rocket position along the track, 0..1 (pct clamped). */
  x: number
  landed: boolean
  milestones: JourneyMilestone[]
}

export const JOURNEY_MILESTONES: readonly number[] = [0.25, 0.5, 0.75]

/** Pause on the strip after docking before the full-day overlay. */
export const LANDING_BEAT_MS = 550

export function journeyState(pct: number): JourneyState {
  const clamped = Math.min(100, Math.max(0, pct))
  const x = clamped / 100
  return {
    x,
    landed: clamped >= 100,
    milestones: JOURNEY_MILESTONES.map((at) => ({ at, passed: x >= at })),
  }
}

/** Track positions (0..1) that flipped to passed between two percents. */
export function newlyPassedMilestones(prevPct: number, nextPct: number): number[] {
  const prev = journeyState(prevPct)
  const next = journeyState(nextPct)
  return next.milestones.filter((m, i) => m.passed && !prev.milestones[i].passed).map((m) => m.at)
}
