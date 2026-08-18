import { forwardRef, useEffect, useRef, useState } from 'react'
import { CB, CBCaption, CBDots, CBRocketJourney, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'
import { newlyPassedMilestones } from '../../lib/journey'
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

export interface MissionStripProps {
  selectedDay: DayOfWeek
  filteredChild: Child | undefined
  crew: Child[]
  stats: { earned: number; goal: number; pct: number; lucky: boolean }
}

/** THE progress surface for the Quests page — one panel replacing the old mission-jar
 * banner, RocketRail and HeroBanner. The only place the ★ readout renders. */
export const MissionStrip = forwardRef<HTMLElement, MissionStripProps>(function MissionStrip(
  { selectedDay, filteredChild, crew, stats },
  ref,
) {
  const caption = filteredChild
    ? `${filteredChild.name.toUpperCase()}'S JAR!`
    : selectedDay === dowOf()
      ? "TODAY'S MISSION!"
      : `${DAY_NAMES[selectedDay]}'S MISSION!`

  // Whoosh on forward progress only — and only within one board context. Switching
  // day or crew filter changes pct without anything being completed; that must not
  // sound (or puff — the scene remounts on the same key, resetting its flight ref).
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

  return (
    <section
      ref={setRefs}
      aria-label={caption}
      data-punch={punch || undefined}
      data-victory={victory || undefined}
      className="relative h-28 overflow-hidden sm:h-36"
      style={cbPanel({ background: victory ? CB.yellow : CB.blue })}
    >
      <div data-testid="mission-halftone" className="pointer-events-none absolute inset-0">
        <CBDots color={victory ? CB.ink : CB.paperHi} opacity={victory ? 0.12 : 0.18} size={12} />
      </div>

      {/* Flight band rides at 58% so the rocket clears the caption chip at low pct.
          Keyed by board context so day/filter switches remount (no phantom flight). */}
      <CBRocketJourney
        key={context}
        pct={stats.pct}
        passengers={filteredChild ? [filteredChild] : crew}
        flightCenter="58%"
      />

      <div className="pointer-events-none absolute left-2 top-2">
        <CBCaption rot={-1.5} style={{ fontSize: 13, padding: '3px 10px' }}>
          {caption}
        </CBCaption>
      </div>

      <div
        className={`pointer-events-none absolute bottom-1.5 right-2 text-right ${victory ? 'text-cb-ink' : 'text-white'}`}
      >
        <span className="font-display text-lg leading-none sm:text-xl">{Math.round(stats.pct)}%</span>
        <p className="font-body text-xs font-bold">
          ★ {stats.earned} / {stats.goal}
          {stats.lucky && <span className="ml-1">{victory ? '✨' : <span className="text-cb-yellow">LUCKY DAY! ✨</span>}</span>}
        </p>
      </div>
    </section>
  )
})
