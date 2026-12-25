import { useCallback, useContext, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { useFamily } from '../contexts/FamilyContext'
import { useStarLedger } from '../contexts/StarLedgerContext'
import { AuthContext } from '../contexts/AuthContext'
import { usePersistentState } from '../lib/storage'
import { toggleCompletionIn } from '../lib/completions'
import { todayIso } from '../lib/date'
import { starsSpentBy } from '../lib/ledger'
import { requireSupabase } from '../lib/supabase'
import { mapStarStats, starStatsToRow, type StarStatsRow } from '../lib/db/mappers'
import {
  WALLETS_SETTLED,
  addWalletCredits,
  earnedForChildOnDay,
  earnedForDay,
  isLuckyDay,
  keepEarningsCredits,
  possibleForChildOnDay,
  possibleForDay,
  progressPercent,
  settlementCredits,
  shareEqually,
  starGoalForDay,
  streakBonus,
  walletBalance as deriveWalletBalance,
} from '../lib/stars'
import type { Activity, Completion, DayOfWeek } from '../types'

interface StarStats {
  /** Lifetime earned. Spending is deliberately NOT here — it derives from
   * StarLedgerContext's append-only spend list, so earned and spent cannot drift apart. */
  totalStarsEarned: number
  /** date (YYYY-MM-DD) -> that day's most recent progress %, so streaks survive reload. */
  completionHistory: Record<string, number>
  /** Dates that have ever been credited a streak bonus — permanent, so toggling a task
   * off and back on the same day (dipping below 100% and back) can't re-earn it. */
  streakAwardedDates: Record<string, true>
  currentStreak: number
  longestStreak: number
  /** Focus/Days bonus stars, attributed per child so a filtered "<Name>'s jar" view can
   * show that child's own bonus — date -> childId -> stars (plus the reserved wallet keys
   * in lib/stars). Summed for the "everyone"
   * view. This is a deliberate improvement over the original app's demo, which kept
   * bonus stars in one un-attributed counter. */
  bonusByDate: Record<string, Record<string, number>>
}

const INITIAL_STATS: StarStats = {
  totalStarsEarned: 0,
  completionHistory: {},
  streakAwardedDates: {},
  currentStreak: 0,
  longestStreak: 0,
  bonusByDate: {},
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

function bonusForDate(bonusByDate: StarStats['bonusByDate'], date: string, childId?: string): number {
  const byChild = bonusByDate[date] ?? {}
  return childId ? (byChild[childId] ?? 0) : Object.values(byChild).reduce((sum, n) => sum + n, 0)
}

/**
 * Recomputes completionHistory/streak state for a day whose pct just changed (from a
 * task toggle or a bonus-star award) — shared so the two call sites can't disagree on
 * "when does a streak/bonus get credited."
 */
function applyDayOutcome(
  prev: StarStats,
  date: string,
  pct: number,
): Pick<StarStats, 'completionHistory' | 'currentStreak' | 'longestStreak' | 'streakAwardedDates'> & { streakBonusStars: number } {
  const completionHistory = { ...prev.completionHistory, [date]: pct }
  let currentStreak = prev.currentStreak
  let longestStreak = prev.longestStreak
  let streakAwardedDates = prev.streakAwardedDates
  let streakBonusStars = 0
  // Award at most once per date, ever — not once per "crossing" — so toggling a task (or
  // finishing another Focus mission) after already hitting 100% can't re-earn the bonus.
  if (pct >= 100 && !prev.streakAwardedDates[date]) {
    currentStreak = consecutiveStreakEndingAt(completionHistory, date)
    longestStreak = Math.max(longestStreak, currentStreak)
    streakBonusStars = streakBonus(currentStreak)
    streakAwardedDates = { ...prev.streakAwardedDates, [date]: true }
  }
  return { completionHistory, currentStreak, longestStreak, streakAwardedDates, streakBonusStars }
}

function sameStarStats(a: StarStats, b: StarStats): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

function useStarStatsPersistence(
  familyId: string | null,
): [StarStats, Dispatch<SetStateAction<StarStats>>, boolean] {
  const [localStats, setLocalStats] = usePersistentState<StarStats>('st_star_stats', INITIAL_STATS)
  const [remoteStats, setRemoteStats] = useState<StarStats>(INITIAL_STATS)
  const [remoteReady, setRemoteReady] = useState(false)
  const loadedRef = useRef(false)
  const pendingRef = useRef<Array<(prev: StarStats) => StarStats>>([])
  const dirtyRef = useRef(false)
  const localVersionRef = useRef(0)
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const persistQueueRef = useRef<Promise<void>>(Promise.resolve())
  const waitingWritesRef = useRef(0)
  const remoteStatsRef = useRef(remoteStats)
  remoteStatsRef.current = remoteStats

  const client = familyId ? requireSupabase() : null

  const enqueueStarWrite = useCallback(() => {
    if (!familyId || !client) return
    waitingWritesRef.current += 1
    const run = persistQueueRef.current.then(async () => {
      waitingWritesRef.current -= 1
      if (!loadedRef.current) return
      const writtenVersion = localVersionRef.current
      const payload = remoteStatsRef.current
      const { error } = await client.from('star_stats').upsert(starStatsToRow(familyId, payload))
      if (error) {
        console.error(error)
        return
      }
      if (localVersionRef.current === writtenVersion && waitingWritesRef.current === 0 && !persistTimerRef.current) {
        dirtyRef.current = false
      }
    })
    persistQueueRef.current = run.then(
      () => undefined,
      () => undefined,
    )
  }, [client, familyId])

  const persistRemote = useCallback(
    (stats: StarStats) => {
      void stats
      if (!familyId || !client || !loadedRef.current || !dirtyRef.current) return
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null
        enqueueStarWrite()
      }, 300)
    },
    [client, enqueueStarWrite, familyId],
  )

  const loadRemote = useCallback(async () => {
    if (!familyId || !client) return
    const versionAtStart = localVersionRef.current
    const { data, error } = await client.from('star_stats').select('*').eq('family_id', familyId).maybeSingle()
    if (error) throw error
    if (loadedRef.current && (dirtyRef.current || localVersionRef.current !== versionAtStart)) return
    const base = data ? mapStarStats(data as StarStatsRow) : INITIAL_STATS
    const pending = pendingRef.current
    pendingRef.current = []
    const merged = pending.reduce((stats, apply) => apply(stats), base)
    loadedRef.current = true
    setRemoteReady(true)
    setRemoteStats((prev) => (sameStarStats(prev, merged) ? prev : merged))
    if (pending.length > 0) {
      dirtyRef.current = true
      persistRemote(merged)
    }
  }, [client, familyId, persistRemote])

  useEffect(() => {
    if (!familyId || !client) {
      loadedRef.current = false
      pendingRef.current = []
      return
    }
    loadedRef.current = false
    setRemoteReady(false)
    const safeLoad = () => {
      void loadRemote().catch((err) => console.error('star_stats reload failed', err))
    }
    safeLoad()
    const channel = client
      .channel(`star-stats-${familyId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'star_stats', filter: `family_id=eq.${familyId}` },
        () => {
          if (dirtyRef.current || pendingRef.current.length > 0) return
          safeLoad()
        },
      )
      .subscribe()
    return () => {
      void client.removeChannel(channel)
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
    }
  }, [client, familyId, loadRemote])

  useEffect(() => {
    if (!familyId || !client || !loadedRef.current || !dirtyRef.current) return
    persistRemote(remoteStats)
  }, [client, familyId, persistRemote, remoteStats])

  const setRemoteStatsQueued = useCallback<Dispatch<SetStateAction<StarStats>>>((action) => {
    const apply = typeof action === 'function' ? action : () => action
    localVersionRef.current += 1
    if (!loadedRef.current) {
      pendingRef.current.push(apply)
      setRemoteStats((prev) => apply(prev))
      return
    }
    dirtyRef.current = true
    setRemoteStats(apply)
  }, [])

  if (familyId) {
    return [remoteStats, setRemoteStatsQueued, remoteReady]
  }
  return [localStats, setLocalStats, true]
}

/**
 * The star economy, layered over `FamilyContext`. Star balances are always derived —
 * `completionHistory`/streak counters are the only thing persisted here; earned/spent
 * are a running ledger, not a cache of a recomputable value.
 */
export function useStars() {
  const auth = useContext(AuthContext)
  const familyId = auth?.mode === 'supabase' && auth.family ? auth.family.id : null
  const {
    ready: familyReady,
    children: crew,
    activities,
    completions,
    toggleCompletion: familyToggle,
    saveActivity: familySave,
    deleteActivity: familyDelete,
  } = useFamily()
  const { ready: ledgerReady, spends } = useStarLedger()
  const [stats, setStats, statsReady] = useStarStatsPersistence(familyId)

  // Mirrors FamilyContext's completions, but advanced SYNCHRONOUSLY inside
  // toggleTaskCompletion (not just on re-render) — so two taps in the same tick, before
  // React has re-rendered, still simulate from the correct "current" state instead of
  // both reading the same stale snapshot.
  const completionsRef = useRef<Completion[]>(completions)
  useEffect(() => {
    completionsRef.current = completions
  }, [completions])

  // Once per family: share the old communal balance out into personal wallets. Waits for all
  // three sources, because settling against a half-loaded ledger would invent stars.
  const canSettle = familyReady && ledgerReady && statsReady && crew.length > 0 && !stats.bonusByDate[WALLETS_SETTLED]
  useEffect(() => {
    if (!canSettle) return
    setStats((prev) => {
      if (prev.bonusByDate[WALLETS_SETTLED]) return prev
      const credits = settlementCredits({
        childIds: crew.map((c) => c.id),
        activities,
        completions,
        bonusByDate: prev.bonusByDate,
        spends,
        totalStarsEarned: prev.totalStarsEarned,
      })
      return { ...prev, bonusByDate: { ...addWalletCredits(prev.bonusByDate, credits), [WALLETS_SETTLED]: {} } }
    })
  }, [canSettle, crew, activities, completions, spends, setStats])

  /** A streak is the whole crew's doing, so its bonus is shared rather than given to the last tapper. */
  const creditStreak = useCallback(
    (bonusByDate: StarStats['bonusByDate'], streakBonusStars: number) =>
      streakBonusStars > 0
        ? addWalletCredits(bonusByDate, shareEqually(streakBonusStars, crew.map((c) => c.id)))
        : bonusByDate,
    [crew],
  )

  const keepEarnings = useCallback(
    (activityId: string, next: Activity | null) => {
      const credits = keepEarningsCredits(activities, completionsRef.current, activityId, next, todayIso())
      if (Object.keys(credits).length === 0) return
      setStats((prev) => ({ ...prev, bonusByDate: addWalletCredits(prev.bonusByDate, credits) }))
    },
    [activities, setStats],
  )

  /** Save a quest without changing what heroes already earned from it. */
  const saveActivity = useCallback(
    (activity: Activity) => {
      keepEarnings(activity.id, activity)
      familySave(activity)
    },
    [familySave, keepEarnings],
  )

  /** Delete a quest without taking back what heroes already earned from it. */
  const deleteActivity = useCallback(
    (id: string) => {
      keepEarnings(id, null)
      familyDelete(id)
    },
    [familyDelete, keepEarnings],
  )

  const statsFor = useCallback(
    (dayOfWeek: DayOfWeek, date: string, childId?: string) => {
      // Scoped to one child's own tasks when childId is given — matches the "<Name>'s
      // jar" view, which must not be inflated by siblings' possible/earned stars.
      const possible = childId ? possibleForChildOnDay(activities, childId, dayOfWeek) : possibleForDay(activities, dayOfWeek)
      const taskEarned = childId
        ? earnedForChildOnDay(activities, completions, childId, date, dayOfWeek)
        : earnedForDay(activities, completions, date, dayOfWeek)
      const earned = taskEarned + bonusForDate(stats.bonusByDate, date, childId)
      const goal = starGoalForDay(possible, date)
      return { possible, earned, goal, pct: progressPercent(earned, goal), lucky: isLuckyDay(date) }
    },
    [activities, completions, stats.bonusByDate],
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
      const taskEarnedAfter = earnedForDay(activities, nextCompletions, date, dayOfWeek)
      // Ledger delta = the day-level earned totals' own difference, not an independently
      // rounded per-task amount — guarantees the lifetime ledger can never drift from
      // what earnedForDay reports for any given day, even with multiple lucky-day
      // completions whose individual roundings wouldn't sum to the day's rounded total.
      const delta = taskEarnedAfter - earnedBefore

      setStats((prev) => {
        const totalStarsEarned = Math.max(0, prev.totalStarsEarned + delta)
        const pct = progressPercent(taskEarnedAfter + bonusForDate(prev.bonusByDate, date), starGoalForDay(possible, date))
        // Destructure streakBonusStars out — it's an intermediate value for the ledger
        // total, not a field of the persisted StarStats shape (spreading applyDayOutcome's
        // full return would silently leak it into localStorage).
        const { streakBonusStars, ...dayOutcome } = applyDayOutcome(prev, date, pct)
        return {
          ...prev,
          totalStarsEarned: totalStarsEarned + streakBonusStars,
          bonusByDate: creditStreak(prev.bonusByDate, streakBonusStars),
          ...dayOutcome,
        }
      })
    },
    [activities, creditStreak, familyToggle, setStats],
  )

  /**
   * Focus/Days award — a fixed number of stars for `childId`, independent of task
   * completion. Feeds the same daily jar (can push the day to 100% and trigger a streak,
   * same as finishing the last task would) and the lifetime bank. Each call is its own
   * event — idempotency (e.g. "Days" allowing only one win per day) is the caller's
   * responsibility, since it differs by source (spec: Focus is one row per mission,
   * Days is unique per child per day).
   */
  const addBonusStars = useCallback(
    (childId: string, stars: number, dayOfWeek: DayOfWeek, date: string) => {
      const possible = possibleForDay(activities, dayOfWeek)
      const taskEarned = earnedForDay(activities, completionsRef.current, date, dayOfWeek)

      setStats((prev) => {
        const bonusByDate = {
          ...prev.bonusByDate,
          [date]: { ...(prev.bonusByDate[date] ?? {}), [childId]: (prev.bonusByDate[date]?.[childId] ?? 0) + stars },
        }
        const pct = progressPercent(taskEarned + bonusForDate(bonusByDate, date), starGoalForDay(possible, date))
        const { streakBonusStars, ...dayOutcome } = applyDayOutcome(prev, date, pct)
        return {
          ...prev,
          totalStarsEarned: prev.totalStarsEarned + stars + streakBonusStars,
          bonusByDate: creditStreak(bonusByDate, streakBonusStars),
          ...dayOutcome,
        }
      })
    },
    [activities, creditStreak, setStats],
  )

  /**
   * What one hero can spend right now. Every spend checks this first, then writes its row
   * through StarLedgerContext (`addPurchase` / `addPledge` / `addCareSpend`).
   */
  const walletBalance = useCallback(
    (childId: string) => deriveWalletBalance(childId, activities, completions, stats.bonusByDate, spends),
    [activities, completions, spends, stats.bonusByDate],
  )

  const spentBy = useCallback((childId: string) => starsSpentBy(spends, childId), [spends])

  return {
    statsFor,
    toggleTaskCompletion,
    addBonusStars,
    saveActivity,
    deleteActivity,
    walletBalance,
    spentBy,
    totalStarsEarned: stats.totalStarsEarned,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
  }
}
