import { useEffect, useRef, useState } from 'react'
import { journeyState, newlyPassedMilestones, JOURNEY_MILESTONES } from '../lib/journey'
import { MC } from './tokens'
import { CBSprite, type CBSpriteClip } from './CBSprite'

export interface CompanionTraveler {
  id: string
  name: string
  emoji: string
  idle: CBSpriteClip
  run?: CBSpriteClip
  celebrate?: CBSpriteClip
  /** That child's day progress, 0..100. */
  pct: number
}

export interface CBCompanionJourneyProps {
  travelers: CompanionTraveler[]
  /** Vertical centre of the path as a CSS length. */
  pathCenter?: string
}

/**
 * Daily companion progress rail — each traveler's sprite sits at their own % along
 * a crystal-milestone path. Uses run while advancing, idle when parked.
 * Reduced motion: hold frame 0, snap position (no CSS transition).
 */
export function CBCompanionJourney({ travelers, pathCenter = '58%' }: CBCompanionJourneyProps) {
  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  return (
    <div className="pointer-events-none absolute inset-0" data-testid="companion-journey">
      <div
        aria-hidden
        className="absolute inset-x-3 rounded-full"
        style={{
          top: `calc(${pathCenter} + 18px)`,
          height: 10,
          background: 'linear-gradient(90deg, #d4c4a8 0%, #c9b896 50%, #d4c4a8 100%)',
          border: `1px solid ${MC.ink}22`,
        }}
      />

      <div
        aria-hidden
        className="absolute inset-x-6"
        style={{
          top: pathCenter,
          height: 2,
          background: `${MC.ink}33`,
          transform: 'translateY(-50%)',
        }}
      />

      {JOURNEY_MILESTONES.map((at, i) => {
        const anyPassed = travelers.some((t) => journeyState(t.pct).milestones[i]?.passed)
        return <CrystalNode key={at} at={at} passed={anyPassed} pathCenter={pathCenter} goal={false} />
      })}

      <CrystalNode at={1} passed={travelers.some((t) => t.pct >= 100)} pathCenter={pathCenter} goal />

      {travelers.map((t, i) => (
        <TravelerSprite key={t.id} traveler={t} pathCenter={pathCenter} lane={i} laneCount={travelers.length} reduced={reduced} />
      ))}
    </div>
  )
}

/** Room for half a sprite at the start, and for the percent readout after the goal. */
function pathLeft(fraction: number): string {
  return `calc(44px + ${fraction} * (100% - 170px))`
}

function CrystalNode({
  at,
  passed,
  pathCenter,
  goal,
}: {
  at: number
  passed: boolean
  pathCenter: string
  goal: boolean
}) {
  const size = goal ? 18 : 12
  return (
    <div
      data-testid={goal ? 'journey-goal' : 'journey-crystal'}
      data-passed={passed || undefined}
      aria-hidden
      className="absolute"
      style={{
        left: pathLeft(at),
        top: pathCenter,
        transform: 'translate(-50%, -50%)',
        width: size,
        height: size,
        borderRadius: goal ? 4 : 2,
        background: passed ? '#3CB6F5' : '#8B9398',
        border: `2px solid ${passed ? MC.core : MC.ink}`,
        boxShadow: passed ? '0 0 8px #5AD0FF88' : 'none',
        transition: 'background 300ms ease, box-shadow 300ms ease',
      }}
    />
  )
}

function TravelerSprite({
  traveler,
  pathCenter,
  lane,
  laneCount,
  reduced,
}: {
  traveler: CompanionTraveler
  pathCenter: string
  lane: number
  laneCount: number
  reduced: boolean
}) {
  const state = journeyState(traveler.pct)
  const prevPct = useRef(traveler.pct)
  const [moving, setMoving] = useState(false)
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const advanced = traveler.pct > prevPct.current
    const milestones = newlyPassedMilestones(prevPct.current, traveler.pct)
    prevPct.current = traveler.pct
    if (!advanced || reduced) return
    setMoving(true)
    if (moveTimer.current) clearTimeout(moveTimer.current)
    const ms = 800 + milestones.length * 120
    moveTimer.current = setTimeout(() => setMoving(false), ms)
    return () => {
      if (moveTimer.current) clearTimeout(moveTimer.current)
    }
  }, [traveler.pct, reduced])

  const useRun = moving && Boolean(traveler.run)
  const clip = useRun
    ? traveler.run!
    : state.landed && traveler.celebrate
      ? traveler.celebrate
      : traveler.idle
  // 128 frames → ~0.55× on the rail; legacy 32 → 2×
  const scale = clip.frameWidth >= 128 ? 0.55 : 2
  const display = clip.frameWidth * scale
  // Kids level on progress would otherwise stand exactly on top of each other.
  const laneOffset = (lane - (laneCount - 1) / 2) * (laneCount > 1 ? Math.min(30, 60 / (laneCount - 1)) : 0)
  const yNudge = (lane % 3) * 6 - 6

  return (
    <div
      data-testid="journey-traveler"
      data-moving={moving || undefined}
      aria-label={`${traveler.name} at ${Math.round(traveler.pct)}%`}
      className="absolute"
      style={{
        left: `calc(${pathLeft(state.x)} + ${laneOffset}px)`,
        top: `calc(${pathCenter} + ${yNudge}px)`,
        transform: 'translate(-50%, -70%)',
        transition: reduced ? undefined : 'left 800ms cubic-bezier(0.23, 1, 0.32, 1)',
        width: display,
        height: display,
        zIndex: 2 + lane,
        imageRendering: 'pixelated',
      }}
    >
      <CBSprite clip={clip} fallback={traveler.emoji} alt={traveler.name} scale={scale} />
    </div>
  )
}
