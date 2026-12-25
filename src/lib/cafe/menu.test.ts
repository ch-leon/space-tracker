import { describe, expect, it } from 'vitest'
import { seededRng } from '../read/seededRng'
import { addLayer, canStack, dealShift, priceOf, sayOrder, SHIFT_LENGTH, wantedIndex, type LayerId } from './menu'
import type { GameMode } from './types'

const MODES: GameMode[] = ['match', 'recipe', 'checkout']

describe('dealShift', () => {
  it('sends five different animals, each with one or two different things to eat', () => {
    for (const mode of MODES) {
      for (let seed = 1; seed <= 40; seed++) {
        const shift = dealShift(mode, seededRng(seed))
        expect(shift).toHaveLength(SHIFT_LENGTH)
        expect(new Set(shift.map((c) => c.animal)).size).toBe(SHIFT_LENGTH)
        for (const { order } of shift) {
          expect(order.length).toBeGreaterThanOrEqual(1)
          expect(order.length).toBeLessThanOrEqual(2)
          expect(new Set(order.map((i) => i.food)).size).toBe(order.length)
        }
      }
    }
  })

  it('starts Match gently: the first two customers want one thing and no burger', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const { order } of dealShift('match', seededRng(seed)).slice(0, 2)) {
        expect(order).toHaveLength(1)
        expect(order[0].food).not.toBe('burger')
      }
    }
  })

  it('gives every Recipe customer a burger between two buns', () => {
    for (const { order } of dealShift('recipe', seededRng(3))) {
      const layers = order[0].layers ?? []
      expect(order[0].food).toBe('burger')
      expect(layers[0]).toBe('bun-bottom')
      expect(layers.at(-1)).toBe('bun-top')
      expect(new Set(layers).size).toBe(layers.length)
    }
  })

  it('keeps Checkout prices small enough to count', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const { order } of dealShift('checkout', seededRng(seed))) {
        expect(priceOf(order)).toBeGreaterThanOrEqual(2)
        expect(priceOf(order)).toBeLessThanOrEqual(10)
      }
    }
  })
})

describe('serving', () => {
  const layers: LayerId[] = ['bun-bottom', 'patty', 'cheese', 'bun-top']

  it('finds the thing the customer still wants', () => {
    const order = [{ food: 'juice' as const }, { food: 'donut' as const }]
    expect(wantedIndex(order, [false, false], { food: 'donut' })).toBe(1)
    expect(wantedIndex(order, [false, true], { food: 'donut' })).toBe(-1)
    expect(wantedIndex(order, [false, false], { food: 'chips' })).toBe(-1)
  })

  it('only takes a burger built the way it was asked for', () => {
    const order = [{ food: 'burger' as const, layers }]
    expect(wantedIndex(order, [false], { food: 'burger', layers: [...layers] })).toBe(0)
    expect(wantedIndex(order, [false], { food: 'burger', layers: ['bun-bottom', 'patty', 'bun-top'] })).toBe(-1)
  })

  it('says the order the way a person would', () => {
    expect(sayOrder([{ food: 'ice-cream' }, { food: 'chips' }])).toBe('an ice cream and some chips, please!')
  })
})

describe('stacking', () => {
  const recipe: LayerId[] = ['bun-bottom', 'tomato', 'patty', 'bun-top']

  it('recipe takes only the next layer up', () => {
    expect(canStack('recipe', recipe, ['bun-bottom'], 'tomato')).toBe(true)
    expect(canStack('recipe', recipe, ['bun-bottom'], 'patty')).toBe(false)
  })

  it('match takes any layer it still needs and files it tidily', () => {
    expect(canStack('match', recipe, [], 'bun-top')).toBe(true)
    expect(canStack('match', recipe, ['bun-top'], 'bun-top')).toBe(false)
    expect(canStack('match', recipe, [], 'cheese')).toBe(false)
    expect(addLayer('match', recipe, ['bun-top'], 'bun-bottom')).toEqual(['bun-bottom', 'bun-top'])
  })
})
