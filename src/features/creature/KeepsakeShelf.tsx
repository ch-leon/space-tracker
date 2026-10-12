import { MC, CBCaption, mcPanel } from '../../design-system'
import { returnAtIso, souvenirFor } from '../../lib/adventure'
import { destinationFor } from './destinations'
import type { CreatureAdventure, Souvenir } from '../../types'

interface KeepsakeShelfProps {
  adventures: CreatureAdventure[]
  creatureId: string
  nowIso: string
}

/** Souvenirs from completed trips, grouped with ×N counts. Derived from the log. */
export function KeepsakeShelf({ adventures, creatureId, nowIso }: KeepsakeShelfProps) {
  const now = Date.parse(nowIso)
  const collected = new Map<string, { souvenir: Souvenir; count: number }>()
  for (const trip of adventures) {
    if (trip.creatureId !== creatureId || Date.parse(returnAtIso(trip)) > now) continue
    const souvenir = souvenirFor(destinationFor(trip.destinationKey), trip.seed)
    const entry = collected.get(souvenir.key)
    collected.set(souvenir.key, { souvenir, count: (entry?.count ?? 0) + 1 })
  }
  if (collected.size === 0) return null

  return (
    <div className="relative p-5" style={mcPanel()}>
      <CBCaption color={MC.warm} rot={-2}>
        ★ KEEPSAKE SHELF
      </CBCaption>
      <ul className="mt-3 flex flex-wrap gap-3">
        {[...collected.values()].map(({ souvenir, count }) => (
          <li
            key={souvenir.key}
            title={`${souvenir.name} — ${souvenir.flavor}`}
            className="flex w-24 flex-col items-center gap-0.5 rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-3 py-2 text-center"
            style={souvenir.rarity === 'rare' ? { boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)`, background: MC.gold } : undefined}
          >
            <span className="text-3xl">{souvenir.emoji}</span>
            <span className="font-body text-xs font-bold text-mc-ink">
              {souvenir.name}
              {count > 1 && <span className="text-mc-mute"> ×{count}</span>}
            </span>
            <span className="font-body text-xs text-mc-mute">{souvenir.flavor}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
