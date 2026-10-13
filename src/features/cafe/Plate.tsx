import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PlateItem } from '../../lib/cafe/types'
import { STACK_ORDER, getIngredient } from '../../lib/cafe/ingredients'
import { MC, mcPanel } from '../../design-system'
import { mcFill } from './cafeColors'

interface Props {
  className?: string
  items: readonly PlateItem[]
  /** Match/Checkout: tidy the stack into burger order. Recipe keeps literal order. */
  autoStack: boolean
  onRemove: (key: string) => void
}

const MIN_SCALE = 0.5

/** The stack in the middle. Sides (chips) sit beside the burger, not in it. */
export function Plate({ items, autoStack, onRemove, className = '' }: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const scalerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  const fit = useCallback(() => {
    const area = areaRef.current
    const scaler = scalerRef.current
    if (!area || !scaler) return
    const available = area.clientHeight - 24 // the panel's 12px top + bottom padding
    const natural = scaler.offsetHeight
    if (!available || !natural) return
    setScale(Math.min(1, Math.max(MIN_SCALE, (available - 8) / natural)))
  }, [])

  useLayoutEffect(fit, [fit, items.length])

  useEffect(() => {
    const area = areaRef.current
    if (!area || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    return () => observer.disconnect()
  }, [fit])

  const ordered = autoStack ? [...items].sort((a, b) => (STACK_ORDER.get(a.id) ?? 0) - (STACK_ORDER.get(b.id) ?? 0)) : items
  const layers = ordered.filter((i) => getIngredient(i.id).shape !== 'side')
  const sides = ordered.filter((i) => getIngredient(i.id).shape === 'side')

  return (
    <div ref={areaRef} className={`relative flex min-h-[220px] flex-1 items-end justify-center ${className}`} style={mcPanel({ padding: 12, background: MC.warm })}>
      <div ref={scalerRef} role="list" aria-label="Plate" className="flex items-end gap-4" style={{ transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
        <div className="flex flex-col-reverse items-center">
          {layers.map((item) => {
            const ing = getIngredient(item.id)
            // The bun curve is the food drawing. Chrome around it stays the 2px MC border.
            const radius = ing.shape === 'dome' ? '50% 50% 0 0 / 100% 100% 0 0' : ing.shape === 'base' ? '0 0 50% 50% / 0 0 60% 60%' : 8
            return (
              <span
                key={item.key}
                role="listitem"
                className="relative flex w-36 items-center justify-center border-2 border-mc-ink"
                style={{ background: mcFill(ing.color), height: ing.thickness, borderRadius: radius }}
              >
                <span className="text-sm" aria-hidden="true">{ing.emoji}</span>
                {/* Layer taps are a bonus removal path; thin layers (12–14px) are below the 48px target by design — the full-size Undo button is the primary path. Hit boxes tile exactly to avoid stealing the layer above. */}
                <button
                  type="button"
                  className="absolute inset-0 -inset-x-4 opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-mc-core"
                  onClick={() => onRemove(item.key)}
                  aria-label={`Take off the ${ing.name}`}
                />
              </span>
            )
          })}
        </div>
        {sides.map((item) => {
          const ing = getIngredient(item.id)
          return (
            <span key={item.key} role="listitem">
              <button
                type="button"
                onClick={() => onRemove(item.key)}
                aria-label={`Take off the ${ing.name}`}
                className="flex h-16 w-14 items-center justify-center rounded-xl border-2 border-mc-ink text-3xl"
                style={{ background: mcFill(ing.color) }}
              >
                {ing.emoji}
              </button>
            </span>
          )
        })}
      </div>
      {items.length === 0 && (
        <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-body text-sm font-bold text-mc-mute">
          Tap food below to start building <span aria-hidden="true">👇</span>
        </p>
      )}
    </div>
  )
}
