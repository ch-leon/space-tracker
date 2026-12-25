import { StrictMode, type ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StarLedgerProvider, useStarLedger } from './StarLedgerContext'
import { LEGACY_REF_ID } from '../lib/ledger'
import type { FamilyGoal } from '../types'

const makeGoal = (id: string, title: string, createdAt = '2026-07-01T00:00:00.000Z'): FamilyGoal => ({
  id,
  title,
  icon: '🤸',
  cost: 100,
  createdAt,
})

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
    act(() => result.current.addPurchase('movie', 60, 'ava'))
    expect(result.current.totalSpent).toBe(60)
    expect(result.current.purchases).toHaveLength(1)
    expect(result.current.purchases[0]).toMatchObject({ kind: 'PURCHASE', refId: 'movie', cost: 60, childId: 'ava' })
  })

  it('refuses a shop purchase that has no acting childId', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60, ''))
    expect(result.current.spends).toEqual([])
    expect(result.current.totalSpent).toBe(0)
  })

  it('records a pledge with its hero', () => {
    const { result } = setup()
    act(() => result.current.addPledge('goal1', 'kid', 10))
    expect(result.current.totalSpent).toBe(10)
    expect(result.current.pledges[0]).toMatchObject({ kind: 'PLEDGE', refId: 'goal1', childId: 'kid', cost: 10 })
  })

  it('records creature care as a spend', () => {
    const { result } = setup()
    act(() => result.current.addCareSpend('feed', 2, 'kid'))
    expect(result.current.totalSpent).toBe(2)
    expect(result.current.spends[0]).toMatchObject({ kind: 'CARE', refId: 'feed', cost: 2, childId: 'kid' })
  })

  it('sums all three kinds into one total', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60, 'kid'))
    act(() => result.current.addPledge('goal1', 'kid', 10))
    act(() => result.current.addCareSpend('train', 3, 'kid'))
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
    act(() => first.result.current.addPurchase('toy', 200, 'kid'))
    first.unmount()
    const second = setup()
    expect(second.result.current.totalSpent).toBe(200)
  })

  it('migrates legacy purchases and unaccounted spend, preserving the total', () => {
    seedPreLedgerState()

    const { result } = setup()
    expect(result.current.totalSpent).toBe(75)
    expect(result.current.spends.some((s) => s.refId === LEGACY_REF_ID)).toBe(true)
    expect(result.current.spends.every((s) => s.childId === undefined)).toBe(true)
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

  it('saves a goal and exposes it as open', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    expect(result.current.openGoals.map((g) => g.title)).toEqual(['Trampoline'])
    expect(result.current.redeemedGoals).toEqual([])
  })

  it('supports several concurrent goals', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline', '2026-07-01T00:00:00.000Z')))
    act(() => result.current.saveGoal(makeGoal('g2', 'Zoo day', '2026-07-02T00:00:00.000Z')))
    expect(result.current.openGoals.map((g) => g.id)).toEqual(['g1', 'g2'])
  })

  it('upserts by id rather than duplicating', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.saveGoal({ ...makeGoal('g1', 'Big trampoline'), cost: 250 }))
    expect(result.current.openGoals).toHaveLength(1)
    expect(result.current.openGoals[0]).toMatchObject({ title: 'Big trampoline', cost: 250 })
  })

  it('redeemGoal moves it to the trophy shelf and keeps its pledges spent', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.redeemGoal('g1'))

    expect(result.current.openGoals).toEqual([])
    expect(result.current.redeemedGoals.map((g) => g.id)).toEqual(['g1'])
    expect(result.current.redeemedGoals[0].redeemedAt).toBeTruthy()
    expect(result.current.totalSpent).toBe(40)
  })

  it('deleteGoal refunds only its own pledges', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.saveGoal(makeGoal('g2', 'Zoo day')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.addPledge('g2', 'mia', 15))

    act(() => result.current.deleteGoal('g1'))

    expect(result.current.openGoals.map((g) => g.id)).toEqual(['g2'])
    expect(result.current.totalSpent).toBe(15)
  })

  it('refuses to delete a redeemed goal', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.redeemGoal('g1'))

    act(() => result.current.deleteGoal('g1'))

    // History is immutable — refunding a delivered reward would corrupt the bank.
    expect(result.current.redeemedGoals).toHaveLength(1)
    expect(result.current.totalSpent).toBe(40)
  })

  it('redeeming twice does not overwrite the original redeemedAt', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.redeemGoal('g1'))
    const first = result.current.redeemedGoals[0].redeemedAt
    act(() => result.current.redeemGoal('g1'))
    expect(result.current.redeemedGoals[0].redeemedAt).toBe(first)
  })

  it('refuses to refund a pledge belonging to a redeemed goal', () => {
    // removePledge must honour the same "delivered rewards are history" rule as deleteGoal,
    // so a future caller cannot reach around it and refund a delivered reward.
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    const pledgeId = result.current.pledges[0].id
    act(() => result.current.redeemGoal('g1'))

    act(() => result.current.removePledge(pledgeId))

    expect(result.current.totalSpent).toBe(40)
  })

  it('keeps the legacy spend counter when only the purchase list is unreadable', () => {
    // Losing itemised history is recoverable; inventing currency is not. A corrupt purchase
    // list must not discard a readable totalStarsSpent and refund the family.
    localStorage.setItem('st_purchases', '{ not valid json')
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    expect(setup().result.current.totalSpent).toBe(75)
  })

  it('survives a legacy purchase list that is valid JSON of the wrong shape', () => {
    localStorage.setItem('st_purchases', JSON.stringify({ nope: true }))
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    expect(setup().result.current.totalSpent).toBe(75)
  })

  it('persists goals across a remount', () => {
    const first = setup()
    act(() => first.result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    first.unmount()
    expect(setup().result.current.openGoals.map((g) => g.title)).toEqual(['Trampoline'])
  })
})
