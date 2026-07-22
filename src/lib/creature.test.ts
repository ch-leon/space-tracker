import { describe, expect, it } from 'vitest'
import {
  CARE_COSTS,
  DECAY_HOURS,
  LOW_STAT_THRESHOLD,
  STAT_FOR_ACTION,
  computeStat,
  computeStats,
  moodFor,
} from './creature'
import type { Creature, CreatureCareEvent } from '../types'

const T0 = '2026-07-15T08:00:00.000Z'

function hoursAfter(iso: string, h: number): string {
  return new Date(Date.parse(iso) + h * 3_600_000).toISOString()
}

const creature: Creature = {
  id: 'cr_1',
  childId: 'c1',
  speciesKey: 'ember',
  name: 'Blaze',
  createdAt: T0,
}

function careEvent(action: CreatureCareEvent['action'], at: string): CreatureCareEvent {
  return { id: `ev_${action}_${at}`, creatureId: 'cr_1', action, at }
}

describe('constants', () => {
  it('actions map onto their stats', () => {
    expect(STAT_FOR_ACTION).toEqual({ feed: 'hunger', clean: 'cleanliness', train: 'energy' })
  })

  it('costs match the spec (feed 2, clean 2, train 3)', () => {
    expect(CARE_COSTS).toEqual({ feed: 2, clean: 2, train: 3 })
  })
})

describe('computeStat', () => {
  it('is 100 immediately after care', () => {
    expect(computeStat(T0, T0, 24)).toBe(100)
  })

  it('decays linearly to 0 over the configured hours', () => {
    expect(computeStat(T0, hoursAfter(T0, 12), 24)).toBe(50)
    expect(computeStat(T0, hoursAfter(T0, 24), 24)).toBe(0)
  })

  it('clamps at 0 after the decay window', () => {
    expect(computeStat(T0, hoursAfter(T0, 48), 24)).toBe(0)
  })

  it('clamps at 100 if the care timestamp is in the future (clock skew)', () => {
    expect(computeStat(hoursAfter(T0, 1), T0, 24)).toBe(100)
  })
})

describe('computeStats', () => {
  it('uses createdAt as the decay origin when there are no care events', () => {
    const stats = computeStats(creature, [], hoursAfter(T0, DECAY_HOURS.hunger))
    expect(stats.hunger).toBe(0)
  })

  it('uses the most recent matching care event per stat', () => {
    const events = [
      careEvent('feed', hoursAfter(T0, 1)),
      careEvent('feed', hoursAfter(T0, 5)), // most recent feed
      careEvent('clean', hoursAfter(T0, 2)),
    ]
    const now = hoursAfter(T0, 5)
    const stats = computeStats(creature, events, now)
    expect(stats.hunger).toBe(100) // fed right now
    expect(stats.cleanliness).toBeLessThan(100) // cleaned 3h ago
    expect(stats.energy).toBeLessThan(stats.cleanliness) // never trained, decaying since T0
  })

  it('ignores events belonging to other creatures', () => {
    const foreign: CreatureCareEvent = { id: 'x', creatureId: 'cr_OTHER', action: 'feed', at: hoursAfter(T0, 5) }
    const stats = computeStats(creature, [foreign], hoursAfter(T0, 5))
    expect(stats.hunger).toBeLessThan(100)
  })
})

describe('computeStat with away intervals (stat freeze)', () => {
  it('subtracts away time that overlaps the decay window', () => {
    // 12h elapsed, but 4h of it away → decays as if 8h passed: 100 - (100/24)*8 ≈ 67
    const away = [{ fromMs: Date.parse(hoursAfter(T0, 2)), toMs: Date.parse(hoursAfter(T0, 6)) }]
    expect(computeStat(T0, hoursAfter(T0, 12), 24, away)).toBeCloseTo(100 - (100 / 24) * 8, 5)
  })

  it('clips intervals extending past now (mid-trip freeze)', () => {
    // 4h elapsed, away from 2h onward (trip still running) → only 2h of decay
    const away = [{ fromMs: Date.parse(hoursAfter(T0, 2)), toMs: Date.parse(hoursAfter(T0, 8)) }]
    expect(computeStat(T0, hoursAfter(T0, 4), 24, away)).toBeCloseTo(100 - (100 / 24) * 2, 5)
  })

  it('ignores intervals entirely before the last care time', () => {
    const away = [{ fromMs: Date.parse(hoursAfter(T0, -5)), toMs: Date.parse(hoursAfter(T0, -1)) }]
    expect(computeStat(T0, hoursAfter(T0, 12), 24, away)).toBe(50)
  })
})

describe('computeStats passes away intervals through', () => {
  it('freezes all three stats during a trip', () => {
    const away = [{ fromMs: Date.parse(T0), toMs: Date.parse(hoursAfter(T0, 12)) }]
    const stats = computeStats(creature, [], hoursAfter(T0, 12), away)
    expect(stats.hunger).toBe(100)
    expect(stats.cleanliness).toBe(100)
    expect(stats.energy).toBe(100)
  })
})

describe('moodFor', () => {
  it('is happy when every stat is above the low threshold', () => {
    expect(moodFor({ hunger: 100, cleanliness: 100, energy: 100 })).toBe('happy')
    expect(moodFor({ hunger: LOW_STAT_THRESHOLD + 1, cleanliness: 50, energy: 50 })).toBe('happy')
  })

  it('reflects the lowest low stat', () => {
    expect(moodFor({ hunger: 10, cleanliness: 80, energy: 80 })).toBe('hungry')
    expect(moodFor({ hunger: 80, cleanliness: 10, energy: 80 })).toBe('dirty')
    expect(moodFor({ hunger: 80, cleanliness: 80, energy: 10 })).toBe('tired')
  })

  it('breaks ties in priority order hunger > cleanliness > energy', () => {
    expect(moodFor({ hunger: 0, cleanliness: 0, energy: 0 })).toBe('hungry')
    expect(moodFor({ hunger: 50, cleanliness: 0, energy: 0 })).toBe('dirty')
  })
})
