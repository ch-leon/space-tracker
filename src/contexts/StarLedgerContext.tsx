/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { CareAction, FamilyGoal, Pledge, StarSpend } from '../types'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { todayIso } from '../lib/date'
import { migrateLegacySpends, pledgesOf, spendsOfKind, sumSpends, type LegacyPurchase } from '../lib/ledger'
import { partitionGoals } from '../lib/goals'
import { AuthContext } from './AuthContext'
import { requireSupabase } from '../lib/supabase'
import {
  familyGoalToRow,
  mapFamilyGoal,
  mapStarSpend,
  starSpendToRow,
  type FamilyGoalRow,
  type StarSpendRow,
} from '../lib/db/mappers'

export interface StarLedgerValue {
  /** False until the first load finishes, so callers never settle against an empty ledger. */
  ready: boolean
  /** Every spend, oldest first. */
  spends: StarSpend[]
  /** PLEDGE rows, narrowed so `childId` is guaranteed. */
  pledges: Pledge[]
  /** PURCHASE rows. */
  purchases: StarSpend[]
  /** Derived: sum of the one spend list. Never stored. */
  totalSpent: number
  /** All goals, unordered. Prefer `openGoals` / `redeemedGoals` for display. */
  goals: FamilyGoal[]
  /** Goals not yet redeemed, display-ordered: REACHED first, then ACTIVE by createdAt. */
  openGoals: FamilyGoal[]
  /** Redeemed goals, newest first — the trophy shelf. */
  redeemedGoals: FamilyGoal[]
  addPurchase: (rewardId: string, cost: number, childId: string) => void
  addPledge: (goalId: string, childId: string, stars: number) => void
  /** Creature feed/clean/train, paid by the hero who tapped. */
  addCareSpend: (action: CareAction, cost: number, childId: string) => void
  /** Parent-mode refund: removes the pledge, returning its stars to the hero who pledged. */
  removePledge: (id: string) => void
  /** Upsert by id. */
  saveGoal: (goal: FamilyGoal) => void
  /** Drops the goal and refunds its pledges. No-op on a redeemed goal. */
  deleteGoal: (id: string) => void
  /** Stamps `redeemedAt`, archiving the goal to the trophy shelf. */
  redeemGoal: (id: string) => void
}

const SPENDS_KEY = 'st_star_spends'
const GOALS_KEY = 'st_family_goals'

/**
 * Reads pre-ledger state on an install that has no spend list yet.
 *
 * MUST STAY PURE — no writes, no `newId()`. React StrictMode double-invokes `useState`
 * initializers, so a side effect here runs twice and, worse, the second run can observe
 * the first run's own writes. An earlier version set an `st_ledger_migrated` flag from in
 * here; the second invocation then saw that flag and returned `[]`, silently discarding
 * the migration and handing the family back every star they had ever spent.
 *
 * Idempotency needs no flag: `usePersistentState` only calls this when `SPENDS_KEY` is
 * absent, and it persists the result immediately, so a migrated install never re-enters.
 * Being pure also makes double-invocation harmless — both runs produce the same value.
 */
function initialSpends(): StarSpend[] {
  // The two keys are read INDEPENDENTLY. Sharing one try/catch meant an unreadable
  // st_purchases also discarded a perfectly good totalStarsSpent, persisting an empty
  // ledger and silently handing the family back every star they had ever spent — strictly
  // worse than the old behaviour, which would have lost only the itemised history.
  // Losing history is recoverable; inventing currency is not.
  const purchases = readJson<LegacyPurchase[]>('st_purchases', [])
  const legacySpent = readJson<{ totalStarsSpent?: number }>('st_star_stats', {}).totalStarsSpent ?? 0
  // Deterministic id: `newId()` is random, so two StrictMode invocations would disagree.
  return migrateLegacySpends(Array.isArray(purchases) ? purchases : [], legacySpent, todayIso(), () => 'spend_legacy')
}

/** Parse one storage key, falling back on absence, unparseable JSON, or a null payload. */
function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return (JSON.parse(raw) as T | null) ?? fallback
  } catch {
    return fallback
  }
}

function sortSpends(rows: StarSpend[]): StarSpend[] {
  return [...rows].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}

function buildLedgerValue(
  ready: boolean,
  spends: StarSpend[],
  goals: FamilyGoal[],
  handlers: Pick<
    StarLedgerValue,
    | 'addPurchase'
    | 'addPledge'
    | 'addCareSpend'
    | 'removePledge'
    | 'saveGoal'
    | 'deleteGoal'
    | 'redeemGoal'
  >,
): StarLedgerValue {
  const pledges = pledgesOf(spends)
  const { open, redeemed } = partitionGoals(goals, pledges)
  return {
    ready,
    spends,
    pledges,
    purchases: spendsOfKind(spends, 'PURCHASE'),
    totalSpent: sumSpends(spends),
    goals,
    openGoals: open,
    redeemedGoals: redeemed,
    ...handlers,
  }
}

const StarLedgerContext = createContext<StarLedgerValue | null>(null)

function LocalStarLedgerProvider({ children }: { children: ReactNode }) {
  const [spends, setSpends] = usePersistentState<StarSpend[]>(SPENDS_KEY, initialSpends)
  const [goals, setGoals] = usePersistentState<FamilyGoal[]>(GOALS_KEY, [])

  /** Goals whose reward was actually delivered — their pledges are immutable history. */
  const redeemedGoalIds = useMemo(
    () => new Set(goals.filter((g) => g.redeemedAt).map((g) => g.id)),
    [goals],
  )

  const append = useCallback(
    (spend: Omit<StarSpend, 'id' | 'date'>) => {
      setSpends((prev) => [...prev, { ...spend, id: newId('spend'), date: todayIso() }])
    },
    [setSpends],
  )

  const addPurchase = useCallback(
    (rewardId: string, cost: number, childId: string) => {
      if (!childId) return
      append({ kind: 'PURCHASE', refId: rewardId, cost, childId })
    },
    [append],
  )

  const addPledge = useCallback(
    (goalId: string, childId: string, stars: number) =>
      append({ kind: 'PLEDGE', refId: goalId, cost: stars, childId }),
    [append],
  )

  const addCareSpend = useCallback(
    (action: CareAction, cost: number, childId: string) => {
      if (!childId) return
      append({ kind: 'CARE', refId: action, cost, childId })
    },
    [append],
  )

  const removePledge = useCallback(
    (id: string) => {
      setSpends((prev) => {
        const target = prev.find((s) => s.id === id && s.kind === 'PLEDGE')
        // Same rule as deleteGoal: a delivered reward's stars are history and must never be
        // refunded. Guarded here too so a future caller can't reach around deleteGoal.
        if (!target || redeemedGoalIds.has(target.refId)) return prev
        return prev.filter((s) => s.id !== id)
      })
    },
    [setSpends, redeemedGoalIds],
  )

  const saveGoal = useCallback(
    (goal: FamilyGoal) => {
      setGoals((prev) =>
        prev.some((g) => g.id === goal.id) ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal],
      )
    },
    [setGoals],
  )

  const deleteGoal = useCallback(
    (id: string) => {
      // Redeemed goals are history: refunding a delivered reward would corrupt the bank.
      if (goals.find((g) => g.id === id)?.redeemedAt) return
      setGoals((prev) => prev.filter((g) => g.id !== id))
      setSpends((prev) => prev.filter((s) => !(s.kind === 'PLEDGE' && s.refId === id)))
    },
    [goals, setGoals, setSpends],
  )

  const redeemGoal = useCallback(
    (id: string) => {
      const at = new Date().toISOString()
      // The `!g.redeemedAt` guard keeps the original stamp — a second tap must not rewrite
      // when the reward was actually delivered.
      setGoals((prev) => prev.map((g) => (g.id === id && !g.redeemedAt ? { ...g, redeemedAt: at } : g)))
    },
    [setGoals],
  )

  const value = useMemo<StarLedgerValue>(
    () =>
      buildLedgerValue(true, spends, goals, {
        addPurchase,
        addPledge,
        addCareSpend,
        removePledge,
        saveGoal,
        deleteGoal,
        redeemGoal,
      }),
    [spends, goals, addPurchase, addPledge, addCareSpend, removePledge, saveGoal, deleteGoal, redeemGoal],
  )

  return <StarLedgerContext.Provider value={value}>{children}</StarLedgerContext.Provider>
}

function SupabaseStarLedgerProvider({ familyId, children }: { familyId: string; children: ReactNode }) {
  const client = requireSupabase()
  const [spends, setSpends] = useState<StarSpend[]>([])
  const [goals, setGoals] = useState<FamilyGoal[]>([])
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const [spendRes, goalRes] = await Promise.all([
      client.from('star_spend').select('*').eq('family_id', familyId),
      client.from('family_goal').select('*').eq('family_id', familyId),
    ])
    if (spendRes.error) throw spendRes.error
    if (goalRes.error) throw goalRes.error
    setSpends(sortSpends(((spendRes.data ?? []) as StarSpendRow[]).map(mapStarSpend)))
    setGoals(((goalRes.data ?? []) as FamilyGoalRow[]).map(mapFamilyGoal))
    setReady(true)
  }, [client, familyId])

  const safeReload = useCallback(() => {
    void reload().catch((err) => console.error('star ledger reload failed', err))
  }, [reload])

  useEffect(() => {
    safeReload()
    const channel = client
      .channel(`star-ledger-${familyId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'star_spend', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'family_goal', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .subscribe()
    return () => {
      void client.removeChannel(channel)
    }
  }, [client, familyId, safeReload])

  const redeemedGoalIds = useMemo(
    () => new Set(goals.filter((g) => g.redeemedAt).map((g) => g.id)),
    [goals],
  )

  const append = useCallback(
    (spend: Omit<StarSpend, 'id' | 'date'>) => {
      const row: StarSpend = { ...spend, id: newId(), date: todayIso() }
      setSpends((prev) => sortSpends([...prev, row]))
      void client
        .from('star_spend')
        .insert(starSpendToRow(familyId, row))
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [client, familyId, safeReload],
  )

  const addPurchase = useCallback(
    (rewardId: string, cost: number, childId: string) => {
      if (!childId) return
      append({ kind: 'PURCHASE', refId: rewardId, cost, childId })
    },
    [append],
  )

  const addPledge = useCallback(
    (goalId: string, childId: string, stars: number) =>
      append({ kind: 'PLEDGE', refId: goalId, cost: stars, childId }),
    [append],
  )

  const addCareSpend = useCallback(
    (action: CareAction, cost: number, childId: string) => {
      if (!childId) return
      append({ kind: 'CARE', refId: action, cost, childId })
    },
    [append],
  )

  const removePledge = useCallback(
    (id: string) => {
      setSpends((prev) => {
        const target = prev.find((s) => s.id === id && s.kind === 'PLEDGE')
        if (!target || redeemedGoalIds.has(target.refId)) return prev
        void client
          .from('star_spend')
          .delete()
          .eq('id', id)
          .eq('family_id', familyId)
          .then(({ error }) => {
            if (error) {
              console.error(error)
              safeReload()
            }
          })
        return prev.filter((s) => s.id !== id)
      })
    },
    [client, familyId, redeemedGoalIds, safeReload],
  )

  const saveGoal = useCallback(
    (goal: FamilyGoal) => {
      setGoals((prev) =>
        prev.some((g) => g.id === goal.id) ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal],
      )
      void client
        .from('family_goal')
        .upsert(familyGoalToRow(familyId, goal))
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [client, familyId, safeReload],
  )

  const deleteGoal = useCallback(
    (id: string) => {
      if (goals.find((g) => g.id === id)?.redeemedAt) return
      setGoals((prev) => prev.filter((g) => g.id !== id))
      setSpends((prev) => prev.filter((s) => !(s.kind === 'PLEDGE' && s.refId === id)))
      void (async () => {
        const { error: goalErr } = await client.from('family_goal').delete().eq('id', id).eq('family_id', familyId)
        if (goalErr) {
          console.error(goalErr)
          safeReload()
          return
        }
        const { error: spendErr } = await client
          .from('star_spend')
          .delete()
          .eq('family_id', familyId)
          .eq('kind', 'PLEDGE')
          .eq('ref_id', id)
        if (spendErr) {
          console.error(spendErr)
          safeReload()
        }
      })()
    },
    [client, familyId, goals, safeReload],
  )

  const redeemGoal = useCallback(
    (id: string) => {
      const at = new Date().toISOString()
      setGoals((prev) => prev.map((g) => (g.id === id && !g.redeemedAt ? { ...g, redeemedAt: at } : g)))
      void client
        .from('family_goal')
        .update({ redeemed_at: at })
        .eq('id', id)
        .eq('family_id', familyId)
        .then(({ error }) => {
          if (error) {
            console.error(error)
            safeReload()
          }
        })
    },
    [client, familyId, safeReload],
  )

  const value = useMemo<StarLedgerValue>(
    () =>
      buildLedgerValue(ready, spends, goals, {
        addPurchase,
        addPledge,
        addCareSpend,
        removePledge,
        saveGoal,
        deleteGoal,
        redeemGoal,
      }),
    [ready, spends, goals, addPurchase, addPledge, addCareSpend, removePledge, saveGoal, deleteGoal, redeemGoal],
  )

  return <StarLedgerContext.Provider value={value}>{children}</StarLedgerContext.Provider>
}

/**
 * BAK-341: Supabase-backed ledger when signed in; localStorage (+ legacy migration) otherwise.
 */
export function StarLedgerProvider({ children }: { children: ReactNode }) {
  const auth = useContext(AuthContext)
  if (auth?.mode === 'supabase' && auth.family) {
    return <SupabaseStarLedgerProvider familyId={auth.family.id}>{children}</SupabaseStarLedgerProvider>
  }
  return <LocalStarLedgerProvider>{children}</LocalStarLedgerProvider>
}

export function useStarLedger(): StarLedgerValue {
  const value = useContext(StarLedgerContext)
  if (!value) throw new Error('useStarLedger must be used inside a StarLedgerProvider')
  return value
}
