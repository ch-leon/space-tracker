import type { IngredientId } from '../../lib/cafe/types'
import { INGREDIENTS } from '../../lib/cafe/ingredients'
import { MC, textOn } from '../../design-system'
import { mcFill } from './cafeColors'

interface Props {
  onPick: (id: IngredientId) => void
  /** The tile to wobble, plus a token so the same tile can wobble twice. */
  nudge: { id: IngredientId; token: number } | null
  /** Called when the wobble animation finishes, so the parent can clear `nudge`. */
  onNudgeEnd?: () => void
}

/** Every tile stays tappable at all times — a wrong tap wobbles, never greys out. */
export function Tray({ onPick, nudge, onNudgeEnd }: Props) {
  return (
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Ingredient tray">
      {INGREDIENTS.map((ing) => {
        const nudged = nudge?.id === ing.id
        return (
          <button
            key={ing.id}
            type="button"
            onClick={() => onPick(ing.id)}
            onAnimationEnd={nudged ? onNudgeEnd : undefined}
            aria-label={`Add ${ing.name}`}
            className={`cb-raise relative flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-mc-ink font-body text-[10px] font-bold ${nudged ? 'animate-[cb-shake_0.5s]' : ''}`}
            style={{ background: mcFill(ing.color), color: textOn(mcFill(ing.color)) }}
          >
            <span className="text-2xl" aria-hidden="true">{ing.emoji}</span>
            {ing.name.toUpperCase()}
            {ing.station && (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-mc-ink text-[11px]"
                style={{ background: MC.gold }}
              >
                🔥
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
