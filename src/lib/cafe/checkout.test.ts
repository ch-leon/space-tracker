// src/lib/cafe/checkout.test.ts
import { describe, expect, it } from 'vitest'
import { MC, MC_BLOCKS } from '../../design-system/tokens'
import { DENOMINATIONS, getDenomination, isExact, shouldSoftReset, suggestChange, sumMoney } from './checkout'

describe('checkout maths', () => {
  it('has neutral pieces smallest first with MC colour keys', () => {
    expect(DENOMINATIONS.map((d) => d.value)).toEqual([1, 2, 5, 10])
    const keys = [...Object.keys(MC), ...Object.keys(MC_BLOCKS)]
    for (const d of DENOMINATIONS) expect(keys).toContain(d.color)
  })

  it('sumMoney adds the pile', () => {
    expect(sumMoney([])).toBe(0)
    expect(sumMoney([2, 2, 1])).toBe(5)
  })

  it('isExact / shouldSoftReset', () => {
    expect(isExact([5], 5)).toBe(true)
    expect(isExact([2, 2], 5)).toBe(false)
    expect(shouldSoftReset([5, 1], 5)).toBe(true)
    expect(shouldSoftReset([5], 5)).toBe(false)
  })

  it('suggestChange gives the fewest pieces, smallest first', () => {
    expect(suggestChange(3)).toEqual([1, 2])
    expect(suggestChange(7)).toEqual([2, 5])
    expect(suggestChange(10)).toEqual([10])
    expect(sumMoney(suggestChange(9))).toBe(9)
  })

  it('getDenomination finds a piece and refuses one that does not exist', () => {
    expect(getDenomination(5).value).toBe(5)
    expect(() => getDenomination(3)).toThrow(/Unknown denomination/)
  })
})
