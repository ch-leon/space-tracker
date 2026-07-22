import { describe, expect, it } from 'vitest'
import {
  activeTrip,
  availableCharges,
  awayIntervalsFor,
  localDateOf,
  returnAtIso,
  souvenirFor,
  storyFor,
} from './adventure'
import { DESTINATIONS } from '../features/creature/destinations'
import type { Activity, Completion, CreatureAdventure } from '../types'

const T0 = '2026-07-22T08:00:00.000Z'
const hoursAfter = (iso: string, h: number) => new Date(Date.parse(iso) + h * 3_600_000).toISOString()

function adv(over: Partial<CreatureAdventure> = {}): CreatureAdventure {
  return { id: 'a1', creatureId: 'cr_1', destinationKey: 'crystal-caves', departedAt: T0, durationHours: 2, seed: 's1', ...over }
}

function task(over: Partial<Activity>): Activity {
  return {
    id: 'x',
    type: 'TASK',
    title: 't',
    timeBlock: 'MORNING',
    days: ['Wed'],
    icon: '⭐',
    stars: 5,
    assignees: ['c1'],
    ...over,
  } as Activity
}

const done = (activityId: string, date: string): Completion => ({ activityId, childId: 'c1', date })

describe('trip state', () => {
  it('activeTrip finds the in-flight adventure and ignores finished ones', () => {
    const trips = [adv({ id: 'old', departedAt: hoursAfter(T0, -5), durationHours: 2 }), adv({ id: 'now' })]
    expect(activeTrip(trips, 'cr_1', hoursAfter(T0, 1))?.id).toBe('now')
    expect(activeTrip(trips, 'cr_1', hoursAfter(T0, 3))).toBeUndefined()
    expect(activeTrip(trips, 'cr_OTHER', hoursAfter(T0, 1))).toBeUndefined()
  })

  it('returnAtIso is departure + duration', () => {
    expect(returnAtIso(adv())).toBe(hoursAfter(T0, 2))
  })
})

describe('availableCharges', () => {
  // 2026-07-22 is a Wednesday.
  const date = '2026-07-22'
  const dow = 'Wed'
  const activities = [
    task({ id: 'm1', timeBlock: 'MORNING' }),
    task({ id: 'm2', timeBlock: 'MORNING' }),
    task({ id: 'a1', timeBlock: 'AFTERNOON' }),
  ]

  it('is 0 when no block is fully complete', () => {
    const completions = [done('m1', date)] // m2 outstanding
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(0)
  })

  it('counts each fully completed block once', () => {
    const completions = [done('m1', date), done('m2', date), done('a1', date)]
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(2)
  })

  it('a block with zero assigned tasks never counts (BEDTIME here is empty)', () => {
    const completions = [done('m1', date), done('m2', date)]
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(1)
  })

  it("subtracts today's departures and floors at 0", () => {
    const completions = [done('m1', date), done('m2', date)]
    const departedToday = [adv({ departedAt: '2026-07-22T09:00:00.000Z' })]
    expect(availableCharges(activities, completions, 'c1', date, dow, departedToday, 'cr_1')).toBe(0)
    // Yesterday's departures don't count against today.
    const departedYesterday = [adv({ departedAt: '2026-07-21T09:00:00.000Z' })]
    expect(availableCharges(activities, completions, 'c1', date, dow, departedYesterday, 'cr_1')).toBe(1)
  })
})

describe('deterministic rewards', () => {
  const dest = DESTINATIONS[0]

  it('same seed → same story and souvenir; different seed can differ', () => {
    expect(storyFor(dest, 'seed-a', 'Blaze')).toBe(storyFor(dest, 'seed-a', 'Blaze'))
    expect(souvenirFor(dest, 'seed-a')).toBe(souvenirFor(dest, 'seed-a'))
  })

  it('story slots the creature name in', () => {
    const story = storyFor(dest, 'seed-a', 'Blaze')
    expect(story).toContain('Blaze')
    expect(story).not.toContain('{name}')
  })

  it('souvenir rarity distribution over many seeds is roughly 70/25/5', () => {
    const counts = { common: 0, uncommon: 0, rare: 0 }
    const n = 2000
    for (let i = 0; i < n; i++) counts[souvenirFor(dest, `seed-${i}`).rarity]++
    expect(counts.common / n).toBeGreaterThan(0.6)
    expect(counts.uncommon / n).toBeGreaterThan(0.15)
    expect(counts.rare / n).toBeGreaterThan(0.02)
    expect(counts.rare / n).toBeLessThan(0.1)
  })
})

describe('awayIntervalsFor', () => {
  it('maps a creature’s trips to ms intervals and ignores other creatures', () => {
    const trips = [adv(), adv({ id: 'x', creatureId: 'cr_OTHER' })]
    const intervals = awayIntervalsFor(trips, 'cr_1')
    expect(intervals).toEqual([{ fromMs: Date.parse(T0), toMs: Date.parse(T0) + 2 * 3_600_000 }])
  })
})

describe('localDateOf', () => {
  it('formats an ISO timestamp as a local YYYY-MM-DD', () => {
    const iso = new Date(2026, 6, 22, 9, 30).toISOString() // local 2026-07-22 09:30
    expect(localDateOf(iso)).toBe('2026-07-22')
  })
})
