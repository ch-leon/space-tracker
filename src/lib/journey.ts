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

export function journeyState(pct: number): JourneyState {
  const clamped = Math.min(100, Math.max(0, pct))
  const x = clamped / 100
  return {
    x,
    landed: clamped >= 100,
    milestones: JOURNEY_MILESTONES.map((at) => ({ at, passed: x >= at })),
  }
}
