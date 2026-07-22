import { describe, expect, it } from 'vitest'
import { DESTINATIONS, destinationFor } from './destinations'

describe('destinations registry', () => {
  it('offers 5 destinations with unique keys and sane durations', () => {
    expect(DESTINATIONS).toHaveLength(5)
    const keys = DESTINATIONS.map((d) => d.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const d of DESTINATIONS) {
      expect(d.durationHours).toBeGreaterThanOrEqual(2)
      expect(d.durationHours).toBeLessThanOrEqual(8)
    }
  })

  it('every destination has ≥6 story templates that all use the {name} slot', () => {
    for (const d of DESTINATIONS) {
      expect(d.stories.length).toBeGreaterThanOrEqual(6)
      for (const s of d.stories) expect(s).toContain('{name}')
    }
  })

  it('every destination has souvenirs at every rarity, keys globally unique', () => {
    const allKeys: string[] = []
    for (const d of DESTINATIONS) {
      const rarities = new Set(d.souvenirs.map((s) => s.rarity))
      expect(rarities).toEqual(new Set(['common', 'uncommon', 'rare']))
      allKeys.push(...d.souvenirs.map((s) => s.key))
    }
    expect(new Set(allKeys).size).toBe(allKeys.length)
  })

  it('destinationFor falls back to the first destination for unknown keys', () => {
    expect(destinationFor('crystal-caves').key).toBe('crystal-caves')
    expect(destinationFor('nope').key).toBe(DESTINATIONS[0].key)
  })
})
