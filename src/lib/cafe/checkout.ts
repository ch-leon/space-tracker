// src/lib/cafe/checkout.ts
import type { CafeColorKey } from './types'

/**
 * CHECKOUT — the maths layer. Pure, no React.
 *  - Runs AFTER a correct serve, never instead of one.
 *  - Whole dollars only. Play money is AUD-style: $1/$2 coins, $5/$10 notes.
 *  - Over the total is NOT a fail: `shouldSoftReset` says when to sweep the pile.
 */
export type DenominationKind = 'coin' | 'note'

export interface Denomination {
  value: number
  label: string
  kind: DenominationKind
  color: CafeColorKey
}

/** Smallest first, so the tray reads left to right. */
export const DENOMINATIONS: readonly Denomination[] = [
  { value: 1, label: '$1', kind: 'coin', color: 'gold' },
  { value: 2, label: '$2', kind: 'coin', color: 'morning' },
  { value: 5, label: '$5', kind: 'note', color: 'bedtime' },
  { value: 10, label: '$10', kind: 'note', color: 'night' },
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

export function formatMoney(dollars: number): string {
  return `$${dollars}`
}
