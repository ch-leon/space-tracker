import { useCallback, useEffect, useRef } from 'react'
import { useFamily } from '../contexts/FamilyContext'
import { usePersistentState } from '../lib/storage'
import { toggleCompletionIn } from '../lib/completions'
import { todayIso } from '../lib/date'
import { availableStars, earnedForDay, isLuckyDay, possibleForDay, progressPercent, starGoalForDay, streakBonus } from '../lib/stars'
import type { Completion, DayOfWeek } from '../types'

interface StarStats {
  // Interim local ledger — incrementally updated counters, not a SQL view. Superseded
  // by a derived Supabase view in BAK-141 (see foundation spec's "derived, never
  // stored" rule); `available` below is already computed correctly today.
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
  const { activities, completions, toggleCompletion: familyToggle } = useFamily()
  const [stats, setStats] = usePersistentState<StarStats>('st_star_stats', INITIAL_STATS)

  // Mirrors FamilyContext's completions, but advanced SYNCHRONOUSLY inside
  // toggleTaskCompletion (not just on re-render) — so two taps in the same tick, before
  // React has re-rendered, still simulate from the correct "current" state instead of
  // both reading the same stale snapshot.
  const completionsRef = useRef<Completion[]>(completions)
  useEffect(() => {
    completionsRef.current = completions
  }, [completions])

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

      const before = completionsRef.current
      const earnedBefore = earnedForDay(activities, before, date, dayOfWeek)

      familyToggle(activityId, childId, date)

      // Simulate the post-toggle state ourselves — familyToggle's state update is
      // async, so `completions` from context is still pre-toggle in this closure.
      const nextCompletions = toggleCompletionIn(before, activityId, childId, date)
      completionsRef.current = nextCompletions // advance the ref immediately, not on next render

      const possible = possibleForDay(activities, dayOfWeek)
      const earnedAfter = earnedForDay(activities, nextCompletions, date, dayOfWeek)
      const pct = progressPercent(earnedAfter, starGoalForDay(possible, date))
      // Ledger delta = the day-level earned totals' own difference, not an independently
      // rounded per-task amount — guarantees the lifetime ledger can never drift from
      // what earnedForDay reports for any given day, even with multiple lucky-day
      // completions whose individual roundings wouldn't sum to the day's rounded total.
      const delta = earnedAfter - earnedBefore

      setStats((prev) => {
        const totalStarsEarned = Math.max(0, prev.totalStarsEarned + delta)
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
    [activities, familyToggle, setStats],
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
