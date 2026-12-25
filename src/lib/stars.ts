import type { Activity, Completion, DayOfWeek, StarSpend } from '../types'
import { dowOf } from './date'
import { hashStr } from './hash'
import { starsSpentBy, sumSpends } from './ledger'

/** Focus/Days bonus stars already stored as date -> childId -> stars. */
export type BonusByDate = Readonly<Record<string, Readonly<Record<string, number>>>>

/**
 * Reserved, non-date keys inside `bonusByDate`. They live there so both the local and the
 * Supabase copies carry them without a schema change. Every daily-jar read looks up one
 * date, so neither key can leak into a day's progress.
 *
 * WALLET_CREDITS: childId -> stars in that child's wallet that belong to no single day
 * (their share of streak bonuses, the one-time settlement, earnings kept after a quest edit).
 * WALLETS_SETTLED: present once the old shared balance has been shared out.
 */
export const WALLET_CREDITS = 'wallet-credits'
export const WALLETS_SETTLED = 'wallets-settled'

export const LUCKY_DAY_CHANCE = 0.2
export const LUCKY_GOAL_MULTIPLIER = 0.75
export const LUCKY_GAIN_MULTIPLIER = 1.5
export const DEFAULT_STAR_GOAL = 50

/** [streakLength threshold, bonus stars], checked highest-first. */
const STREAK_THRESHOLDS: readonly (readonly [number, number])[] = [
  [30, 100],
  [14, 50],
  [7, 20],
  [3, 5],
]

/**
 * Whether `dateIso` is a "lucky day" — 20% of calendar dates, deterministic (not
 * re-rolled on every render, and needs no persisted flag: it's a pure function of the
 * date itself, namespaced so it can never collide with unrelated `hashStr` callers
 * like the design system's per-item rotation).
 */
export function isLuckyDay(dateIso: string): boolean {
  const unit = (hashStr(`lucky:${dateIso}`) % 1000) / 1000
  return unit < LUCKY_DAY_CHANCE
}

function tasksOnWeekday(activities: Activity[], dayOfWeek: DayOfWeek): Activity[] {
  return activities.filter((a) => a.type === 'TASK' && a.days.includes(dayOfWeek))
}

/** Total possible stars for tasks recurring on this weekday (unadjusted by lucky day). */
export function possibleForDay(activities: Activity[], dayOfWeek: DayOfWeek): number {
  return tasksOnWeekday(activities, dayOfWeek).reduce((sum, a) => sum + (a.stars ?? 0) * a.assignees.length, 0)
}

/** Stars actually earned on `date` from completions, lucky-day gain multiplier applied. */
export function earnedForDay(
  activities: Activity[],
  completions: Completion[],
  date: string,
  dayOfWeek: DayOfWeek,
): number {
  const tasks = tasksOnWeekday(activities, dayOfWeek)
  const raw = tasks.reduce((sum, a) => {
    const doneCount = a.assignees.filter((childId) =>
      completions.some((c) => c.activityId === a.id && c.childId === childId && c.date === date),
    ).length
    return sum + doneCount * (a.stars ?? 0)
  }, 0)
  return isLuckyDay(date) ? Math.round(raw * LUCKY_GAIN_MULTIPLIER) : raw
}

/** Possible stars for one specific child's own tasks on this weekday (unadjusted). */
export function possibleForChildOnDay(activities: Activity[], childId: string, dayOfWeek: DayOfWeek): number {
  return tasksOnWeekday(activities, dayOfWeek)
    .filter((a) => a.assignees.includes(childId))
    .reduce((sum, a) => sum + (a.stars ?? 0), 0)
}

/** Stars earned by one specific child on `date` (their own tasks only), lucky-day applied. */
export function earnedForChildOnDay(
  activities: Activity[],
  completions: Completion[],
  childId: string,
  date: string,
  dayOfWeek: DayOfWeek,
): number {
  const raw = tasksOnWeekday(activities, dayOfWeek)
    .filter((a) => a.assignees.includes(childId))
    .reduce((sum, a) => {
      const done = completions.some((c) => c.activityId === a.id && c.childId === childId && c.date === date)
      return sum + (done ? (a.stars ?? 0) : 0)
    }, 0)
  return isLuckyDay(date) ? Math.round(raw * LUCKY_GAIN_MULTIPLIER) : raw
}

export interface BlockCounts {
  /** Tasks in this block (for this weekday, optionally scoped to one child's assignments). */
  total: number
  /** Tasks where every (in-scope) assignee has completed. */
  done: number
}

/**
 * How many of this block's tasks are fully cleared, for the chapter-strip "N/M CLEARED"
 * label. Events aren't counted — they have no completion state. When `childId` is given,
 * both `total` and "fully cleared" are scoped to that child's own assignment.
 */
export function blockTaskCounts(
  activities: Activity[],
  completions: Completion[],
  dayOfWeek: DayOfWeek,
  date: string,
  timeBlock: Activity['timeBlock'],
  childId?: string,
): BlockCounts {
  const tasks = tasksOnWeekday(activities, dayOfWeek).filter(
    (a) => a.timeBlock === timeBlock && (!childId || a.assignees.includes(childId)),
  )
  const isDone = (a: Activity) => {
    const assignees = childId ? [childId] : a.assignees
    return assignees.every((cid) => completions.some((c) => c.activityId === a.id && c.childId === cid && c.date === date))
  }
  return { total: tasks.length, done: tasks.filter(isDone).length }
}

/** The day's star goal — possible stars (fallback 50 if none), reduced on a lucky day. */
export function starGoalForDay(possible: number, date: string): number {
  const base = possible > 0 ? possible : DEFAULT_STAR_GOAL
  return isLuckyDay(date) ? Math.round(base * LUCKY_GOAL_MULTIPLIER) : base
}

/** Rocket position: 0–100. */
export function progressPercent(earned: number, goal: number): number {
  if (goal <= 0) return 0
  return Math.min(100, (earned / goal) * 100)
}

/** Bonus stars for reaching a streak length (0 if below every threshold). */
export function streakBonus(streakLength: number): number {
  for (const [threshold, bonus] of STREAK_THRESHOLDS) {
    if (streakLength >= threshold) return bonus
  }
  return 0
}

/** Spendable balance. Never negative — earned/spent are kept in sync by the ledger,
 * but this guards against any transient drift rather than surfacing a negative wallet. */
export function availableStars(totalEarned: number, totalSpent: number): number {
  return Math.max(0, totalEarned - totalSpent)
}

/** Lifetime stars credited to one child: their task completions plus their bonus awards. */
export function starsEarnedBy(
  activities: Activity[],
  completions: Completion[],
  bonusByDate: BonusByDate,
  childId: string,
): number {
  if (!childId) return 0
  const dates = new Set<string>()
  for (const completion of completions) {
    if (completion.childId === childId) dates.add(completion.date)
  }
  for (const [date, byChild] of Object.entries(bonusByDate)) {
    if (date === WALLET_CREDITS || date === WALLETS_SETTLED) continue
    if ((byChild?.[childId] ?? 0) !== 0) dates.add(date)
  }
  let total = bonusByDate[WALLET_CREDITS]?.[childId] ?? 0
  for (const date of dates) {
    total += earnedForChildOnDay(activities, completions, childId, date, dowOf(new Date(`${date}T00:00:00`)))
    total += bonusByDate[date]?.[childId] ?? 0
  }
  return total
}

/**
 * Public wallet for one child: stars they earned minus stars spent in their name.
 * Never negative. Unattributed spends are not debited from anyone.
 */
export function walletBalance(
  childId: string,
  activities: Activity[],
  completions: Completion[],
  bonusByDate: BonusByDate,
  spends: readonly StarSpend[],
): number {
  return availableStars(starsEarnedBy(activities, completions, bonusByDate, childId), starsSpentBy(spends, childId))
}

/** Splits stars evenly between heroes, rounding up so nobody gets a smaller share. */
export function shareEqually(stars: number, childIds: readonly string[]): Record<string, number> {
  if (stars <= 0 || childIds.length === 0) return {}
  const share = Math.ceil(stars / childIds.length)
  return Object.fromEntries(childIds.map((id) => [id, share]))
}

/** Adds per-child credits to the wallet-credit entry, leaving every date untouched. */
export function addWalletCredits(
  bonusByDate: BonusByDate,
  credits: Readonly<Record<string, number>>,
): Record<string, Record<string, number>> {
  const next = { ...(bonusByDate[WALLET_CREDITS] ?? {}) }
  for (const [childId, stars] of Object.entries(credits)) next[childId] = (next[childId] ?? 0) + stars
  return { ...bonusByDate, [WALLET_CREDITS]: next }
}

export interface SettlementInput {
  childIds: readonly string[]
  activities: Activity[]
  completions: Completion[]
  bonusByDate: BonusByDate
  spends: StarSpend[]
  totalStarsEarned: number
}

/**
 * One-time credits for the move from the shared bank to personal wallets.
 *
 * - A hero who pledged more than they had earned (the shared bank allowed it) has the
 *   shortfall cleared, so their next stars are not swallowed by an invisible debt.
 * - Whatever the shared bank held beyond the wallets (streak bonuses, mostly) is shared equally.
 *
 * Credits are never negative: no wallet shrinks, and together the wallets hold at least
 * what the shared bank held.
 */
export function settlementCredits({
  childIds,
  activities,
  completions,
  bonusByDate,
  spends,
  totalStarsEarned,
}: SettlementInput): Record<string, number> {
  const credits: Record<string, number> = {}
  let inWallets = 0
  for (const childId of childIds) {
    const net = starsEarnedBy(activities, completions, bonusByDate, childId) - starsSpentBy(spends, childId)
    if (net < 0) credits[childId] = -net
    else inWallets += net
  }
  const leftover = availableStars(totalStarsEarned, sumSpends(spends)) - inWallets
  for (const [childId, share] of Object.entries(shareEqually(leftover, childIds))) {
    credits[childId] = (credits[childId] ?? 0) + share
  }
  return credits
}

/**
 * Credits that keep each hero's past earnings unchanged when a grown-up edits or deletes a
 * quest. Task earnings are derived from the current quest, so without this, deleting one
 * would take back every star it ever paid. `next` is null for a delete.
 *
 * Past days are frozen both ways. Today can still go up with a raised reward, never down.
 */
export function keepEarningsCredits(
  activities: Activity[],
  completions: Completion[],
  activityId: string,
  next: Activity | null,
  today: string,
): Record<string, number> {
  const after = activities.flatMap((a) => (a.id !== activityId ? [a] : next ? [next] : []))
  const credits: Record<string, number> = {}
  for (const { childId, date } of completions.filter((c) => c.activityId === activityId)) {
    const dow = dowOf(new Date(`${date}T00:00:00`))
    const onDay = completions.filter((c) => c.date === date && c.childId === childId)
    const lost =
      earnedForChildOnDay(activities, onDay, childId, date, dow) - earnedForChildOnDay(after, onDay, childId, date, dow)
    const credit = date >= today ? Math.max(0, lost) : lost
    if (credit !== 0) credits[childId] = (credits[childId] ?? 0) + credit
  }
  return credits
}
