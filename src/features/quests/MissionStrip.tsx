import { useEffect, useRef } from 'react'
import { CB, CBCaption, CBRocketJourney, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { dowOf } from '../../lib/date'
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
export function MissionStrip({ selectedDay, filteredChild, crew, stats }: MissionStripProps) {
  const caption = filteredChild
    ? `${filteredChild.name.toUpperCase()}'S JAR!`
    : selectedDay === dowOf()
      ? "TODAY'S MISSION!"
      : `${DAY_NAMES[selectedDay]}'S MISSION!`

  // Whoosh on forward progress only (the completion pop itself is played elsewhere).
  const prevPct = useRef(stats.pct)
  useEffect(() => {
    if (stats.pct > prevPct.current) CBSound.play('whoosh')
    prevPct.current = stats.pct
  }, [stats.pct])

  return (
    <section
      aria-label="Today's progress"
      className="relative h-24 overflow-hidden"
      style={cbPanel({ background: CB.blue })}
    >
      {/* Flight band rides at 58% so the rocket clears the caption chip at low pct. */}
      <CBRocketJourney pct={stats.pct} passengers={filteredChild ? [filteredChild] : crew} flightCenter="58%" />

      <div className="pointer-events-none absolute left-2 top-2">
        <CBCaption rot={-1.5} style={{ fontSize: 13, padding: '3px 10px' }}>
          {caption}
        </CBCaption>
      </div>

      <div className="pointer-events-none absolute bottom-1.5 right-2 text-right">
        <span className="font-display text-lg leading-none text-white sm:text-xl">{Math.round(stats.pct)}%</span>
        <p className="font-body text-xs font-bold text-white">
          ★ {stats.earned} / {stats.goal}
          {stats.lucky && <span className="ml-1 text-cb-yellow">LUCKY DAY! ✨</span>}
        </p>
      </div>
    </section>
  )
}
