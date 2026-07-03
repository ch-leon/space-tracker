import { describe, expect, it } from 'vitest'
import type { Activity, Completion } from '../types'
import {
  DEFAULT_STAR_GOAL,
  LUCKY_GAIN_MULTIPLIER,
  LUCKY_GOAL_MULTIPLIER,
  availableStars,
  earnedForDay,
  isLuckyDay,
  possibleForDay,
  progressPercent,
  starGoalForDay,
  streakBonus,
} from './stars'

const task = (over: Partial<Activity> = {}): Activity => ({
  id: 'a1',
  type: 'TASK',
  title: 'Task',
  icon: '⭐',
  timeBlock: 'MORNING',
  days: ['Mon'],
  stars: 10,
  assignees: ['c1'],
  ...over,
})

describe('isLuckyDay', () => {
  it('is deterministic for the same date', () => {
    expect(isLuckyDay('2026-07-01')).toBe(isLuckyDay('2026-07-01'))
  })

  it('is roughly 20% of dates over a large sample', () => {
    let lucky = 0
    const n = 2000
    for (let i = 0; i < n; i++) {
      const d = new Date(2020, 0, 1 + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (isLuckyDay(iso)) lucky++
    }
    expect(lucky / n).toBeGreaterThan(0.14)
    expect(lucky / n).toBeLessThan(0.26)
  })
})

describe('possibleForDay', () => {
  it('sums stars * assignees for tasks recurring on that weekday', () => {
    const activities = [
      task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['c1', 'c2'] }),
      task({ id: 'a2', days: ['Tue'], stars: 20, assignees: ['c1'] }), // different day
    ]
    expect(possibleForDay(activities, 'Mon')).toBe(20)
  })

  it('excludes events', () => {
    const activities = [task({ type: 'EVENT', stars: undefined, days: ['Mon'], assignees: ['c1'] })]
    expect(possibleForDay(activities, 'Mon')).toBe(0)
  })
})

describe('earnedForDay', () => {
  const date = '2026-07-06' // fixed; luckiness of this exact date is asserted below and used consistently
  const lucky = isLuckyDay(date)

  it('counts only completions for that date and weekday', () => {
    const activities = [task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['c1', 'c2'] })]
    const completions: Completion[] = [
      { activityId: 'a1', childId: 'c1', date },
      { activityId: 'a1', childId: 'c2', date: '2099-01-01' }, // wrong date, ignored
    ]
    const raw = 10 // only c1's completion counts
    const expected = lucky ? Math.round(raw * LUCKY_GAIN_MULTIPLIER) : raw
    expect(earnedForDay(activities, completions, date, 'Mon')).toBe(expected)
  })

  it('excludes events even if somehow marked complete', () => {
    const activities = [task({ id: 'e1', type: 'EVENT', stars: undefined, days: ['Mon'], assignees: ['c1'] })]
    const completions: Completion[] = [{ activityId: 'e1', childId: 'c1', date }]
    expect(earnedForDay(activities, completions, date, 'Mon')).toBe(0)
  })
})

describe('starGoalForDay', () => {
  it('falls back to the default goal when nothing is possible', () => {
    const date = '2026-08-11'
    const expected = isLuckyDay(date) ? Math.round(DEFAULT_STAR_GOAL * LUCKY_GOAL_MULTIPLIER) : DEFAULT_STAR_GOAL
    expect(starGoalForDay(0, date)).toBe(expected)
  })

  it('reduces the goal on a lucky day, keeps it as-is otherwise', () => {
    // Search a wide, guaranteed-large sample (not a small fixed cycle, which could —
    // and once did, in an earlier version of this test — contain zero lucky dates by
    // chance) for one lucky and one non-lucky date to exercise both branches.
    let luckyDate = ''
    let normalDate = ''
    for (let i = 0; i < 5000 && (!luckyDate || !normalDate); i++) {
      const d = new Date(2020, 0, 1 + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (isLuckyDay(iso)) luckyDate ||= iso
      else normalDate ||= iso
    }
    expect(luckyDate, 'expected to find at least one lucky date in the sample').not.toBe('')
    expect(normalDate, 'expected to find at least one non-lucky date in the sample').not.toBe('')
    expect(starGoalForDay(100, luckyDate)).toBe(75)
    expect(starGoalForDay(100, normalDate)).toBe(100)
  })
})

describe('progressPercent', () => {
  it('caps at 100', () => {
    expect(progressPercent(200, 100)).toBe(100)
  })

  it('is proportional below the cap', () => {
    expect(progressPercent(50, 100)).toBe(50)
  })

  it('is 0 when the goal is non-positive (never NaN/Infinity)', () => {
    expect(progressPercent(10, 0)).toBe(0)
  })
})

describe('streakBonus', () => {
  it.each([
    [0, 0],
    [2, 0],
    [3, 5],
    [6, 5],
    [7, 20],
    [13, 20],
    [14, 50],
    [29, 50],
    [30, 100],
    [100, 100],
  ])('streak %i -> bonus %i', (streak, bonus) => {
    expect(streakBonus(streak)).toBe(bonus)
  })
})

describe('availableStars', () => {
  it('is earned minus spent', () => {
    expect(availableStars(100, 40)).toBe(60)
  })

  it('never goes negative', () => {
    expect(availableStars(10, 40)).toBe(0)
  })
})
