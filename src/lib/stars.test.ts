import { describe, expect, it } from 'vitest'
import type { Activity, Completion, StarSpend } from '../types'
import {
  addWalletCredits,
  keepEarningsCredits,
  settlementCredits,
  DEFAULT_STAR_GOAL,
  LUCKY_GAIN_MULTIPLIER,
  LUCKY_GOAL_MULTIPLIER,
  availableStars,
  blockTaskCounts,
  earnedForChildOnDay,
  earnedForDay,
  isLuckyDay,
  possibleForChildOnDay,
  possibleForDay,
  progressPercent,
  starGoalForDay,
  starsEarnedBy,
  streakBonus,
  walletBalance,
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

describe('possibleForChildOnDay', () => {
  it('sums only the given child’s own task stars, unmultiplied by co-assignees', () => {
    const activities = [
      task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['c1', 'c2'] }),
      task({ id: 'a2', days: ['Mon'], stars: 5, assignees: ['c1'] }),
      task({ id: 'a3', days: ['Mon'], stars: 20, assignees: ['c2'] }), // not c1's
    ]
    expect(possibleForChildOnDay(activities, 'c1', 'Mon')).toBe(15)
  })
})

describe('earnedForChildOnDay', () => {
  const date = '2026-07-06'
  const lucky = isLuckyDay(date)

  it('only counts the given child’s own completed tasks', () => {
    const activities = [task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['c1', 'c2'] })]
    const completions: Completion[] = [
      { activityId: 'a1', childId: 'c1', date },
      { activityId: 'a1', childId: 'c2', date }, // different child, should not count for c1
    ]
    const expected = lucky ? Math.round(10 * LUCKY_GAIN_MULTIPLIER) : 10
    expect(earnedForChildOnDay(activities, completions, 'c1', date, 'Mon')).toBe(expected)
  })

  it('ignores tasks the child is not assigned to', () => {
    const activities = [task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['c2'] })]
    const completions: Completion[] = [{ activityId: 'a1', childId: 'c2', date }]
    expect(earnedForChildOnDay(activities, completions, 'c1', date, 'Mon')).toBe(0)
  })
})

describe('blockTaskCounts', () => {
  it('counts total and fully-cleared tasks for a block, excluding events', () => {
    const date = '2026-07-06'
    const activities = [
      task({ id: 'a1', timeBlock: 'MORNING', days: ['Mon'], assignees: ['c1'] }),
      task({ id: 'a2', timeBlock: 'MORNING', days: ['Mon'], assignees: ['c1', 'c2'] }),
      task({ id: 'e1', type: 'EVENT', stars: undefined, timeBlock: 'MORNING', days: ['Mon'], assignees: ['c1'] }),
      task({ id: 'a3', timeBlock: 'AFTERNOON', days: ['Mon'], assignees: ['c1'] }), // different block
    ]
    const completions: Completion[] = [
      { activityId: 'a1', childId: 'c1', date }, // a1 fully done (only assignee)
      { activityId: 'a2', childId: 'c1', date }, // a2 only half done (c2 missing)
    ]
    expect(blockTaskCounts(activities, completions, 'Mon', date, 'MORNING')).toEqual({ total: 2, done: 1 })
  })

  it('scopes both total and done to one child when given', () => {
    const date = '2026-07-06'
    const activities = [
      task({ id: 'a1', timeBlock: 'MORNING', days: ['Mon'], assignees: ['c1'] }),
      task({ id: 'a2', timeBlock: 'MORNING', days: ['Mon'], assignees: ['c2'] }), // not c1's
    ]
    const completions: Completion[] = [{ activityId: 'a1', childId: 'c1', date }]
    expect(blockTaskCounts(activities, completions, 'Mon', date, 'MORNING', 'c1')).toEqual({ total: 1, done: 1 })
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

describe('walletBalance', () => {
  it('is starsEarnedBy minus starsSpentBy for each child, and the public balance never goes negative', () => {
    const activities = [task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['ava', 'ben'] })]
    const date = '2026-07-06' // Monday
    const completions: Completion[] = [
      { activityId: 'a1', childId: 'ava', date },
      { activityId: 'a1', childId: 'ben', date },
    ]
    const bonusByDate = { '2026-07-06': { ava: 4 } }
    const avaEarned = earnedForChildOnDay(activities, completions, 'ava', date, 'Mon') + 4
    const benEarned = earnedForChildOnDay(activities, completions, 'ben', date, 'Mon')
    expect(starsEarnedBy(activities, completions, bonusByDate, 'ava')).toBe(avaEarned)
    expect(starsEarnedBy(activities, completions, bonusByDate, 'ben')).toBe(benEarned)

    const spends: StarSpend[] = [
      { id: 's1', kind: 'PURCHASE', refId: 'screen15', cost: 3, date, childId: 'ava' },
      { id: 's2', kind: 'PURCHASE', refId: 'movie', cost: 100, date: '2026-01-01' },
    ]
    const before = JSON.stringify(spends)
    expect(walletBalance('ava', activities, completions, bonusByDate, spends)).toBe(avaEarned - 3)
    expect(walletBalance('ben', activities, completions, bonusByDate, spends)).toBe(benEarned)
    expect(walletBalance('ava', activities, completions, bonusByDate, spends)).not.toBe(
      walletBalance('ben', activities, completions, bonusByDate, spends),
    )
    expect(JSON.stringify(spends)).toBe(before)
    expect(spends[1].childId).toBeUndefined()

    const overspent: StarSpend[] = [{ id: 's3', kind: 'PURCHASE', refId: 'toy', cost: 999, date, childId: 'ben' }]
    expect(walletBalance('ben', activities, completions, bonusByDate, overspent)).toBe(0)
  })
})

describe('settlementCredits', () => {
  const settle = (over: Partial<Parameters<typeof settlementCredits>[0]>) =>
    settlementCredits({
      childIds: ['ava', 'ben'],
      activities: [],
      completions: [],
      bonusByDate: {},
      spends: [],
      totalStarsEarned: 0,
      ...over,
    })
  const pledge = (childId: string | undefined, cost: number): StarSpend => ({
    id: `p-${childId}-${cost}`,
    kind: 'PLEDGE',
    refId: 'g1',
    cost,
    date: '2026-07-06',
    childId,
  })

  it('gives nothing when the wallets already hold the whole bank', () => {
    expect(settle({ bonusByDate: { '2026-07-06': { ava: 30, ben: 10 } }, totalStarsEarned: 40 })).toEqual({})
  })

  it('clears the shortfall of a hero who pledged more than they had earned', () => {
    // Bank 60, Ava earned 10 but pledged 50 of it. Ben's 50 must not be touched.
    const bonusByDate = { '2026-07-06': { ava: 10, ben: 50 } }
    expect(settle({ bonusByDate, spends: [pledge('ava', 50)], totalStarsEarned: 60 })).toEqual({ ava: 40 })
  })

  it.each([
    { ava: 0, ben: 0, total: 0, spends: [] },
    { ava: 10, ben: 50, total: 60, spends: [pledge('ava', 50)] },
    { ava: 10, ben: 50, total: 165, spends: [pledge('ava', 50), pledge(undefined, 20)] },
    { ava: 80, ben: 5, total: 90, spends: [pledge(undefined, 85)] },
    { ava: 80, ben: 5, total: 40, spends: [pledge('ben', 9)] }, // quest rewards raised since
  ])('never shrinks a wallet, and never loses stars from the bank: %o', ({ ava, ben, total, spends }) => {
    const bonusByDate = { '2026-07-06': { ava, ben } }
    const credits = settle({ bonusByDate, spends, totalStarsEarned: total })
    const settled = addWalletCredits(bonusByDate, credits)
    let sum = 0
    for (const id of ['ava', 'ben']) {
      const now = walletBalance(id, [], [], settled, spends)
      expect(now).toBeGreaterThanOrEqual(walletBalance(id, [], [], bonusByDate, spends))
      sum += now
    }
    const oldBank = Math.max(0, total - spends.reduce((t, s) => t + s.cost, 0))
    expect(sum).toBeGreaterThanOrEqual(oldBank)
  })
})

describe('keepEarningsCredits', () => {
  const quest = task({ id: 'a1', days: ['Mon'], stars: 10, assignees: ['ava'] })
  const done: Completion[] = [{ activityId: 'a1', childId: 'ava', date: '2026-07-13' }]

  it("lets a raised reward count for today, but not for earlier days", () => {
    const raised = { ...quest, stars: 20 }
    expect(keepEarningsCredits([quest], done, 'a1', raised, '2026-07-13')).toEqual({})
    expect(keepEarningsCredits([quest], done, 'a1', raised, '2026-07-14').ava).toBeLessThan(0)
  })

  it('keeps stars from a quest that is deleted on the day it was done', () => {
    const paid = earnedForChildOnDay([quest], done, 'ava', '2026-07-13', 'Mon')
    expect(keepEarningsCredits([quest], done, 'a1', null, '2026-07-13')).toEqual({ ava: paid })
  })
})
