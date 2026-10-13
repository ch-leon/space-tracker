import type { CSSProperties } from 'react'
import { CB } from './tokens'

export interface CBFlyStarProps {
  from: { x: number; y: number }
  to: { x: number; y: number }
  onDone?: () => void
}

/** One yellow star flying from a tapped face to the Mission Strip. */
export function CBFlyStar({ from, to, onDone }: CBFlyStarProps) {
  const style = {
    position: 'fixed',
    left: from.x,
    top: from.y,
    zIndex: 40,
    pointerEvents: 'none',
    fontFamily: 'var(--font-display)',
    fontSize: 28,
    lineHeight: 1,
    color: CB.yellow,
    textShadow: `2px 2px 0 ${CB.ink}`,
    animation: 'cb-fly-star 400ms var(--ease-cb-out) forwards',
    ['--dx' as string]: `${to.x - from.x}px`,
    ['--dy' as string]: `${to.y - from.y}px`,
  } as CSSProperties

  return (
    <span data-testid="fly-star" aria-hidden style={style} onAnimationEnd={onDone}>
      ★
    </span>
  )
}
