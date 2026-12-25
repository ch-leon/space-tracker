import { useEffect, useState } from 'react'
import { MC, CBCrewDot } from '../../design-system'
import { clampPledge, pledgeOptions } from '../../lib/goals'
import type { Child } from '../../types'

/** How long a picked hero waits for an amount before the control resets itself. */
const PICK_TIMEOUT_MS = 6000

export interface PledgeControlProps {
  /** One hero's live spendable stars. Re-read at commit time, not just at render. */
  walletOf: (childId: string) => number
  /** What this goal still needs. */
  remaining: number
  crew: Child[]
  onPledge: (childId: string, stars: number) => void
}

/**
 * Two-step pledge: tap a hero, then tap an amount that hero can afford. The hero comes first
 * because each one pays from their own stars, so the amounts depend on who is giving.
 *
 * The amount is re-clamped at COMMIT time. Every goal panel owns its own picked hero, so the
 * same hero can be picked on two goals at once and spend on the first before the second.
 */
export function PledgeControl({ walletOf, remaining, crew, onPledge }: PledgeControlProps) {
  const [heroId, setHeroId] = useState<string | null>(null)
  const hero = crew.find((c) => c.id === heroId)
  const options = hero ? pledgeOptions(walletOf(hero.id), remaining) : []

  useEffect(() => {
    if (heroId == null) return
    const timer = setTimeout(() => setHeroId(null), PICK_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [heroId])

  if (!crew.some((c) => walletOf(c.id) > 0)) {
    return <div className="font-display text-lg tracking-wide text-mc-mute">NO STARS YET</div>
  }

  if (hero && options.length > 0) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label={`Not ${hero.name}, go back`} onClick={() => setHeroId(null)} className="cb-bump">
          <CBCrewDot child={hero} size={48} ring={MC.gold} />
        </button>
        {options.map((amount) => (
          <button
            key={amount}
            type="button"
            aria-label={`Pledge ${amount} stars as ${hero.name}`}
            onClick={() => {
              const committed = clampPledge(amount, walletOf(hero.id), remaining)
              if (committed > 0) onPledge(hero.id, committed)
              setHeroId(null)
            }}
            className="cb-raise min-h-12 rounded-xl border-2 border-mc-ink px-3 py-2 font-display text-lg tracking-wide"
            style={{ background: MC.gold, color: MC.ink, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
          >
            +★{amount}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div>
      <div className="font-display text-sm tracking-wide text-mc-ink">WHO&apos;S PLEDGING?</div>
      <div className="mt-2 flex flex-wrap gap-3">
        {crew.map((child) => {
          const broke = walletOf(child.id) <= 0
          return (
            <button
              key={child.id}
              type="button"
              disabled={broke}
              aria-label={broke ? `${child.name} has no stars to pledge` : `Pledge as ${child.name}`}
              onClick={() => setHeroId(child.id)}
              className="cb-bump disabled:opacity-40"
            >
              <CBCrewDot child={child} size={48} ring={child.color} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
