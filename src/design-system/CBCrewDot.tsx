import { useEffect, useRef, useState } from 'react'
import { CB } from './tokens'
import { CBAvatar } from './CBAvatar'
import { CBSprite, type CBSpriteClip } from './CBSprite'

export interface CrewChild {
  name: string
  avatar: string
  /** Child id — enables the animated sprite avatar. Optional so plain portraits still work. */
  id?: string
}

export interface CBCrewDotProps {
  child: CrewChild
  done?: boolean
  locked?: boolean
  size?: number
  ring?: string
  /** Bump to play the child's celebrate clip once (passed through to CBAvatar)
   * and fire the pre-reader face-burst (slam + star shards). */
  celebrateSignal?: number
  /**
   * When set, render the child's companion sprite instead of a human face / avatar sheet.
   * Prefer this on Quests — assignees are their chosen creature.
   */
  companion?: { idle: CBSpriteClip; celebrate?: CBSpriteClip; emoji: string }
}

const SHARDS: { dx: number; dy: number; rot: string; color: string }[] = [
  { dx: 20, dy: -26, rot: '-24deg', color: CB.yellow },
  { dx: 28, dy: 2, rot: '18deg', color: CB.orange },
  { dx: 14, dy: 24, rot: '40deg', color: CB.pink },
  { dx: -16, dy: 22, rot: '-12deg', color: CB.green },
  { dx: -28, dy: -4, rot: '8deg', color: CB.blue },
  { dx: -12, dy: -24, rot: '-36deg', color: CB.purple },
]

/** Round inked crew portrait with a green tick when done. */
export function CBCrewDot({
  child,
  done = false,
  locked = false,
  size = 40,
  ring = CB.ink,
  celebrateSignal,
  companion,
}: CBCrewDotProps) {
  const [burstKey, setBurstKey] = useState(0)
  const lastSignal = useRef(celebrateSignal ?? 0)
  const [compClip, setCompClip] = useState<'idle' | 'celebrate'>('idle')

  useEffect(() => {
    const next = celebrateSignal ?? 0
    if (next > lastSignal.current) {
      setBurstKey((k) => k + 1)
      if (companion?.celebrate) {
        setCompClip('celebrate')
        const clip = companion.celebrate
        const id = setTimeout(() => setCompClip('idle'), (clip.frameCount / clip.fps) * 1000)
        lastSignal.current = next
        return () => clearTimeout(id)
      }
    }
    lastSignal.current = next
  }, [celebrateSignal, companion])

  const inner = size - 6
  const companionClip =
    companion && (compClip === 'celebrate' && companion.celebrate ? companion.celebrate : companion.idle)

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} title={child.name}>
      <div
        data-testid={burstKey > 0 ? 'crew-burst' : undefined}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          border: `3px solid ${done ? CB.green : ring}`,
          background: CB.paperHi,
          boxShadow: `2px 2px 0 0 ${CB.ink}`,
          filter: locked ? 'grayscale(1) opacity(0.5)' : 'none',
          animation: burstKey > 0 ? 'cb-face-slam 280ms cubic-bezier(.2,1.4,.4,1)' : undefined,
        }}
      >
        {companion && companionClip ? (
          <div
            data-testid="crew-companion"
            style={{
              width: inner,
              height: inner,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              imageRendering: 'pixelated',
            }}
          >
            <CBSprite
              clip={companionClip}
              fallback={companion.emoji}
              alt={child.name}
              scale={inner / companionClip.frameWidth}
            />
          </div>
        ) : (
          <CBAvatar
            childId={child.id ?? ''}
            name={child.name}
            staticSrc={child.avatar}
            size={inner}
            celebrateSignal={celebrateSignal}
          />
        )}
      </div>
      {burstKey > 0 && (
        <span key={burstKey} data-testid="crew-shards" aria-hidden className="pointer-events-none absolute inset-0">
          {SHARDS.map((s, i) => (
            <span
              key={i}
              className="absolute left-1/2 top-1/2 font-display leading-none"
              style={{
                fontSize: size * 0.42,
                color: s.color,
                textShadow: `1px 1px 0 ${CB.ink}`,
                animation: 'cb-star-shard 280ms ease-out forwards',
                ['--dx' as string]: `${s.dx}px`,
                ['--dy' as string]: `${s.dy}px`,
                ['--rot' as string]: s.rot,
              }}
            >
              ★
            </span>
          ))}
        </span>
      )}
      {done && (
        <div
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: size * 0.42,
            height: size * 0.42,
            borderRadius: '50%',
            background: CB.green,
            border: `2.5px solid ${CB.ink}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.24,
            color: CB.paperHi,
            fontWeight: 900,
          }}
        >
          ✓
        </div>
      )}
    </div>
  )
}
