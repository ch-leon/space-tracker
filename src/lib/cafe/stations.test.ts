// src/lib/cafe/stations.test.ts
import { describe, expect, it } from 'vitest'
import { INGREDIENTS } from './ingredients'
import { STATIONS, STATION_IDS, anyCooking, emptyStations, progress, startCooking, stationFor, takeReady, tick } from './stations'

describe('station defs', () => {
  it('grill has 2 slots, toaster and fryer 1; all cook between 1 and 6 seconds', () => {
    expect(STATIONS.grill.slots).toBe(2)
    expect(STATIONS.toaster.slots).toBe(1)
    expect(STATIONS.fryer.slots).toBe(1)
    for (const def of Object.values(STATIONS)) {
      expect(def.cookMs).toBeGreaterThanOrEqual(1000)
      expect(def.cookMs).toBeLessThanOrEqual(6000)
    }
  })

  it('stationFor maps cookables and returns undefined for the rest', () => {
    expect(stationFor('patty')?.id).toBe('grill')
    expect(stationFor('bun-top')?.id).toBe('toaster')
    expect(stationFor('chips')?.id).toBe('fryer')
    expect(stationFor('cheese')).toBeUndefined()
  })

  it('accepts is derived from Ingredient.station, both ways', () => {
    for (const ing of INGREDIENTS) {
      if (ing.station) expect(STATIONS[ing.station].accepts).toContain(ing.id)
    }
    for (const sid of STATION_IDS) {
      for (const id of STATIONS[sid].accepts) {
        expect(INGREDIENTS.find((i) => i.id === id)?.station).toBe(sid)
      }
    }
  })

  it('emptyStations has the right slot counts, all empty', () => {
    const s = emptyStations()
    expect(s.grill).toHaveLength(2)
    expect(s.toaster).toHaveLength(1)
    expect(s.fryer).toHaveLength(1)
    expect(s.grill.every((slot) => slot.kind === 'empty')).toBe(true)
  })
})

describe('startCooking', () => {
  it('fills the first empty slot with a cooking entry stamped now', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 1000)!
    expect(s.grill[0]).toEqual({ kind: 'cooking', id: 'patty', startedAt: 1000 })
    expect(s.grill[1].kind).toBe('empty')
  })

  it('uses the next free slot, then returns null when full', () => {
    let s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    s = startCooking(s, 'grill', 'patty', 10)!
    expect(s.grill[1]).toEqual({ kind: 'cooking', id: 'patty', startedAt: 10 })
    expect(startCooking(s, 'grill', 'patty', 20)).toBeNull()
  })

  it('refuses an ingredient the station does not accept', () => {
    expect(startCooking(emptyStations(), 'grill', 'cheese', 0)).toBeNull()
    expect(startCooking(emptyStations(), 'fryer', 'patty', 0)).toBeNull()
  })

  it('does not mutate its input', () => {
    const before = emptyStations()
    startCooking(before, 'toaster', 'bun-top', 0)
    expect(before.toaster[0].kind).toBe('empty')
  })
})

describe('tick', () => {
  it('promotes cooking → ready once cookMs has elapsed, leaves others alone', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    const early = tick(s, STATIONS.grill.cookMs - 1)
    expect(early.grill[0].kind).toBe('cooking')
    const done = tick(s, STATIONS.grill.cookMs)
    expect(done.grill[0]).toEqual({ kind: 'ready', id: 'patty' })
  })

  it('returns the same reference when nothing is ready yet', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    expect(tick(s, STATIONS.grill.cookMs - 1)).toBe(s)
  })

  it('is idempotent and returns the same reference when nothing changes', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    const once = tick(s, 99999)
    const twice = tick(once, 99999)
    expect(twice).toBe(once)
    expect(tick(emptyStations(), 5)).toEqual(emptyStations())
  })
})

describe('takeReady', () => {
  it('returns the item and empties the slot', () => {
    const s = tick(startCooking(emptyStations(), 'fryer', 'chips', 0)!, 99999)
    const taken = takeReady(s, 'fryer', 0)!
    expect(taken.id).toBe('chips')
    expect(taken.stations.fryer[0].kind).toBe('empty')
  })

  it('returns null for an empty or still-cooking slot', () => {
    expect(takeReady(emptyStations(), 'grill', 0)).toBeNull()
    const cooking = startCooking(emptyStations(), 'grill', 'patty', 0)!
    expect(takeReady(cooking, 'grill', 0)).toBeNull()
  })
})

describe('progress / anyCooking', () => {
  it('progress is 0..1 clamped for cooking, 1 for ready, 0 for empty', () => {
    const def = STATIONS.grill
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 0 }, def, def.cookMs / 2)).toBeCloseTo(0.5)
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 0 }, def, def.cookMs * 3)).toBe(1)
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 100 }, def, 50)).toBe(0)
    expect(progress({ kind: 'ready', id: 'patty' }, def, 0)).toBe(1)
    expect(progress({ kind: 'empty' }, def, 0)).toBe(0)
  })

  it('anyCooking is true only while a slot is cooking', () => {
    expect(anyCooking(emptyStations())).toBe(false)
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    expect(anyCooking(s)).toBe(true)
    expect(anyCooking(tick(s, 99999))).toBe(false)
  })
})
