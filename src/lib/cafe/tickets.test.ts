// src/lib/cafe/tickets.test.ts
import { describe, expect, it } from 'vitest'
import { MATCH_TICKETS, RECIPE_TICKETS, SHIFT_LENGTH } from './tickets'
import { getIngredient } from './ingredients'

describe('tickets', () => {
  it('has 15 of each and a 5-customer shift', () => {
    expect(MATCH_TICKETS).toHaveLength(15)
    expect(RECIPE_TICKETS).toHaveLength(15)
    expect(SHIFT_LENGTH).toBe(5)
  })

  it('every ticket item is a real ingredient and every id is unique', () => {
    const ids = new Set<string>()
    for (const t of [...MATCH_TICKETS, ...RECIPE_TICKETS]) {
      expect(ids.has(t.id)).toBe(false)
      ids.add(t.id)
      for (const item of t.items) expect(() => getIngredient(item)).not.toThrow()
    }
  })

  it('every recipe ticket starts with the bottom bun and its last layer is the top bun', () => {
    for (const t of RECIPE_TICKETS) {
      expect(t.items[0]).toBe('bun-bottom')
      const layers = t.items.filter((id) => id !== 'chips')
      expect(layers[layers.length - 1]).toBe('bun-top')
      if (t.items.includes('chips')) expect(t.items.at(-1)).toBe('chips')
    }
  })

  it('prices are whole dollars between 3 and 12', () => {
    for (const t of [...MATCH_TICKETS, ...RECIPE_TICKETS]) {
      expect(Number.isInteger(t.price)).toBe(true)
      expect(t.price).toBeGreaterThanOrEqual(3)
      expect(t.price).toBeLessThanOrEqual(12)
    }
  })

  it('at least three tickets per pool include chips', () => {
    expect(MATCH_TICKETS.filter((t) => t.items.includes('chips')).length).toBeGreaterThanOrEqual(3)
    expect(RECIPE_TICKETS.filter((t) => t.items.includes('chips')).length).toBeGreaterThanOrEqual(3)
  })
})
