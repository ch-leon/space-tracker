import { describe, expect, it } from 'vitest'
import type { StarSpend } from '../types'
import { LEGACY_REF_ID, migrateLegacySpends, pledgesOf, spendsOfKind, starsSpentBy, sumSpends } from './ledger'

const spend = (over: Partial<StarSpend> = {}): StarSpend => ({
  id: 's1',
  kind: 'PURCHASE',
  refId: 'movie',
  cost: 10,
  date: '2026-07-01',
  ...over,
})

describe('sumSpends', () => {
  it('is 0 for no spends', () => {
    expect(sumSpends([])).toBe(0)
  })

  it('sums every kind together', () => {
    const spends = [
      spend({ id: 'a', kind: 'PURCHASE', cost: 25 }),
      spend({ id: 'b', kind: 'PLEDGE', cost: 10, childId: 'kid' }),
      spend({ id: 'c', kind: 'CARE', cost: 2 }),
    ]
    expect(sumSpends(spends)).toBe(37)
  })
})

describe('spendsOfKind', () => {
  it('filters to one kind, preserving order', () => {
    const spends = [
      spend({ id: 'a', kind: 'PURCHASE', refId: 'movie' }),
      spend({ id: 'b', kind: 'CARE', refId: 'feed' }),
      spend({ id: 'c', kind: 'PURCHASE', refId: 'toy' }),
    ]
    expect(spendsOfKind(spends, 'PURCHASE').map((s) => s.refId)).toEqual(['movie', 'toy'])
  })
})

describe('pledgesOf', () => {
  it('returns only PLEDGE rows that carry a childId', () => {
    const spends = [
      spend({ id: 'a', kind: 'PLEDGE', cost: 5, childId: 'kid' }),
      spend({ id: 'b', kind: 'PURCHASE', cost: 5 }),
      // Malformed: PLEDGE with no hero. Dropped rather than crashing a consumer.
      spend({ id: 'c', kind: 'PLEDGE', cost: 5 }),
    ]
    expect(pledgesOf(spends).map((p) => p.id)).toEqual(['a'])
  })
})

describe('starsSpentBy', () => {
  it('sums only spends attributed to that child', () => {
    const spends = [
      spend({ id: 'a', kind: 'PURCHASE', cost: 10, childId: 'ava' }),
      spend({ id: 'b', kind: 'PURCHASE', cost: 4, childId: 'ben' }),
      spend({ id: 'c', kind: 'PLEDGE', cost: 3, childId: 'ava' }),
      spend({ id: 'd', kind: 'CARE', cost: 100 }),
    ]
    expect(starsSpentBy(spends, 'ava')).toBe(13)
    expect(starsSpentBy(spends, 'ben')).toBe(4)
    expect(starsSpentBy(spends, 'sam')).toBe(0)
  })

  it('leaves a spend with no childId unattributed and does not rewrite it', () => {
    const historical = spend({ id: 'old', kind: 'PURCHASE', refId: 'movie', cost: 40, date: '2026-01-01' })
    const spends = [historical]
    const before = JSON.stringify(spends)
    expect(historical.childId).toBeUndefined()
    expect(starsSpentBy(spends, 'ava')).toBe(0)
    expect(JSON.stringify(spends)).toBe(before)
    expect(spends[0]).toEqual({ id: 'old', kind: 'PURCHASE', refId: 'movie', cost: 40, date: '2026-01-01' })
  })
})

describe('migrateLegacySpends', () => {
  const makeId = () => 'generated'

  it('converts legacy purchase rows into PURCHASE spends', () => {
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 60, '2026-07-26', makeId)).toEqual([
      { id: 'p1', kind: 'PURCHASE', refId: 'movie', cost: 60, date: '2026-06-01' },
    ])
  })

  it('preserves spend that has no purchase row behind it', () => {
    // 60 of the 75 spent is accounted for; the missing 15 was historical creature care.
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    const result = migrateLegacySpends(legacy, 75, '2026-07-26', makeId)
    expect(result).toHaveLength(2)
    expect(result[1]).toEqual({
      id: 'generated',
      kind: 'PURCHASE',
      refId: LEGACY_REF_ID,
      cost: 15,
      date: '2026-07-26',
    })
    expect(sumSpends(result)).toBe(75)
  })

  it('adds no reconciliation row when the counter already matches', () => {
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 60, '2026-07-26', makeId)).toHaveLength(1)
  })

  it('adds no reconciliation row when the counter is somehow lower', () => {
    // Never expected, but must not invent a negative-cost row.
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 10, '2026-07-26', makeId)).toHaveLength(1)
  })

  it('handles a fresh install with nothing to migrate', () => {
    expect(migrateLegacySpends([], 0, '2026-07-26', makeId)).toEqual([])
  })
})
