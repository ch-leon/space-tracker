import { useCallback } from 'react'
import { useFamily } from '../contexts/FamilyContext'
import { usePersistentState } from '../lib/storage'
import { toggleCompletionIn } from '../lib/completions'
import { todayIso } from '../lib/date'
import {
  LUCKY_GAIN_MULTIPLIER,
  availableStars,
  earnedForDay,
  isLuckyDay,
  possibleForDay,
  progressPercent,
  starGoalForDay,
  streakBonus,
} from '../lib/stars'
import type { DayOfWeek } from '../types'

interface StarStats {
  totalStarsEarned: number
  totalStarsSpent: number
  /** date (YYYY-MM-DD) -> that day's most recent progress %, so streaks survive reload. */
  completionHistory: Record<string, number>
  /** Dates that have ever been credited a streak bonus — permanent, so toggling a task
   * off and back on the same day (dipping below 100% and back) can't re-earn it. */
  streakAwardedDates: Record<string, true>
  currentStreak: number
  longestStreak: number
}

const INITIAL_STATS: StarStats = {
  totalStarsEarned: 0,
  totalStarsSpent: 0,
  completionHistory: {},
  streakAwardedDates: {},
  currentStreak: 0,
  longestStreak: 0,
}

/** Consecutive prior local dates (inclusive of `date`) with a recorded 100%+ day. */
function consecutiveStreakEndingAt(history: Record<string, number>, date: string): number {
  let streak = 0
  const cursor = new Date(`${date}T00:00:00`) // local midnight — avoid any UTC round-trip
  for (let i = 0; i < 3650; i++) {
    if ((history[todayIso(cursor)] ?? 0) < 100) break
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/**
 * The star economy, layered over `FamilyContext`. Star balances are always derived —
 * `completionHistory`/streak counters are the only thing persisted here; earned/spent
 * are a running ledger, not a cache of a recomputable value.
 */
export function useStars() {
  const { activities, completions, isComplete, toggleCompletion: familyToggle } = useFamily()
  const [stats, setStats] = usePersistentState<StarStats>('st_star_stats', INITIAL_STATS)

  const statsFor = useCallback(
    (dayOfWeek: DayOfWeek, date: string) => {
      const possible = possibleForDay(activities, dayOfWeek)
      const earned = earnedForDay(activities, completions, date, dayOfWeek)
      const goal = starGoalForDay(possible, date)
      return { possible, earned, goal, pct: progressPercent(earned, goal), lucky: isLuckyDay(date) }
    },
    [activities, completions],
  )

  const toggleTaskCompletion = useCallback(
    (activityId: string, childId: string, dayOfWeek: DayOfWeek, date: string) => {
      const activity = activities.find((a) => a.id === activityId)
      if (!activity) return

      const wasComplete = isComplete(activityId, childId, date)
      const delta = Math.round((activity.stars ?? 0) * (isLuckyDay(date) ? LUCKY_GAIN_MULTIPLIER : 1))
      familyToggle(activityId, childId, date)

      // Simulate the post-toggle completions ourselves — familyToggle's state update
      // is async, so `completions` in this closure is still pre-toggle.
      const nextCompletions = toggleCompletionIn(completions, activityId, childId, date)
      const possible = possibleForDay(activities, dayOfWeek)
      const earned = earnedForDay(activities, nextCompletions, date, dayOfWeek)
      const pct = progressPercent(earned, starGoalForDay(possible, date))

      setStats((prev) => {
        const totalStarsEarned = Math.max(0, prev.totalStarsEarned + (wasComplete ? -delta : delta))
        const completionHistory = { ...prev.completionHistory, [date]: pct }

        let currentStreak = prev.currentStreak
        let longestStreak = prev.longestStreak
        let streakAwardedDates = prev.streakAwardedDates
        let bonus = 0
        // Award at most once per date, ever — not once per "crossing" — so a
        // toggle-off-then-on within the same day can't re-earn the streak bonus.
        if (pct >= 100 && !prev.streakAwardedDates[date]) {
          currentStreak = consecutiveStreakEndingAt(completionHistory, date)
          longestStreak = Math.max(longestStreak, currentStreak)
          bonus = streakBonus(currentStreak)
          streakAwardedDates = { ...prev.streakAwardedDates, [date]: true }
        }

        return {
          ...prev,
          totalStarsEarned: totalStarsEarned + bonus,
          completionHistory,
          streakAwardedDates,
          currentStreak,
          longestStreak,
        }
      })
    },
    [activities, completions, isComplete, familyToggle, setStats],
  )

  /** Blocks the spend and returns false if the balance is insufficient. */
  const spendStars = useCallback(
    (cost: number): boolean => {
      if (availableStars(stats.totalStarsEarned, stats.totalStarsSpent) < cost) return false
      setStats((prev) => ({ ...prev, totalStarsSpent: prev.totalStarsSpent + cost }))
      return true
    },
    [stats, setStats],
  )

  return {
    statsFor,
    toggleTaskCompletion,
    spendStars,
    available: availableStars(stats.totalStarsEarned, stats.totalStarsSpent),
    totalStarsEarned: stats.totalStarsEarned,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
  }
}
