import { useMemo, type CSSProperties } from 'react'
import { MC, MC_BLOCKS } from './tokens'

const COLORS = [MC.gold, MC.core, MC.warm, MC.night, MC_BLOCKS.morning, MC_BLOCKS.afternoon, MC_BLOCKS.bedtime]

export interface CBConfettiProps {
  count?: number
}

/**
 * A one-shot confetti burst — mount when a celebration fires, unmount to remove it.
 * Trajectories use Math.random(), unlike the deterministic per-item rotation elsewhere
 * in the design system (hashStr-based): confetti is *supposed* to differ every time,
 * so there's no "re-render jitter" concern to guard against here.
 */
export function CBConfetti({ count = 48 }: CBConfettiProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = Math.random() * Math.PI * 2
        const distance = 120 + Math.random() * 220
        return {
          id: i,
          color: COLORS[i % COLORS.length],
          left: `${Math.random() * 100}%`,
          delay: `${Math.random() * 150}ms`,
          tx: `${Math.cos(angle) * distance}px`,
          ty: `${Math.sin(angle) * distance - 80}px`,
          rot: `${Math.random() * 720 - 360}deg`,
        }
      }),
    [count],
  )

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={
            {
              position: 'absolute',
              top: '40%',
              left: p.left,
              width: 10,
              height: 10,
              background: p.color,
              border: `1.5px solid ${MC.ink}`,
              animation: `cb-confetti 1.1s ease-out ${p.delay} both`,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
