import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StarLedgerProvider, useStarLedger } from './StarLedgerContext'
import { LEGACY_REF_ID } from '../lib/ledger'

const wrapper = ({ children }: { children: ReactNode }) => <StarLedgerProvider>{children}</StarLedgerProvider>
const setup = () => renderHook(() => useStarLedger(), { wrapper })

beforeEach(() => localStorage.clear())

describe('StarLedgerProvider', () => {
  it('starts empty on a fresh install', () => {
    const { result } = setup()
    expect(result.current.spends).toEqual([])
    expect(result.current.totalSpent).toBe(0)
  })

  it('records a purchase and reflects it in totalSpent', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60))
    expect(result.current.totalSpent).toBe(60)
    expect(result.current.purchases).toHaveLength(1)
    expect(result.current.purchases[0]).toMatchObject({ kind: 'PURCHASE', refId: 'movie', cost: 60 })
  })

  it('records a pledge with its hero', () => {
    const { result } = setup()
    act(() => result.current.addPledge('goal1', 'kid', 10))
    expect(result.current.totalSpent).toBe(10)
    expect(result.current.pledges[0]).toMatchObject({ kind: 'PLEDGE', refId: 'goal1', childId: 'kid', cost: 10 })
  })

  it('records creature care as a spend', () => {
    const { result } = setup()
    act(() => result.current.addCareSpend('feed', 2))
    expect(result.current.totalSpent).toBe(2)
    expect(result.current.spends[0]).toMatchObject({ kind: 'CARE', refId: 'feed', cost: 2 })
  })

  it('sums all three kinds into one total', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60))
    act(() => result.current.addPledge('goal1', 'kid', 10))
    act(() => result.current.addCareSpend('train', 3))
    expect(result.current.totalSpent).toBe(73)
  })

  it('removePledge refunds exactly that pledge', () => {
    const { result } = setup()
    act(() => result.current.addPledge('goal1', 'kid', 10))
    act(() => result.current.addPledge('goal1', 'other', 25))
    const target = result.current.pledges[0].id
    act(() => result.current.removePledge(target))
    expect(result.current.totalSpent).toBe(25)
    expect(result.current.pledges).toHaveLength(1)
  })

  it('persists spends across a remount', () => {
    const first = setup()
    act(() => first.result.current.addPurchase('toy', 200))
    first.unmount()
    const second = setup()
    expect(second.result.current.totalSpent).toBe(200)
  })

  it('migrates legacy purchases and unaccounted spend, preserving the total', () => {
    localStorage.setItem(
      'st_purchases',
      JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]),
    )
    // 75 spent, only 60 with a row behind it: the missing 15 was creature care.
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    const { result } = setup()
    expect(result.current.totalSpent).toBe(75)
    expect(result.current.spends.some((s) => s.refId === LEGACY_REF_ID)).toBe(true)
  })

  it('does not migrate twice', () => {
    localStorage.setItem(
      'st_purchases',
      JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]),
    )
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    const first = setup()
    expect(first.result.current.totalSpent).toBe(75)
    first.unmount()

    const second = setup()
    expect(second.result.current.totalSpent).toBe(75)
  })

  it('throws a clear error when used outside its provider', () => {
    expect(() => renderHook(() => useStarLedger())).toThrow(/StarLedgerProvider/)
  })
})
