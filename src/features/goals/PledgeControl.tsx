import { useEffect, useState } from 'react'
import { CB, CBCrewDot } from '../../design-system'
import type { Child } from '../../types'

/** How long an armed amount waits for a hero before cancelling itself. */
const ARM_TIMEOUT_MS = 3000

export interface PledgeControlProps {
  /** Distinct, already-clamped amounts from `pledgeOptions`. */
  options: number[]
  crew: Child[]
  onPledge: (childId: string, stars: number) => void
}

/**
 * Two-step pledge, mirroring the shop's two-tap confirm: tapping an amount arms it, then
 * tapping a hero face both confirms the spend and records who contributed. Two taps total —
 * the attribution is free, not extra friction.
 */
export function PledgeControl({ options, crew, onPledge }: PledgeControlProps) {
  const [armed, setArmed] = useState<number | null>(null)

  useEffect(() => {
    if (armed == null) return
    const timer = setTimeout(() => setArmed(null), ARM_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [armed])

  if (options.length === 0) {
    return <div className="font-display text-lg tracking-wide text-cb-mute">NO STARS YET</div>
  }

  if (armed != null) {
    return (
      <div>
        <div className="font-display text-sm tracking-wide text-cb-ink">WHO&apos;S PLEDGING ★{armed}?</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {crew.map((child) => (
            <button
              key={child.id}
              type="button"
              aria-label={`Pledge ${armed} stars as ${child.name}`}
              onClick={() => {
                onPledge(child.id, armed)
                setArmed(null)
              }}
              className="cb-interactive"
            >
              <CBCrewDot child={{ name: child.name, avatar: child.avatar }} size={44} ring={child.color} />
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
          className="cb-raise border-[3.5px] border-cb-ink px-3 py-2 font-display text-lg tracking-wide"
          style={{ background: CB.yellow, color: CB.ink, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
        >
          +★{amount}
        </button>
      ))}
    </div>
  )
}
