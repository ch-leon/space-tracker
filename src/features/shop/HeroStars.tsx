import { MC, MC_BORDER, MC_SHADOW, CBCrewDot } from '../../design-system'
import type { Child } from '../../types'

export interface HeroStarsProps {
  crew: Child[]
  walletOf: (childId: string) => number
  /** The hero currently spending, if this list is used to pick one. */
  selectedId?: string | null
  /** When set, each hero is a button. Omit for a plain read-out. */
  onSelect?: (childId: string) => void
}

/** Each hero's face beside their own spendable stars. Faces first, so a pre-reader can use it. */
export function HeroStars({ crew, walletOf, selectedId, onSelect }: HeroStarsProps) {
  return (
    <div className="flex flex-wrap gap-3" role="group" aria-label="Hero stars">
      {crew.map((child) => {
        const selected = child.id === selectedId
        const style = {
          background: selected ? MC.gold : MC.paperHi,
          border: MC_BORDER,
          boxShadow: MC_SHADOW,
          color: MC.ink,
        }
        const body = (
          <>
            <CBCrewDot child={child} size={48} ring={child.color} />
            <span className="font-display text-2xl leading-none">
              <span aria-hidden>★</span>
              <span data-testid={`wallet-${child.id}`}>{walletOf(child.id)}</span>
            </span>
          </>
        )
        const className = 'flex items-center gap-3 rounded-xl px-3 py-2'
        return onSelect ? (
          <button
            key={child.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${child.name}, ${walletOf(child.id)} stars`}
            onClick={() => onSelect(child.id)}
            className={`cb-raise ${className}`}
            style={style}
          >
            {body}
          </button>
        ) : (
          <div key={child.id} role="img" aria-label={`${child.name}, ${walletOf(child.id)} stars`} className={className} style={style}>
            {body}
          </div>
        )
      })}
    </div>
  )
}
