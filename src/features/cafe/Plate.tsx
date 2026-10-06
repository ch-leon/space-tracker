// src/features/cafe/Plate.tsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PlateItem } from '../../lib/cafe/types'
import { STACK_ORDER, getIngredient } from '../../lib/cafe/ingredients'
import { CB, cbPanel } from '../../design-system'
import { cbColor } from './cafeColors'

interface Props {
  items: PlateItem[]
  /** Match/Checkout: tidy the stack into burger order. Recipe keeps literal order. */
  autoStack: boolean
  onRemove: (key: string) => void
}

const MIN_SCALE = 0.5

/** The stack in the middle. Sides (chips) sit beside the burger, not in it. */
export function Plate({ items, autoStack, onRemove }: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const scalerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  const fit = useCallback(() => {
    const area = areaRef.current
    const scaler = scalerRef.current
    if (!area || !scaler) return
    const available = area.clientHeight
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
    <div ref={areaRef} className="relative flex min-h-[220px] flex-1 items-end justify-center" style={cbPanel({ padding: 12, background: CB.blue })}>
      <div ref={scalerRef} className="flex items-end gap-4" style={{ transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
        <div className="flex flex-col-reverse items-center" role="list" aria-label="Plate">
          {layers.map((item) => {
            const ing = getIngredient(item.id)
            const radius = ing.shape === 'dome' ? '50% 50% 6px 6px / 100% 100% 6px 6px' : ing.shape === 'base' ? '6px 6px 50% 50% / 6px 6px 60% 60%' : 0
            return (
              <span
                key={item.key}
                role="listitem"
                className="relative flex w-36 items-center justify-center border-[3px] border-cb-ink"
                style={{ background: cbColor(ing.color), height: ing.thickness, borderRadius: radius, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
              >
                <span className="text-sm" aria-hidden="true">{ing.emoji}</span>
                <button
                  type="button"
                  className="absolute inset-x-0 -top-3 -bottom-3 min-h-12 opacity-0"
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
            <button
              key={item.key}
              type="button"
              onClick={() => onRemove(item.key)}
              aria-label={`Take off the ${ing.name}`}
              className="flex h-16 w-14 items-center justify-center border-[3px] border-cb-ink text-3xl"
              style={{ background: cbColor(ing.color), boxShadow: `3px 3px 0 0 ${CB.ink}` }}
            >
              {ing.emoji}
            </button>
          )
        })}
      </div>
      {items.length === 0 && (
        <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-body text-sm font-bold text-cb-paper-hi">
          Tap food below to start building 👇
        </p>
      )}
    </div>
  )
}
