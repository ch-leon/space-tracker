import type { Activity, Completion, DayOfWeek, StarSpend } from '../types'
import { dowOf } from './date'
import { hashStr } from './hash'
import { starsSpentBy } from './ledger'

/** Focus/Days bonus stars already stored as date -> childId -> stars. */
export type BonusByDate = Readonly<Record<string, Readonly<Record<string, number>>>>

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
    if ((byChild?.[childId] ?? 0) !== 0) dates.add(date)
  }
  let total = 0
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
