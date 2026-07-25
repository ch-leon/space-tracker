/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import type { CareAction, Pledge, StarSpend } from '../types'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { todayIso } from '../lib/date'
import { migrateLegacySpends, pledgesOf, spendsOfKind, sumSpends, type LegacyPurchase } from '../lib/ledger'

export interface StarLedgerValue {
  /** Every spend, oldest first. */
  spends: StarSpend[]
  /** PLEDGE rows, narrowed so `childId` is guaranteed. */
  pledges: Pledge[]
  /** PURCHASE rows. */
  purchases: StarSpend[]
  /** Derived: sum of the one spend list. Never stored. */
  totalSpent: number
  addPurchase: (rewardId: string, cost: number) => void
  addPledge: (goalId: string, childId: string, stars: number) => void
  /** Creature feed/clean/train — keeps care inside the one ledger. */
  addCareSpend: (action: CareAction, cost: number) => void
  /** Parent-mode refund: removes the pledge, returning its stars to the bank. */
  removePledge: (id: string) => void
}

const SPENDS_KEY = 'st_star_spends'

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
  try {
    const rawPurchases = localStorage.getItem('st_purchases')
    const rawStats = localStorage.getItem('st_star_stats')
    const purchases: LegacyPurchase[] = rawPurchases ? JSON.parse(rawPurchases) : []
    const legacySpent: number = rawStats ? (JSON.parse(rawStats).totalStarsSpent ?? 0) : 0
    // Deterministic id: `newId()` is random, so two StrictMode invocations would disagree.
    return migrateLegacySpends(purchases, legacySpent, todayIso(), () => 'spend_legacy')
  } catch {
    // Corrupt legacy state — start clean rather than blocking the app from loading.
    return []
  }
}

const StarLedgerContext = createContext<StarLedgerValue | null>(null)

export function StarLedgerProvider({ children }: { children: ReactNode }) {
  const [spends, setSpends] = usePersistentState<StarSpend[]>(SPENDS_KEY, initialSpends)

  const append = useCallback(
    (spend: Omit<StarSpend, 'id' | 'date'>) => {
      setSpends((prev) => [...prev, { ...spend, id: newId('spend'), date: todayIso() }])
    },
    [setSpends],
  )

  const addPurchase = useCallback(
    (rewardId: string, cost: number) => append({ kind: 'PURCHASE', refId: rewardId, cost }),
    [append],
  )

  const addPledge = useCallback(
    (goalId: string, childId: string, stars: number) =>
      append({ kind: 'PLEDGE', refId: goalId, cost: stars, childId }),
    [append],
  )

  const addCareSpend = useCallback(
    (action: CareAction, cost: number) => append({ kind: 'CARE', refId: action, cost }),
    [append],
  )

  const removePledge = useCallback(
    (id: string) => setSpends((prev) => prev.filter((s) => !(s.id === id && s.kind === 'PLEDGE'))),
    [setSpends],
  )

  const value = useMemo<StarLedgerValue>(
    () => ({
      spends,
      pledges: pledgesOf(spends),
      purchases: spendsOfKind(spends, 'PURCHASE'),
      totalSpent: sumSpends(spends),
      addPurchase,
      addPledge,
      addCareSpend,
      removePledge,
    }),
    [spends, addPurchase, addPledge, addCareSpend, removePledge],
  )

  return <StarLedgerContext.Provider value={value}>{children}</StarLedgerContext.Provider>
}

export function useStarLedger(): StarLedgerValue {
  const value = useContext(StarLedgerContext)
  if (!value) throw new Error('useStarLedger must be used inside a StarLedgerProvider')
  return value
}
