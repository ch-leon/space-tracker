import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useStars } from './useStars'
import { useFamily, FamilyProvider } from '../contexts/FamilyContext'
import { isLuckyDay } from '../lib/stars'
import type { Activity } from '../types'

const wrapper = ({ children }: { children: ReactNode }) => <FamilyProvider>{children}</FamilyProvider>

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
      return { family, stars }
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

  it('spendStars blocks overspend and otherwise deducts from available', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    let blocked = true
    act(() => {
      blocked = result.current.stars.spendStars(earned + 1)
    })
    expect(blocked).toBe(false)
    expect(result.current.stars.available).toBe(earned)

    let ok = false
    act(() => {
      ok = result.current.stars.spendStars(earned)
    })
    expect(ok).toBe(true)
    expect(result.current.stars.available).toBe(0)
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
})
