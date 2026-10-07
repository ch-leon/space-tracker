// src/lib/cafe/rules.test.ts
import { describe, expect, it } from 'vitest'
import { canAccept, isComplete, nextStepIndex, pickShift, remainingCount } from './rules'
import type { Ticket } from './types'

const MATCH: Ticket = { id: 't', customer: 'Pip', face: '🐻', price: 5, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] }
const RECIPE: Ticket = { id: 'r', customer: 'Pip', face: '🐻', price: 4, items: ['bun-bottom', 'ketchup', 'patty', 'bun-top'] }

describe('canAccept', () => {
  it('match: accepts while the plate still needs one, in any order', () => {
    expect(canAccept('match', MATCH, [], 'bun-top')).toBe(true)
    expect(canAccept('match', MATCH, ['patty'], 'patty')).toBe(true)
    expect(canAccept('match', MATCH, ['patty', 'patty'], 'patty')).toBe(false)
    expect(canAccept('match', MATCH, [], 'lettuce')).toBe(false)
  })

  it('checkout behaves like match', () => {
    expect(canAccept('checkout', MATCH, [], 'cheese')).toBe(true)
    expect(canAccept('checkout', MATCH, ['cheese'], 'cheese')).toBe(false)
  })

  it('recipe: accepts only the very next step', () => {
    expect(canAccept('recipe', RECIPE, [], 'bun-bottom')).toBe(true)
    expect(canAccept('recipe', RECIPE, [], 'ketchup')).toBe(false)
    expect(canAccept('recipe', RECIPE, ['bun-bottom'], 'ketchup')).toBe(true)
    expect(canAccept('recipe', RECIPE, ['bun-bottom', 'ketchup', 'patty', 'bun-top'], 'cheese')).toBe(false)
  })
})

describe('isComplete', () => {
  it('match: same multiset, any order', () => {
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'patty', 'bun-bottom'])).toBe(true)
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'bun-bottom'])).toBe(false)
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'patty', 'bun-bottom', 'pickle'])).toBe(false)
  })

  it('recipe: exact sequence', () => {
    expect(isComplete('recipe', RECIPE, ['bun-bottom', 'ketchup', 'patty', 'bun-top'])).toBe(true)
    expect(isComplete('recipe', RECIPE, ['bun-bottom', 'patty', 'ketchup', 'bun-top'])).toBe(false)
  })
})

describe('nextStepIndex / remainingCount', () => {
  it('nextStepIndex is the plate length, clamped to the ticket', () => {
    expect(nextStepIndex(RECIPE, [])).toBe(0)
    expect(nextStepIndex(RECIPE, ['bun-bottom', 'ketchup'])).toBe(2)
    expect(nextStepIndex(RECIPE, ['a', 'b', 'c', 'd', 'e'] as never)).toBe(4)
  })

  it('remainingCount counts what the ticket still wants', () => {
    expect(remainingCount(MATCH, [], 'patty')).toBe(2)
    expect(remainingCount(MATCH, ['patty'], 'patty')).toBe(1)
    expect(remainingCount(MATCH, ['patty', 'patty'], 'patty')).toBe(0)
    expect(remainingCount(MATCH, [], 'lettuce')).toBe(0)
  })
})

describe('pickShift', () => {
  const pool: Ticket[] = [
    { ...MATCH, id: 'a', items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
    { ...MATCH, id: 'b', items: ['bun-bottom', 'patty', 'bun-top'] },
    { ...MATCH, id: 'c', items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
    { ...MATCH, id: 'd', items: ['bun-bottom', 'bun-top'] },
  ]

  it('returns n distinct tickets sorted shortest-first', () => {
    const rng = () => 0.5
    const shift = pickShift(pool, 3, rng)
    expect(shift).toHaveLength(3)
    expect(new Set(shift.map((t) => t.id)).size).toBe(3)
    for (let i = 1; i < shift.length; i++) expect(shift[i].items.length).toBeGreaterThanOrEqual(shift[i - 1].items.length)
  })

  it('never returns more than the pool has', () => {
    expect(pickShift(pool, 10, () => 0.1)).toHaveLength(4)
  })

  it('does not mutate the pool', () => {
    const before = pool.map((t) => t.id)
    pickShift(pool, 2, () => 0.9)
    expect(pool.map((t) => t.id)).toEqual(before)
  })
})
