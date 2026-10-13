import { useEffect, useRef, useState } from 'react'
import { journeyState, newlyPassedMilestones } from '../lib/journey'
import { hashStr, mixHash } from '../lib/hash'
import { CB } from './tokens'
import { CBDots } from './CBDots'
import { CBCrewDot, type CrewChild } from './CBCrewDot'

export interface CBRocketJourneyProps {
  /** Progress percent, 0..100 (clamped inside). */
  pct: number
  /** Crew riding the rocket (1 when a filter is active). */
  passengers: CrewChild[]
  /** Vertical centre of the flight path as a CSS length (default '50%'). Callers with
   * overlaid chrome (caption chips etc.) push the flight band below it. */
  flightCenter?: string
}

interface Star {
  left: number // % of layer width
  top: number // % of scene height
  sizePx: number
}

// Deterministic starfield — hashStr+mixHash, never Math.random (no re-render jitter).
// mixHash matters: raw hashStr values for sequential keys are sequential, which made
// every star clump into one spot (and signed >> shifts pushed half of them off-panel).
// Division-based field extraction stays in unsigned space.
function makeStars(layer: string, count: number): Star[] {
  return Array.from({ length: count }, (_, i) => {
    const h = mixHash(hashStr(`${layer}-star-${i}`))
    return { left: h % 100, top: 2 + (Math.floor(h / 100) % 84), sizePx: 2 + (Math.floor(h / 8400) % 3) }
  })
}
const FAR_STARS = makeStars('far', 14)
const NEAR_STARS = makeStars('near', 8)

const VICTORY_SPARKLES = Array.from({ length: 8 }, (_, i) => {
  const h = mixHash(hashStr(`victory-spark-${i}`))
  return { left: 6 + (h % 88), top: 8 + (Math.floor(h / 88) % 70) }
})

const MILESTONE_EMOJI = ['🌙', '🪐', '⭐'] as const

function StarLayer({ stars, duration, testId }: { stars: Star[]; duration: string; testId?: string }) {
  // The layer is 200% wide and loops -50% for a seamless drift; stars are drawn twice.
  return (
    <div
      className="pointer-events-none absolute inset-y-0 left-0"
      style={{ width: '200%', animation: `cb-star-drift ${duration} linear infinite` }}
    >
      {[0, 1].map((half) =>
        stars.map((s, i) => (
          <span
            key={`${half}-${i}`}
            data-testid={half === 0 ? testId : undefined}
            className="absolute rounded-full"
            style={{
              left: `${half * 50 + s.left / 2}%`,
              top: `${s.top}%`,
              width: s.sizePx,
              height: s.sizePx,
              background: CB.paperHi,
              opacity: 0.8,
            }}
          />
        )),
      )}
    </div>
  )
}

function ComicRocket({ size = 56 }: { size?: number }) {
  const h = size * 0.7
  return (
    <svg data-testid="journey-rocket-art" width={size} height={h} viewBox="0 0 80 56" aria-hidden>
      <path d="M18 28 L4 46 L24 36 Z" fill={CB.yellow} stroke={CB.ink} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M18 28 L4 10 L24 20 Z" fill={CB.yellow} stroke={CB.ink} strokeWidth="3.5" strokeLinejoin="round" />
      <ellipse cx="36" cy="28" rx="24" ry="15" fill={CB.red} stroke={CB.ink} strokeWidth="3.5" />
      <path d="M56 16 L78 28 L56 40 Z" fill={CB.yellow} stroke={CB.ink} strokeWidth="3.5" strokeLinejoin="round" />
      <circle cx="32" cy="28" r="8" fill={CB.paperHi} stroke={CB.ink} strokeWidth="3" />
    </svg>
  )
}

/** Decorative rocket-journey scene for progress display. Numbers/labels are the
 * caller's job (this whole scene is aria-hidden). All motion is CSS, so the global
 * reduced-motion override freezes it. */
export function CBRocketJourney({ pct, passengers, flightCenter = '50%' }: CBRocketJourneyProps) {
  const { x, landed, milestones } = journeyState(pct)

  const prevX = useRef(x)
  const [flight, setFlight] = useState(0)
  const [popped, setPopped] = useState<number[]>([])
  const [revving, setRevving] = useState(false)

  useEffect(() => {
    if (x > prevX.current) {
      setFlight((f) => f + 1)
      const fresh = newlyPassedMilestones(prevX.current * 100, x * 100)
      if (fresh.length) setPopped((p) => [...p, ...fresh])
    }
    prevX.current = x
  }, [x])

  useEffect(() => {
    if (landed) return
    const id = setInterval(() => setRevving(true), 8000)
    return () => clearInterval(id)
  }, [landed])

  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden" data-landed={landed || undefined}>
      <StarLayer stars={FAR_STARS} duration="70s" testId="journey-star" />
      <StarLayer stars={NEAR_STARS} duration="38s" testId="journey-star" />

      {landed && (
        <div data-testid="journey-victory" className="pointer-events-none absolute inset-0">
          {VICTORY_SPARKLES.map((s, i) => (
            <span
              key={i}
              className="absolute font-display leading-none text-cb-yellow"
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                fontSize: 16,
                textShadow: `1.5px 1.5px 0 ${CB.ink}`,
                animation: `cb-victory-sparkle 1.6s ease-in-out ${i * 90}ms infinite`,
              }}
            >
              ★
            </span>
          ))}
        </div>
      )}

      {/* Wake fill — the pre-reader progress bar. GPU scaleX, origin left. */}
      <div
        className="absolute left-3 right-10 overflow-hidden"
        style={{ top: flightCenter, height: 22, transform: 'translateY(-50%)' }}
      >
        <div
          data-testid="journey-wake"
          className="absolute inset-y-0 left-0 w-full origin-left"
          style={{
            background: CB.yellow,
            transform: `scaleX(${x})`,
            transition: 'transform 800ms cubic-bezier(0.34, 1.2, 0.4, 1)',
            borderTop: `3px solid ${CB.ink}`,
            borderBottom: `3px solid ${CB.ink}`,
          }}
        >
          <CBDots color={CB.orange} opacity={0.35} size={8} />
        </div>
      </div>

      {/* Flight path on top of the wake */}
      <div
        className="absolute left-3 right-3"
        style={{ top: flightCenter, borderTop: `2px dashed ${CB.paperHi}66`, transform: 'translateY(-50%)' }}
      />

      {/* Milestones + landing planet */}
      {milestones.map((m, i) => (
        <span
          key={m.at}
          data-testid="journey-milestone"
          data-passed={m.passed}
          className="absolute text-xl sm:text-2xl"
          style={{
            top: flightCenter,
            left: `${m.at * 100}%`,
            opacity: m.passed ? 1 : 0.45,
            animation: popped.includes(m.at)
              ? 'cb-planet-pop 280ms cubic-bezier(.2,1.4,.4,1) both'
              : m.passed
                ? undefined
                : 'cb-planet-wink 2.4s ease-in-out infinite',
            transform: 'translate(-50%, -50%)',
          }}
        >
          {MILESTONE_EMOJI[i]}
        </span>
      ))}
      {/* Inline transform only — a translate-y utility here would compound with it
          (CSS `translate` and `transform` compose) and double the shift. */}
      <span
        data-testid="journey-earth"
        className="absolute right-1 text-3xl sm:text-4xl"
        style={{
          top: flightCenter,
          transform: landed ? 'translateY(-50%) scale(1.4)' : 'translateY(-50%)',
          transition: 'transform 400ms var(--ease-cb-out)',
        }}
      >
        {landed ? '🌍✨' : '🌍'}
      </span>

      {/* Rocket track: inset-x so 0%..100% keeps the rocket inside the panel. The
          full-width wrapper translates by x% of its own (== track) width — the same
          GPU trick the old RocketRail used vertically. */}
      <div className="absolute inset-y-0 left-4 right-10">
        <div
          data-testid="journey-rocket"
          className="absolute inset-0"
          style={{ transform: `translateX(${x * 100}%)`, transition: 'transform 800ms cubic-bezier(0.34, 1.2, 0.4, 1)' }}
        >
          {/* Centering uses the `transform` property, NOT Tailwind translate utilities:
              those compile to the CSS `translate` property, which the cb-rocket-bob
              keyframes (also `translate`) would override while animating — cancelling
              the centering in normal mode and shifting the rocket ~half its size
              relative to reduced-motion mode. Bob lives on a dedicated inner wrapper. */}
          <div
            data-testid="journey-rocket-group"
            className="absolute"
            style={{ top: flightCenter, transform: 'translate(-50%, -50%)' }}
          >
            <div
              data-testid="journey-rocket-motion"
              onAnimationEnd={(e) => {
                if (e.animationName === 'cb-rocket-rev') setRevving(false)
              }}
              style={{
                animation: landed
                  ? 'cb-rocket-bob 2.4s ease-in-out infinite'
                  : revving
                    ? 'cb-rocket-rev 500ms ease-out'
                    : 'cb-rocket-bob 2.4s ease-in-out infinite',
              }}
            >
              <div
                key={flight}
                style={{
                  animation: flight > 0 && !landed ? 'cb-rocket-lunge 800ms cubic-bezier(0.34, 1.2, 0.4, 1)' : undefined,
                }}
              >
                {flight > 0 && !landed && (
                  <span key={flight} className="absolute right-full top-1/2 flex" aria-hidden>
                    {[0, 1, 2].map((p) => (
                      <span
                        key={p}
                        className="absolute text-sm"
                        style={{ animation: `cb-exhaust-puff 700ms ease-out ${p * 90}ms forwards`, opacity: 0 }}
                      >
                        ☁️
                      </span>
                    ))}
                  </span>
                )}
                {!landed && (
                  <span
                    className="absolute right-full top-1/2 -translate-y-1/2 text-2xl"
                    style={{
                      animation: revving
                        ? 'cb-flame-flare 500ms ease-out'
                        : 'cb-flame-flicker 220ms ease-in-out infinite alternate',
                      transformOrigin: 'right center',
                    }}
                  >
                    🔥
                  </span>
                )}
                <ComicRocket size={56} />
                <span className="absolute left-1/2 top-0 flex -translate-x-1/2 -translate-y-1/2">
                  {passengers.map((c, i) => (
                    <span key={c.id ?? c.name} data-testid="journey-passenger" style={{ marginLeft: i === 0 ? 0 : -10 }}>
                      <CBCrewDot child={c} size={32} ring={CB.paperHi} />
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
