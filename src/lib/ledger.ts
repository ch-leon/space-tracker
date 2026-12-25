import type { Pledge, SpendKind, StarSpend } from '../types'

/** `refId` marking the one-time reconciliation row written by the migration. */
export const LEGACY_REF_ID = 'legacy'

/** The pre-ledger purchase row shape, read once during migration. */
export interface LegacyPurchase {
  id: string
  rewardId: string
  cost: number
  date: string
}

/**
 * Total stars spent. The whole point of one spend list: this is a single sum, so adding a
 * new spend kind cannot leave a term out of it.
 */
export function sumSpends(spends: StarSpend[]): number {
  return spends.reduce((total, s) => total + s.cost, 0)
}

/**
 * Stars debited from one child's wallet. Rows with no `childId` stay unattributed
 * and are ignored here — this function does not rewrite them.
 */
export function starsSpentBy(spends: readonly StarSpend[], childId: string): number {
  if (!childId) return 0
  return spends.reduce((total, spend) => total + (spend.childId === childId ? spend.cost : 0), 0)
}

/**
 * Whether a hero owns a one-time unlock. Unlocks are personal, but a purchase from before
 * spends were attributed has no owner, so it counts for the whole crew.
 */
export function ownsUnlock(purchases: readonly StarSpend[], rewardId: string, childId: string): boolean {
  return purchases.some((p) => p.refId === rewardId && (!p.childId || p.childId === childId))
}

/** All spends of one kind, order preserved. */
export function spendsOfKind(spends: StarSpend[], kind: SpendKind): StarSpend[] {
  return spends.filter((s) => s.kind === kind)
}

/**
 * PLEDGE spends, narrowed so consumers get a guaranteed `childId`. A PLEDGE row without
 * one is malformed (only reachable via hand-edited storage) and is dropped rather than
 * handed to `contributionsByChild` as an `undefined` key.
 */
export function pledgesOf(spends: StarSpend[]): Pledge[] {
  return spends.filter((s): s is Pledge => s.kind === 'PLEDGE' && typeof s.childId === 'string')
}

/**
 * Converts pre-ledger state into the StarSpend list.
 *
 * `legacyTotalSpent` is the old `st_star_stats.totalStarsSpent` counter. Any excess over
 * the converted purchase rows is spend with no row behind it — historical creature care,
 * which never got its own record — and is preserved as a single reconciliation row so the
 * bank total cannot change across the upgrade.
 *
 * `makeId` is injected to keep this pure and its output assertable.
 */
export function migrateLegacySpends(
  purchases: LegacyPurchase[],
  legacyTotalSpent: number,
  today: string,
  makeId: () => string,
): StarSpend[] {
  const converted: StarSpend[] = purchases.map((p) => ({
    id: p.id,
    kind: 'PURCHASE',
    refId: p.rewardId,
    cost: p.cost,
    date: p.date,
  }))
  const excess = legacyTotalSpent - sumSpends(converted)
  if (excess <= 0) return converted
  return [...converted, { id: makeId(), kind: 'PURCHASE', refId: LEGACY_REF_ID, cost: excess, date: today }]
}
