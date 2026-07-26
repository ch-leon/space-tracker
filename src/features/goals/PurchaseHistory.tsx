import { CB, CBCaption, cbPanel } from '../../design-system'
import { CB_REWARDS } from '../shop/rewards'
import { sumSpends } from '../../lib/ledger'
import type { StarSpend } from '../../types'

/**
 * A spend's display identity. Unknown ids (the migration's `legacy` reconciliation row, or
 * a reward retired from the catalog) degrade to a neutral label rather than blanking out.
 */
function labelFor(refId: string): { icon: string; title: string } {
  const reward = CB_REWARDS.find((r) => r.id === refId)
  return reward ? { icon: reward.icon, title: reward.title } : { icon: '📜', title: 'Earlier spending' }
}

export interface PurchaseHistoryProps {
  /** PURCHASE-kind spends, oldest first (the ledger's natural order). */
  purchases: StarSpend[]
}

export function PurchaseHistory({ purchases }: PurchaseHistoryProps) {
  // Copy before reversing — `reverse` is in-place and this is the ledger's own array.
  const newestFirst = [...purchases].reverse()

  return (
    <section className="mt-9">
      <div className="mb-4 flex items-center gap-4">
        <CBCaption color={CB.blue} rot={-2}>
          REDEEMED SO FAR
        </CBCaption>
        <div className="h-1 flex-1 bg-cb-ink" />
      </div>

      {newestFirst.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-4" style={cbPanel({ background: CB.paperHi })}>
          <span className="text-2xl">🛒</span>
          <span className="font-body text-sm font-bold text-cb-mute">
            Nothing redeemed yet — spend some stars in the Star Shop!
          </span>
        </div>
      ) : (
        <div style={cbPanel({ background: CB.paperHi })}>
          <ul>
            {newestFirst.map((spend) => {
              const { icon, title } = labelFor(spend.refId)
              return (
                <li
                  key={spend.id}
                  className="flex items-center gap-3 border-b-[3px] border-cb-ink px-4 py-3 last:border-b-0"
                >
                  <span className="text-2xl">{icon}</span>
                  <span className="flex-1 font-display text-lg uppercase leading-none text-cb-ink">{title}</span>
                  <span className="font-body text-xs font-bold text-cb-mute">{spend.date}</span>
                  <span className="font-display text-lg text-cb-red">★{spend.cost}</span>
                </li>
              )
            })}
          </ul>
          <div className="border-t-[3.5px] border-cb-ink px-4 py-3 text-right font-display text-lg tracking-wide text-cb-ink">
            ★{sumSpends(purchases)} SPENT ON REWARDS
          </div>
        </div>
      )}
    </section>
  )
}
