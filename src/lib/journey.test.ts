// src/lib/journey.test.ts
import { describe, expect, it } from 'vitest'
import { JOURNEY_MILESTONES, journeyState, newlyPassedMilestones } from './journey'

describe('journeyState', () => {
  it('maps pct to a 0..1 x position', () => {
    expect(journeyState(0).x).toBe(0)
    expect(journeyState(50).x).toBe(0.5)
    expect(journeyState(100).x).toBe(1)
  })

  it('clamps out-of-range pct', () => {
    expect(journeyState(-20).x).toBe(0)
    expect(journeyState(140).x).toBe(1)
    expect(journeyState(140).landed).toBe(true)
  })

  it('is landed only at 100 or more', () => {
    expect(journeyState(99.9).landed).toBe(false)
    expect(journeyState(100).landed).toBe(true)
  })

  it('exposes the three milestones with passed state, inclusive at the boundary', () => {
    expect(JOURNEY_MILESTONES).toEqual([0.25, 0.5, 0.75])
    expect(journeyState(24.9).milestones.map((m) => m.passed)).toEqual([false, false, false])
    expect(journeyState(25).milestones.map((m) => m.passed)).toEqual([true, false, false])
    expect(journeyState(75).milestones.map((m) => m.passed)).toEqual([true, true, true])
  })

  it('milestones carry their track position', () => {
    expect(journeyState(0).milestones.map((m) => m.at)).toEqual([0.25, 0.5, 0.75])
  })
})

describe('newlyPassedMilestones', () => {
  it('returns nothing when progress holds or falls', () => {
    expect(newlyPassedMilestones(40, 40)).toEqual([])
    expect(newlyPassedMilestones(60, 40)).toEqual([])
  })

  it('lists only the bodies crossed in this step', () => {
    expect(newlyPassedMilestones(20, 30)).toEqual([0.25])
    expect(newlyPassedMilestones(10, 80)).toEqual([0.25, 0.5, 0.75])
    expect(newlyPassedMilestones(25, 25)).toEqual([])
    expect(newlyPassedMilestones(24.9, 25)).toEqual([0.25])
  })
})
