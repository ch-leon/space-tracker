import { useEffect, useState } from 'react'
import { MC, CBCrewDot } from '../../design-system'
import { clampPledge, pledgeOptions } from '../../lib/goals'
import type { Child } from '../../types'

/** How long an armed amount waits for a hero before cancelling itself. */
const ARM_TIMEOUT_MS = 3000

export interface PledgeControlProps {
  /** Live spendable balance. Re-read at commit time, not just at render — see below. */
  available: number
  /** What this goal still needs. */
  remaining: number
  crew: Child[]
  onPledge: (childId: string, stars: number) => void
}

/**
 * Two-step pledge, mirroring the shop's two-tap confirm: tapping an amount arms it, then
 * tapping a hero face both confirms the spend and records who contributed. Two taps total —
 * the attribution is free, not extra friction.
 *
 * The armed amount is re-clamped against `available` at COMMIT time, not just when the
 * buttons rendered. Goals share one bank and each panel owns its own armed state, so arming
 * +★25 on two goals with only ★30 in the bank and then committing both would otherwise
 * pledge ★50 — `availableStars` floors at 0, so the overdraft would be silently absorbed
 * and the missing stars conjured into goal progress.
 */
export function PledgeControl({ available, remaining, crew, onPledge }: PledgeControlProps) {
  const [armed, setArmed] = useState<number | null>(null)
  const options = pledgeOptions(available, remaining)

  useEffect(() => {
    if (armed == null) return
    const timer = setTimeout(() => setArmed(null), ARM_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [armed])

  if (options.length === 0) {
    return <div className="font-display text-lg tracking-wide text-mc-mute">NO STARS YET</div>
  }

  if (armed != null) {
    // What this tap would actually commit right now, given the current bank.
    const committable = clampPledge(armed, available, remaining)
    return (
      <div>
        <div className="font-display text-sm tracking-wide text-mc-ink">WHO&apos;S PLEDGING ★{committable}?</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {crew.map((child) => (
            <button
              key={child.id}
              type="button"
              aria-label={`Pledge ${committable} stars as ${child.name}`}
              onClick={() => {
                // Recompute rather than trusting `committable` from the last render — a
                // sibling panel may have drained the bank since this one was armed.
                const amount = clampPledge(armed, available, remaining)
                if (amount > 0) onPledge(child.id, amount)
                setArmed(null)
              }}
              className="cb-bump"
            >
              <CBCrewDot child={child} size={44} ring={child.color} />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((amount) => (
        <button
          key={amount}
          type="button"
          aria-label={`Pledge ${amount} stars`}
          onClick={() => setArmed(amount)}
          className="cb-raise rounded-xl border-2 border-mc-ink px-3 py-2 font-display text-lg tracking-wide"
          style={{ background: MC.gold, color: MC.ink, boxShadow: `0 4px 12px rgba(26, 35, 50, 0.12)` }}
        >
          +★{amount}
        </button>
      ))}
    </div>
  )
}
