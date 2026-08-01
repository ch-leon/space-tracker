import type { FamilyGoal, GoalStatus, Pledge } from '../types'
import { progressPercent } from './stars'

/** Tap amounts offered on a goal panel, before clamping. */
export const PLEDGE_STEPS: readonly number[] = [5, 10, 25, 50]

/** Total stars pledged to one goal. */
export function pledgedFor(pledges: Pledge[], goalId: string): number {
  return pledges.filter((p) => p.refId === goalId).reduce((sum, p) => sum + p.cost, 0)
}

/** Status from the two things that determine it. Never stored. */
export function goalStatus(goal: FamilyGoal, pledged: number): GoalStatus {
  if (goal.redeemedAt) return 'REDEEMED'
  return pledged >= goal.cost ? 'REACHED' : 'ACTIVE'
}

/** Everything a goal panel needs to render itself. */
export function goalProgress(
  goal: FamilyGoal,
  pledges: Pledge[],
): { pledged: number; remaining: number; pct: number; status: GoalStatus } {
  const pledged = pledgedFor(pledges, goal.id)
  return {
    pledged,
    remaining: Math.max(0, goal.cost - pledged),
    // Reuses the economy's own clamp rather than a second percentage implementation.
    pct: progressPercent(pledged, goal.cost),
    status: goalStatus(goal, pledged),
  }
}

/** childId -> stars pledged, for the crew contribution dots. */
export function contributionsByChild(pledges: Pledge[], goalId: string): Record<string, number> {
  return pledges
    .filter((p) => p.refId === goalId)
    .reduce<Record<string, number>>((acc, p) => {
      acc[p.childId] = (acc[p.childId] ?? 0) + p.cost
      return acc
    }, {})
}

/**
 * The amount a pledge tap actually commits — the single implementation of the overdraw and
 * over-funding rules. Callers must apply it at COMMIT time against the live balance, not
 * only when rendering the options: goals share one bank, so a value clamped at render can
 * be stale by the time a hero face is tapped.
 */
export function clampPledge(step: number, available: number, remaining: number): number {
  return Math.max(0, Math.min(step, available, remaining))
}

/**
 * Distinct pledge amounts to offer for a goal. Steps that clamp to the same value collapse,
 * so 3★ remaining shows one `+★3` rather than four buttons that all commit 3.
 */
export function pledgeOptions(available: number, remaining: number): number[] {
  const amounts = PLEDGE_STEPS.map((step) => clampPledge(step, available, remaining)).filter((n) => n > 0)
  return [...new Set(amounts)]
}

/**
 * Splits goals into the page's display groups.
 *
 * Open goals put REACHED first so a finished goal cannot scroll out of sight while it waits
 * on a parent, then ACTIVE by `createdAt` ascending. Deliberately NOT ordered by progress:
 * a goal must never jump position because someone pledged to it.
 *
 * `filter` before `sort` is load-bearing — it copies, so the caller's array is never sorted
 * in place.
 */
export function partitionGoals(
  goals: FamilyGoal[],
  pledges: Pledge[],
): { open: FamilyGoal[]; redeemed: FamilyGoal[] } {
  const rank = (g: FamilyGoal) => (goalStatus(g, pledgedFor(pledges, g.id)) === 'REACHED' ? 0 : 1)
  return {
    open: goals
      .filter((g) => !g.redeemedAt)
      .sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt)),
    redeemed: goals
      .filter((g) => g.redeemedAt)
      .sort((a, b) => (b.redeemedAt ?? '').localeCompare(a.redeemedAt ?? '')),
  }
}
