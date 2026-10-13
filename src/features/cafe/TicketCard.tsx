import type { GameMode, IngredientId, Ticket } from '../../lib/cafe/types'
import { getIngredient } from '../../lib/cafe/ingredients'
import { nextStepIndex, remainingCount } from '../../lib/cafe/rules'
import { formatMoney } from '../../lib/cafe/checkout'
import { MC, mcPanel } from '../../design-system'

interface Props {
  mode: GameMode
  ticket: Ticket
  plate: readonly IngredientId[]
  customerNumber: number
  customerTotal: number
  happy: boolean
}

function groupItems(items: readonly IngredientId[]): { id: IngredientId; total: number }[] {
  const order: IngredientId[] = []
  const totals = new Map<IngredientId, number>()
  for (const id of items) {
    if (!totals.has(id)) order.push(id)
    totals.set(id, (totals.get(id) ?? 0) + 1)
  }
  return order.map((id) => ({ id, total: totals.get(id) ?? 0 }))
}

/** The big readable order. Pictures first; names are for a grown-up reading along. */
export function TicketCard({ mode, ticket, plate, customerNumber, customerTotal, happy }: Props) {
  const stepIndex = nextStepIndex(ticket, plate)
  return (
    <section aria-label={`Order for ${ticket.customer}`} className="flex items-start gap-3">
      <div
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-mc-ink text-3xl ${happy ? 'scale-105' : ''}`}
        style={{ background: MC.gold }}
        aria-hidden="true"
      >
        {ticket.face}
      </div>
      <div className="font-body text-sm font-bold" style={mcPanel({ flex: 1, background: MC.paperHi, padding: '8px 12px' })}>
        <div className="flex items-center justify-between gap-2">
          <span>
            <b>{ticket.customer}</b> would like…
          </span>
          <span className="text-xs text-mc-mute">
            Customer {customerNumber} of {customerTotal}
          </span>
        </div>

        {mode === 'recipe' ? (
          <ol className="mt-2 flex flex-wrap gap-2">
            {ticket.items.map((id, i) => {
              const ing = getIngredient(id)
              const done = i < stepIndex
              const current = i === stepIndex
              return (
                <li
                  key={`${id}-${i}`}
                  className={`flex items-center gap-1 rounded-xl border-2 border-mc-ink px-2 py-1 ${done ? 'opacity-50' : ''}`}
                  style={{ background: current ? MC.gold : MC.paperHi }}
                  aria-current={current ? 'step' : undefined}
                >
                  <span className="font-display">{i + 1}</span>
                  <span aria-hidden="true">{ing.emoji}</span>
                  {ing.station && <span aria-hidden="true">🔥</span>}
                  <span className="text-xs">{ing.name}</span>
                  {done && <span aria-hidden="true">✓</span>}
                  {done && <span className="sr-only">, done</span>}
                </li>
              )
            })}
          </ol>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {groupItems(ticket.items).map(({ id, total }) => {
              const ing = getIngredient(id)
              const left = remainingCount(ticket, plate, id)
              return (
                <li
                  key={id}
                  aria-label={`${total} ${ing.name}${left === 0 ? ', done' : `, ${left} to go`}`}
                  className={`relative flex h-12 w-12 items-center justify-center rounded-xl border-2 border-mc-ink text-2xl ${left === 0 ? 'opacity-50' : ''}`}
                  style={{ background: MC.paperHi }}
                >
                  <span aria-hidden="true">{ing.emoji}</span>
                  {total > 1 && (
                    <span aria-hidden="true" className="absolute -right-2 -top-2 rounded-xl border-2 border-mc-ink px-1 font-display text-xs" style={{ background: MC.gold }}>
                      ×{total}
                    </span>
                  )}
                  {left === 0 && (
                    <span aria-hidden="true" className="absolute -bottom-2 -right-2 font-display" style={{ color: MC.gold }}>
                      ✓
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <p className="mt-2 text-xs text-mc-mute">
          {mode === 'recipe' ? 'Add them in order, 1 first! 🔢' : mode === 'checkout' ? 'Build it first — then count out the money!' : 'Any order you like!'}
        </p>
      </div>
      {mode === 'checkout' && (
        <div
          role="img"
          aria-label={`Costs ${ticket.price} ${ticket.price === 1 ? 'dollar' : 'dollars'}`}
          className="flex h-16 min-w-16 items-center justify-center rounded-xl border-2 border-mc-ink px-2 font-display text-sm"
          style={{ background: MC.gold, color: MC.ink }}
        >
          {formatMoney(ticket.price)}
        </div>
      )}
    </section>
  )
}
