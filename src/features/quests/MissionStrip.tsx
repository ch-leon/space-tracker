import { forwardRef, useEffect, useMemo, useRef, useState } from 'react'
import { CBCaption, CBCompanionJourney, MC, mcPanel, type CompanionTraveler } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'
import { newlyPassedMilestones } from '../../lib/journey'
import { clipFor, locoClipFor, speciesFor } from '../creature/species'
import type { Child, DayOfWeek } from '../../types'

const DAY_NAMES: Record<string, string> = {
  Mon: 'MONDAY',
  Tue: 'TUESDAY',
  Wed: 'WEDNESDAY',
  Thu: 'THURSDAY',
  Fri: 'FRIDAY',
  Sat: 'SATURDAY',
  Sun: 'SUNDAY',
}

export interface MissionStripTraveler {
  child: Child
  speciesKey: string
  pct: number
}

export interface MissionStripProps {
  selectedDay: DayOfWeek
  filteredChild: Child | undefined
  /** Per-child companions + their own day progress (family view shows all). */
  travelers: MissionStripTraveler[]
  /** Aggregate pct for whoosh / punch / victory (filtered or family). */
  stats: { pct: number }
}

/** Daily companion journey — creatures walk the path as tasks get done. */
export const MissionStrip = forwardRef<HTMLElement, MissionStripProps>(function MissionStrip(
  { selectedDay, filteredChild, travelers, stats },
  ref,
) {
  const caption = filteredChild
    ? `${filteredChild.name.toUpperCase()}'S JOURNEY`
    : selectedDay === dowOf()
      ? "TODAY'S JOURNEY"
      : `${DAY_NAMES[selectedDay]}'S JOURNEY`

  const context = `${selectedDay}:${filteredChild?.id ?? 'all'}`
  const prevContext = useRef(context)
  const prevPct = useRef(stats.pct)
  const [punch, setPunch] = useState(0)
  const sectionRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const contextChanged = prevContext.current !== context
    prevContext.current = context
    if (!contextChanged && stats.pct > prevPct.current) {
      CBSound.play('whoosh')
      if (newlyPassedMilestones(prevPct.current, stats.pct).length) CBSound.play('whoosh')
      setPunch((p) => p + 1)
    }
    prevPct.current = stats.pct
  }, [stats.pct, context])

  useEffect(() => {
    if (punch === 0) return
    const el = sectionRef.current
    if (!el) return
    el.style.animation = 'none'
    void el.offsetWidth
    el.style.animation = 'cb-strip-punch 280ms var(--ease-cb-out)'
  }, [punch])

  const setRefs = (node: HTMLElement | null) => {
    sectionRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  const victory = stats.pct >= 100

  const journeyTravelers: CompanionTraveler[] = useMemo(
    () =>
      travelers.map(({ child, speciesKey, pct }) => {
        const species = speciesFor(speciesKey)
        return {
          id: child.id,
          name: child.name,
          emoji: species.emoji,
          idle: clipFor(species, 'idle'),
          run: species.loco?.run ? locoClipFor(species, 'run') : undefined,
          celebrate: clipFor(species, 'celebrate'),
          pct,
        }
      }),
    [travelers],
  )

  return (
    <section
      ref={setRefs}
      aria-label={caption}
      data-punch={punch || undefined}
      data-victory={victory || undefined}
      className="relative h-28 overflow-hidden sm:h-36"
      style={mcPanel({
        background: victory ? '#e8f6ff' : MC.paper,
      })}
    >
      <CBCompanionJourney key={context} travelers={journeyTravelers} pathCenter="58%" />

      <div className="pointer-events-none absolute left-2 top-2">
        <CBCaption rot={-1.5} style={{ fontSize: 13, padding: '3px 10px' }}>
          {caption}
        </CBCaption>
      </div>

      <div className="pointer-events-none absolute bottom-1.5 right-2 text-right" style={{ color: MC.ink }}>
        <span className="font-display text-lg leading-none sm:text-xl">{Math.round(stats.pct)}%</span>
        <p className="font-body text-[10px] font-bold" style={{ color: MC.mute }}>
          Companions move as you finish tasks
        </p>
      </div>
    </section>
  )
})
