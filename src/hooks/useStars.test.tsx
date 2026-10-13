import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStars } from './useStars'
import { useFamily } from '../contexts/FamilyContext'
import { AppProviders } from '../contexts/AppProviders'
import { useStarLedger } from '../contexts/StarLedgerContext'
import { isLuckyDay } from '../lib/stars'
import { dowOf } from '../lib/date'
import type { Activity } from '../types'

function findDate(wantLucky: boolean): string {
  for (let i = 0; i < 5000; i++) {
    const d = new Date(2020, 0, 1 + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (isLuckyDay(iso) === wantLucky) return iso
  }
  throw new Error(`expected to find a ${wantLucky ? 'lucky' : 'non-lucky'} date in the sample`)
}
const findLuckyDate = () => findDate(true)

const wrapper = ({ children }: { children: ReactNode }) => <AppProviders>{children}</AppProviders>

// A single-task family so the economy math is easy to hand-verify, seeded once per test.
const SOLO_TASK: Activity = {
  id: 'solo',
  type: 'TASK',
  title: 'Solo Task',
  icon: '⭐',
  timeBlock: 'MORNING',
  days: ['Mon', 'Tue', 'Wed'],
  stars: 10,
  assignees: ['kid'],
}

function setup() {
  return renderHook(
    () => {
      const family = useFamily()
      const stars = useStars()
      const ledger = useStarLedger()
      return { family, stars, ledger }
    },
    { wrapper },
  )
}

beforeEach(() => localStorage.clear())

describe('useStars', () => {
  it('statsFor reports possible/earned/goal/pct for a given day', () => {
    const { result } = setup()
    act(() => {
      result.current.family.saveActivity(SOLO_TASK)
      // clear the seed's own Monday tasks' contribution by only checking against 'solo'
    })
    const date = '2026-07-06' // a Monday, arbitrary
    const before = result.current.stars.statsFor('Mon', date)
    expect(before.possible).toBeGreaterThanOrEqual(10) // includes seed data + solo task

    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', date))
    const after = result.current.stars.statsFor('Mon', date)
    const expectedGain = isLuckyDay(date) ? 15 : 10 // 10 * (1.5 if lucky else 1), rounded
    expect(after.earned).toBe(before.earned + expectedGain)
  })

  it('toggling a task on then off is symmetric on the lifetime ledger', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    const date = '2026-07-06'

    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', date))
    const earnedAfterOn = result.current.stars.totalStarsEarned
    expect(earnedAfterOn).toBeGreaterThan(0)

    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', date))
    expect(result.current.stars.totalStarsEarned).toBe(0)
  })

  it('never lets totalStarsEarned go negative', () => {
    const { result } = setup()
    expect(result.current.stars.totalStarsEarned).toBe(0)
  })

  it('canAfford reports affordability without mutating the balance', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    expect(result.current.stars.canAfford(earned + 1)).toBe(false)
    expect(result.current.stars.canAfford(earned)).toBe(true)
    // Purely a guard — asking must never move the bank.
    expect(result.current.stars.available).toBe(earned)
  })

  it('derives available from the ledger, including creature care', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    // Amounts stay well under the 10-or-15 earned (2026-07-06 is a lucky day, so the task
    // pays 15) — `availableStars` floors at 0, which would mask an arithmetic error.
    act(() => result.current.ledger.addPurchase('movie', 5, 'kid'))
    expect(result.current.stars.available).toBe(earned - 5)

    act(() => result.current.ledger.addPledge('goal1', 'kid', 3))
    expect(result.current.stars.available).toBe(earned - 8)

    // The regression guard for the bug that motivated the one-list model: care must still
    // cost stars now that spendStars no longer mutates anything.
    act(() => result.current.ledger.addCareSpend('feed', 2))
    expect(result.current.stars.available).toBe(earned - 10)
  })

  it('returns pledged stars to the bank when a pledge is refunded', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    act(() => result.current.ledger.addPledge('goal1', 'kid', 25))
    const pledgeId = result.current.ledger.pledges[0].id
    act(() => result.current.ledger.removePledge(pledgeId))

    expect(result.current.stars.available).toBe(earned)
  })

  it('awards a streak bonus on crossing the 3-day threshold', () => {
    // Pre-seed two prior consecutive 100%-complete days directly (isolating the streak
    // math from having to replay two full days of task completion through the hook).
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 0,
        totalStarsSpent: 0,
        completionHistory: { '2026-07-04': 100, '2026-07-05': 100 },
        streakAwardedDates: { '2026-07-04': true, '2026-07-05': true },
        bonusByDate: {},
        currentStreak: 2,
        longestStreak: 2,
      }),
    )
    const { result } = setup()
    // A single task worth 100% of its own day's goal, so completing it hits 100%.
    const only: Activity = { ...SOLO_TASK, id: 'solo2', days: ['Mon'] }
    act(() => {
      // Remove seed activities so 'solo2' is the day's only possible task (clean 100%).
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
      result.current.family.saveActivity(only)
    })

    act(() => result.current.stars.toggleTaskCompletion('solo2', 'kid', 'Mon', '2026-07-06'))

    expect(result.current.stars.currentStreak).toBe(3)
    expect(result.current.stars.longestStreak).toBe(3)
    // 10 (or 15 if lucky) base stars + the streak-3 bonus (5).
    const base = isLuckyDay('2026-07-06') ? 15 : 10
    expect(result.current.stars.totalStarsEarned).toBe(base + 5)
  })

  it('does not re-award a streak bonus for the same date twice (toggle off then back on)', () => {
    // Uses a streak-3 crossing (nonzero bonus) so a double-award would be caught —
    // a streak-1 scenario wouldn't, since streakBonus(1) is 0 either way.
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 0,
        totalStarsSpent: 0,
        completionHistory: { '2026-07-04': 100, '2026-07-05': 100 },
        streakAwardedDates: { '2026-07-04': true, '2026-07-05': true },
        bonusByDate: {},
        currentStreak: 2,
        longestStreak: 2,
      }),
    )
    const { result } = setup()
    const only: Activity = { ...SOLO_TASK, id: 'solo3', days: ['Mon'], assignees: ['kid'] }
    act(() => {
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
      result.current.family.saveActivity(only)
    })
    const date = '2026-07-06'

    act(() => result.current.stars.toggleTaskCompletion('solo3', 'kid', 'Mon', date)) // crosses -> streak 3, +5 bonus
    const earnedAfterCross = result.current.stars.totalStarsEarned
    const base = isLuckyDay(date) ? 15 : 10
    expect(earnedAfterCross).toBe(base + 5)

    act(() => result.current.stars.toggleTaskCompletion('solo3', 'kid', 'Mon', date)) // off -> 0%
    act(() => result.current.stars.toggleTaskCompletion('solo3', 'kid', 'Mon', date)) // on -> 100% again, same date

    expect(result.current.stars.currentStreak).toBe(3) // unchanged, not re-derived
    expect(result.current.stars.totalStarsEarned).toBe(earnedAfterCross) // bonus not paid twice
  })

  it('keeps the lifetime ledger exactly equal to earnedForDay even with multiple odd-value completions on a lucky day', () => {
    // Two 5-star tasks on a lucky day: 5*1.5=7.5 each. Rounding each completion's delta
    // independently (round(7.5)+round(7.5)=16) would drift from the day-level total
    // (round(5+5=10 * 1.5)=15) that statsFor/earnedForDay reports for the same day.
    const luckyDate = findLuckyDate()
    const dow = dowOf(new Date(`${luckyDate}T00:00:00`))
    const { result } = setup()
    const taskA: Activity = { id: 'oddA', type: 'TASK', title: 'A', icon: '⭐', timeBlock: 'MORNING', days: [dow], stars: 5, assignees: ['kid'] }
    const taskB: Activity = { id: 'oddB', type: 'TASK', title: 'B', icon: '⭐', timeBlock: 'MORNING', days: [dow], stars: 5, assignees: ['kid'] }
    act(() => {
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
      result.current.family.saveActivity(taskA)
      result.current.family.saveActivity(taskB)
    })

    act(() => result.current.stars.toggleTaskCompletion('oddA', 'kid', dow, luckyDate))
    act(() => result.current.stars.toggleTaskCompletion('oddB', 'kid', dow, luckyDate))

    const dayTotal = result.current.stars.statsFor(dow, luckyDate).earned
    expect(dayTotal).toBe(15) // round(10 * 1.5) — the correct day-level total
    expect(result.current.stars.totalStarsEarned).toBe(dayTotal) // ledger matches exactly, no drift
  })

  it('correctly accounts for two toggles in the same tick (no re-render between them)', () => {
    const { result } = setup()
    const dual: Activity = {
      id: 'dual',
      type: 'TASK',
      title: 'Dual',
      icon: '⭐',
      timeBlock: 'MORNING',
      days: ['Mon'],
      stars: 10,
      assignees: ['kid1', 'kid2'],
    }
    act(() => {
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
      result.current.family.saveActivity(dual)
    })
    // Non-lucky, deliberately: on a lucky day the reduced goal (×0.75) can coincidentally
    // equal a single assignee's own boosted contribution, masking a stale-snapshot bug
    // behind an accidental "100%" — a real gap this test previously had.
    const date = findDate(false)

    act(() => {
      // Both calls fire before React re-renders — the second must still see the
      // first's effect via the synchronously-advanced ref, not a stale closure.
      result.current.stars.toggleTaskCompletion('dual', 'kid1', 'Mon', date)
      result.current.stars.toggleTaskCompletion('dual', 'kid2', 'Mon', date)
    })

    // Both assignees done -> the day is fully complete, not 50% (the bug's symptom:
    // the 2nd call would otherwise simulate from a stale pre-1st-toggle snapshot).
    expect(result.current.stars.statsFor('Mon', date).pct).toBe(100)
    expect(result.current.stars.currentStreak).toBe(1) // the crossing was correctly detected
  })

  it('addBonusStars adds to the lifetime ledger and to the day/child-scoped jar', () => {
    const { result } = setup()
    const date = '2026-07-06'
    act(() => result.current.stars.addBonusStars('kid', 4, 'Mon', date))

    expect(result.current.stars.totalStarsEarned).toBe(4)
    expect(result.current.stars.statsFor('Mon', date, 'kid').earned).toBeGreaterThanOrEqual(4)
    expect(result.current.stars.statsFor('Mon', date).earned).toBeGreaterThanOrEqual(4) // also counts for "everyone"
  })

  it('does not leak an internal helper field into the persisted ledger shape', () => {
    // Regression: applyDayOutcome's return value includes a `streakBonusStars` field
    // used only to compute the ledger total — spreading it wholesale into StarStats
    // (instead of destructuring it out first) silently persisted a stray key.
    const { result } = setup()
    act(() => result.current.stars.addBonusStars('kid', 4, 'Mon', '2026-07-06'))
    const persisted = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(Object.keys(persisted).sort()).toEqual(
      // No totalStarsSpent: spending lives in the StarLedger spend list, never here.
      ['totalStarsEarned', 'completionHistory', 'streakAwardedDates', 'currentStreak', 'longestStreak', 'bonusByDate'].sort(),
    )
  })

  it('a bonus award attributed to one child does not inflate a different child’s jar', () => {
    const { result } = setup()
    const date = '2026-07-06'
    act(() => result.current.stars.addBonusStars('kid', 4, 'Mon', date))
    expect(result.current.stars.statsFor('Mon', date, 'someone-else').earned).toBe(0)
  })

  it('a bonus award can push the day to 100% and award a streak, same as a task completion would', () => {
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 0,
        totalStarsSpent: 0,
        completionHistory: { '2026-07-04': 100, '2026-07-05': 100 },
        streakAwardedDates: { '2026-07-04': true, '2026-07-05': true },
        bonusByDate: {},
        currentStreak: 2,
        longestStreak: 2,
      }),
    )
    const { result } = setup()
    act(() => {
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
    })
    // No tasks at all today — the bonus alone must be able to reach the (fallback) goal.
    act(() => result.current.stars.addBonusStars('kid', 50, 'Mon', '2026-07-06'))

    expect(result.current.stars.currentStreak).toBe(3)
    expect(result.current.stars.totalStarsEarned).toBe(50 + 5) // mission stars + streak-3 bonus
  })

  it('keeps two children on independent wallets and ignores an unattributed historical spend', () => {
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 'hist', kind: 'PURCHASE', refId: 'movie', cost: 50, date: '2026-01-01' }]),
    )
    const { result } = setup()
    act(() => {
      for (const a of [...result.current.family.activities]) result.current.family.deleteActivity(a.id)
    })
    act(() => result.current.stars.addBonusStars('ava', 40, 'Mon', '2026-07-06'))
    act(() => result.current.stars.addBonusStars('ben', 7, 'Mon', '2026-07-06'))

    expect(result.current.stars.walletBalance('ava')).toBe(40)
    expect(result.current.stars.walletBalance('ben')).toBe(7)

    act(() => result.current.ledger.addPurchase('screen15', 10, 'ava'))
    expect(result.current.stars.walletBalance('ava')).toBe(30)
    expect(result.current.stars.walletBalance('ben')).toBe(7)
    expect(result.current.ledger.purchases.find((p) => p.refId === 'screen15')).toMatchObject({ childId: 'ava', cost: 10 })
    expect(result.current.ledger.spends.find((s) => s.id === 'hist')?.childId).toBeUndefined()
  })

  it('does not double-count a bonus if statsFor is called for the same date twice (pure read, no side effect)', () => {
    const { result } = setup()
    const date = '2026-07-06'
    act(() => result.current.stars.addBonusStars('kid', 4, 'Mon', date))
    const first = result.current.stars.statsFor('Mon', date, 'kid').earned
    const second = result.current.stars.statsFor('Mon', date, 'kid').earned
    expect(second).toBe(first)
  })
})
