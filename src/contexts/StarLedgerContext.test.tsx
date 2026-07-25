import { StrictMode, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StarLedgerProvider, useStarLedger } from './StarLedgerContext'
import { LEGACY_REF_ID } from '../lib/ledger'

const wrapper = ({ children }: { children: ReactNode }) => <StarLedgerProvider>{children}</StarLedgerProvider>
const setup = () => renderHook(() => useStarLedger(), { wrapper })

/**
 * The real app renders inside `<StrictMode>` (see src/main.tsx), which double-invokes
 * useState initializers. The plain `setup()` above does not, so it cannot catch an impure
 * initializer — use this for anything that depends on first-load migration.
 */
const strictWrapper = ({ children }: { children: ReactNode }) => (
  <StrictMode>
    <StarLedgerProvider>{children}</StarLedgerProvider>
  </StrictMode>
)
const setupStrict = () => renderHook(() => useStarLedger(), { wrapper: strictWrapper })

function seedPreLedgerState() {
  localStorage.setItem(
    'st_purchases',
    JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]),
  )
  // 75 spent, only 60 with a row behind it: the missing 15 was creature care.
  localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))
}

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
    seedPreLedgerState()

    const { result } = setup()
    expect(result.current.totalSpent).toBe(75)
    expect(result.current.spends.some((s) => s.refId === LEGACY_REF_ID)).toBe(true)
  })

  it('migrates correctly under StrictMode double-invocation', () => {
    // Regression: the initializer used to write an `st_ledger_migrated` flag, so
    // StrictMode's second invocation saw that flag, returned [], and threw the migration
    // away — silently refunding every star the family had ever spent.
    seedPreLedgerState()

    const { result } = setupStrict()
    expect(result.current.totalSpent).toBe(75)
    expect(result.current.spends.filter((s) => s.refId === LEGACY_REF_ID)).toHaveLength(1)
  })

  it('does not migrate twice', () => {
    seedPreLedgerState()

    const first = setup()
    expect(first.result.current.totalSpent).toBe(75)
    first.unmount()

    const second = setup()
    expect(second.result.current.totalSpent).toBe(75)
  })

  it('does not double-count the reconciliation row across remounts under StrictMode', () => {
    seedPreLedgerState()

    const first = setupStrict()
    expect(first.result.current.totalSpent).toBe(75)
    first.unmount()

    const second = setupStrict()
    expect(second.result.current.totalSpent).toBe(75)
    expect(second.result.current.spends.filter((s) => s.refId === LEGACY_REF_ID)).toHaveLength(1)
  })

  it('throws a clear error when used outside its provider', () => {
    expect(() => renderHook(() => useStarLedger())).toThrow(/StarLedgerProvider/)
  })
})
