// src/lib/cafe/checkout.ts
import type { CafeColorKey } from './types'

/**
 * CHECKOUT — the maths layer. Pure, no React.
 *  - Runs after the customer has eaten, never instead of serving them.
 *  - Whole numbers only. Neutral pieces worth 1, 2, 5 and 10: no dollar signs, not real money.
 *  - Over the total is NOT a fail: `shouldSoftReset` says when to sweep the pile.
 */
export interface Denomination {
  value: number
  color: CafeColorKey
}

/** Smallest first, so the tray reads left to right. */
export const DENOMINATIONS: readonly Denomination[] = [
  { value: 1, color: 'gold' },
  { value: 2, color: 'morning' },
  { value: 5, color: 'bedtime' },
  { value: 10, color: 'night' },
]

const BY_VALUE = new Map(DENOMINATIONS.map((d) => [d.value, d]))

export function getDenomination(value: number): Denomination {
  const found = BY_VALUE.get(value)
  if (!found) throw new Error(`Unknown denomination: ${value}`)
  return found
}

export function sumMoney(picked: readonly number[]): number {
  return picked.reduce((total, value) => total + value, 0)
}

/** Exactly right — the only state that enables Pay. */
export function isExact(picked: readonly number[], price: number): boolean {
  return sumMoney(picked) === price
}

/** Gone past the price: sweep the pile and start over, kindly. */
export function shouldSoftReset(picked: readonly number[], price: number): boolean {
  return sumMoney(picked) > price
}

/** A worked example offered after a sweep, smallest piece first. */
export function suggestChange(price: number): number[] {
  const pile: number[] = []
  let left = price
  for (const { value } of [...DENOMINATIONS].sort((a, b) => b.value - a.value)) {
    while (left >= value) {
      pile.push(value)
      left -= value
    }
  }
  return pile.reverse()
}
