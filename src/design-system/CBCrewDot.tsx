import { useContext, useEffect, useRef, useState } from 'react'
import { MC, MC_BLOCKS } from './tokens'
import { CBAvatar } from './CBAvatar'
import { CrewGearContext } from './crewGear'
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
  { dx: 20, dy: -26, rot: '-24deg', color: MC.gold },
  { dx: 28, dy: 2, rot: '18deg', color: MC.core },
  { dx: 14, dy: 24, rot: '40deg', color: MC.warm },
  { dx: -16, dy: 22, rot: '-12deg', color: MC_BLOCKS.afternoon },
  { dx: -28, dy: -4, rot: '8deg', color: MC_BLOCKS.morning },
  { dx: -12, dy: -24, rot: '-36deg', color: MC_BLOCKS.bedtime },
]

/** Hero cape: flares out behind the portrait, with a gold hem and a clasp at the neck. */
function Cape({ size }: { size: number }) {
  const w = size * 1.4
  return (
    <svg
      data-testid="crew-cape"
      aria-hidden
      width={w}
      height={w}
      viewBox="0 0 56 56"
      style={{ position: 'absolute', left: (size - w) / 2, top: 0, zIndex: -1, pointerEvents: 'none', maxWidth: 'none' }}
    >
      <path d="M14 6 H42 L54 40 L46 38 L40 46 L28 42 L16 46 L10 38 L2 40 Z" fill={MC.night} stroke={MC.ink} strokeWidth="2" strokeLinejoin="round" />
      <path d="M3 39 L10 36 L16 43 L28 39 L40 43 L46 36 L53 39" fill="none" stroke={MC.gold} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  )
}

/** Round inked crew portrait with a green tick when done. */
export function CBCrewDot({
  child,
  done = false,
  locked = false,
  size = 40,
  ring = MC.ink,
  celebrateSignal,
  companion,
}: CBCrewDotProps) {
  const caped = useContext(CrewGearContext).capes.has(child.id ?? '')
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
    <div style={{ position: 'relative', isolation: 'isolate', width: size, height: size, flexShrink: 0 }} title={child.name}>
      {caped && <Cape size={size} />}
      <div
        data-testid={burstKey > 0 ? 'crew-burst' : undefined}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          border: `2px solid ${done ? MC.core : ring}`,
          background: MC.paperHi,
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
            background: MC.core,
            border: `2px solid ${MC.ink}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.24,
            color: MC.ink,
            fontWeight: 900,
          }}
        >
          ✓
        </div>
      )}
    </div>
  )
}
