import { describe, expect, it } from 'vitest'
import type { FamilyGoal, Pledge } from '../types'
import {
  PLEDGE_STEPS,
  clampPledge,
  contributionsByChild,
  goalProgress,
  partitionGoals,
  pledgeOptions,
  pledgedFor,
} from './goals'

const goal = (over: Partial<FamilyGoal> = {}): FamilyGoal => ({
  id: 'g1',
  title: 'Trampoline',
  icon: '🤸',
  cost: 100,
  createdAt: '2026-07-01T00:00:00.000Z',
  ...over,
})

const pledge = (over: Partial<Pledge> = {}): Pledge => ({
  id: 'p1',
  kind: 'PLEDGE',
  refId: 'g1',
  childId: 'leo',
  cost: 10,
  date: '2026-07-02',
  ...over,
})

describe('pledgedFor', () => {
  it('is 0 when nothing is pledged', () => {
    expect(pledgedFor([], 'g1')).toBe(0)
  })

  it("sums only this goal's pledges", () => {
    const pledges = [
      pledge({ id: 'a', refId: 'g1', cost: 10 }),
      pledge({ id: 'b', refId: 'g2', cost: 50 }),
      pledge({ id: 'c', refId: 'g1', cost: 25 }),
    ]
    expect(pledgedFor(pledges, 'g1')).toBe(35)
  })
})

describe('goalProgress', () => {
  it('is ACTIVE and 0% with no pledges', () => {
    expect(goalProgress(goal(), [])).toEqual({ pledged: 0, remaining: 100, pct: 0, status: 'ACTIVE' })
  })

  it('is ACTIVE part-way there', () => {
    expect(goalProgress(goal(), [pledge({ cost: 25 })])).toEqual({
      pledged: 25,
      remaining: 75,
      pct: 25,
      status: 'ACTIVE',
    })
  })

  it('is REACHED at exactly the cost', () => {
    const result = goalProgress(goal(), [pledge({ cost: 100 })])
    expect(result.status).toBe('REACHED')
    expect(result.remaining).toBe(0)
    expect(result.pct).toBe(100)
  })

  it('never reports negative remaining or over 100%', () => {
    const result = goalProgress(goal(), [pledge({ cost: 150 })])
    expect(result.remaining).toBe(0)
    expect(result.pct).toBe(100)
  })

  it('is REDEEMED once redeemedAt is stamped, regardless of pledges', () => {
    const redeemed = goal({ redeemedAt: '2026-07-20T00:00:00.000Z' })
    expect(goalProgress(redeemed, [pledge({ cost: 100 })]).status).toBe('REDEEMED')
    expect(goalProgress(redeemed, []).status).toBe('REDEEMED')
  })
})

describe('contributionsByChild', () => {
  it('is empty with no pledges', () => {
    expect(contributionsByChild([], 'g1')).toEqual({})
  })

  it('totals each hero separately and ignores other goals', () => {
    const pledges = [
      pledge({ id: 'a', childId: 'leo', cost: 10 }),
      pledge({ id: 'b', childId: 'mia', cost: 25 }),
      pledge({ id: 'c', childId: 'leo', cost: 5 }),
      pledge({ id: 'd', childId: 'leo', cost: 99, refId: 'g2' }),
    ]
    expect(contributionsByChild(pledges, 'g1')).toEqual({ leo: 15, mia: 25 })
  })
})

describe('clampPledge', () => {
  it('returns the step when nothing constrains it', () => {
    expect(clampPledge(10, 500, 500)).toBe(10)
  })

  it('is limited by available stars', () => {
    expect(clampPledge(50, 7, 500)).toBe(7)
  })

  it('is limited by what the goal still needs', () => {
    expect(clampPledge(50, 500, 3)).toBe(3)
  })

  it('is 0 rather than negative when the goal needs nothing', () => {
    expect(clampPledge(50, 500, 0)).toBe(0)
  })

  it('is 0 when the bank is empty', () => {
    expect(clampPledge(5, 0, 100)).toBe(0)
  })
})

describe('pledgeOptions', () => {
  it('offers every step when the bank and goal are large', () => {
    expect(pledgeOptions(1000, 1000)).toEqual([...PLEDGE_STEPS])
  })

  it('collapses steps that clamp to the same amount', () => {
    // With 3 left to go, every step clamps to 3 — offer it once, not four times.
    expect(pledgeOptions(500, 3)).toEqual([3])
  })

  it('is empty when nothing can be pledged', () => {
    expect(pledgeOptions(0, 100)).toEqual([])
    expect(pledgeOptions(100, 0)).toEqual([])
  })
})

describe('partitionGoals', () => {
  it('is empty for no goals', () => {
    expect(partitionGoals([], [])).toEqual({ open: [], redeemed: [] })
  })

  it('puts REACHED goals above ACTIVE ones', () => {
    const active = goal({ id: 'active', createdAt: '2026-07-01T00:00:00.000Z' })
    const reached = goal({ id: 'reached', createdAt: '2026-07-05T00:00:00.000Z' })
    const { open } = partitionGoals([active, reached], [pledge({ refId: 'reached', cost: 100 })])
    expect(open.map((g) => g.id)).toEqual(['reached', 'active'])
  })

  it('orders ACTIVE goals oldest first', () => {
    const newer = goal({ id: 'newer', createdAt: '2026-07-10T00:00:00.000Z' })
    const older = goal({ id: 'older', createdAt: '2026-07-01T00:00:00.000Z' })
    const { open } = partitionGoals([newer, older], [])
    expect(open.map((g) => g.id)).toEqual(['older', 'newer'])
  })

  it('does not reorder when a pledge lands short of the target', () => {
    const first = goal({ id: 'first', createdAt: '2026-07-01T00:00:00.000Z' })
    const second = goal({ id: 'second', createdAt: '2026-07-02T00:00:00.000Z' })
    const { open } = partitionGoals([first, second], [pledge({ refId: 'second', cost: 99 })])
    expect(open.map((g) => g.id)).toEqual(['first', 'second'])
  })

  it('separates redeemed goals, newest first', () => {
    const early = goal({ id: 'early', redeemedAt: '2026-07-05T00:00:00.000Z' })
    const late = goal({ id: 'late', redeemedAt: '2026-07-20T00:00:00.000Z' })
    const open = goal({ id: 'open' })
    const result = partitionGoals([early, late, open], [])
    expect(result.open.map((g) => g.id)).toEqual(['open'])
    expect(result.redeemed.map((g) => g.id)).toEqual(['late', 'early'])
  })

  it('does not mutate the array it is given', () => {
    // It sorts, and Array.prototype.sort is in-place — the caller's list must survive.
    const goals = [goal({ id: 'b', createdAt: '2026-07-09T00:00:00.000Z' }), goal({ id: 'a', createdAt: '2026-07-01T00:00:00.000Z' })]
    partitionGoals(goals, [])
    expect(goals.map((g) => g.id)).toEqual(['b', 'a'])
  })
})
