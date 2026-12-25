import { useEffect, useMemo, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { CBSound } from '../../lib/audio'
import { currentTimeBlock, dateForDayInWeek, todayIso } from '../../lib/date'
import { LANDING_BEAT_MS } from '../../lib/journey'
import { blockTaskCounts } from '../../lib/stars'
import { usePersistentState } from '../../lib/storage'
import { MC, mcPanel } from '../../design-system'
import { SEED_CREATURES } from '../../data/seed'
import { clipFor, speciesFor } from '../creature/species'
import { DayPicker } from './DayPicker'
import { CrewFilter } from './CrewFilter'
import { ChapterStrip } from './ChapterStrip'
import { MissionStrip } from './MissionStrip'
import { Celebration } from './Celebration'
import { ActivityModal } from '../activity-modal/ActivityModal'
import type { Activity, TimeBlock } from '../../types'

const BLOCKS: { block: TimeBlock; label: string }[] = [
  { block: 'MORNING', label: 'MORNING' },
  { block: 'AFTERNOON', label: 'AFTERNOON' },
  { block: 'BEDTIME', label: 'BEDTIME' },
]

/** Demo species for seed kids until they adopt — keeps the rail lively without writing st_creatures. */
const DEMO_SPECIES: Record<string, string> = Object.fromEntries(SEED_CREATURES.map((c) => [c.childId, c.speciesKey]))

export function QuestsPage() {
  const { activities, children: crew, completions, isComplete, saveActivity, deleteActivity } = useFamily()
  const { selectedDay, setSelectedDay, filterChild, setFilterChild, parentMode } = useAppSettings()
  const stars = useStars()
  const { creatureFor } = useCreature()

  const [activityModal, setActivityModal] = useState<{ open: boolean; editing?: Activity }>({ open: false })

  const date = useMemo(() => dateForDayInWeek(selectedDay), [selectedDay])

  // When a crew filter is active, progress scopes to that child's own tasks.
  const dayStats = stars.statsFor(selectedDay, date, filterChild ?? undefined)

  const boardActivities = useMemo(
    () => activities.filter((a) => a.days.includes(selectedDay) && (!filterChild || a.assignees.includes(filterChild))),
    [activities, selectedDay, filterChild],
  )

  const [celebrationDismissedFor, setCelebrationDismissedFor] = useState<string | null>(null)
  const [landingReady, setLandingReady] = useState(false)
  const dismissKey = `${date}:${filterChild ?? 'all'}`
  const showCelebration = landingReady && celebrationDismissedFor !== dismissKey

  // Lucky-day reveal: the stamp's slap-in + coin cue play once, the first time TODAY is
  // seen while it's lucky — a parent browsing ahead to a later lucky day (via the day
  // picker) sees the static stamp only, so they don't spend that day's own moment early.
  // `revealFor` is state the effect itself sets — computing luckyReveal straight from
  // `dayStats.lucky && !luckySeen.includes(date)` would flip false on the very next
  // render (the same effect adds `date` to luckySeen), dropping the slap mid-animation.
  const [luckySeen, setLuckySeen] = usePersistentState<string[]>('st_lucky_seen', [])
  const [revealFor, setRevealFor] = useState<string | null>(null)
  const luckyRevealedRef = useRef<Set<string>>(new Set())
  const luckyReveal = revealFor === date

  useEffect(() => {
    if (!dayStats.lucky || date !== todayIso()) return
    if (luckySeen.includes(date) || luckyRevealedRef.current.has(date)) return
    luckyRevealedRef.current.add(date)
    CBSound.play('coin')
    setRevealFor(date)
    setLuckySeen((prev) => (prev.includes(date) ? prev : [...prev, date]))
    // luckySeen/setLuckySeen intentionally excluded: this must fire once per date/lucky
    // transition, not re-run when luckySeen itself changes (the ref guard is the source
    // of truth for "already revealed this date" within this session).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, dayStats.lucky])

  const filteredChild = filterChild ? crew.find((c) => c.id === filterChild) : undefined

  const speciesKeyFor = (childId: string) =>
    creatureFor(childId)?.speciesKey ?? DEMO_SPECIES[childId] ?? 'gearwolf'

  const companionFor = (childId: string) => {
    const species = speciesFor(speciesKeyFor(childId))
    return {
      idle: clipFor(species, 'idle'),
      celebrate: clipFor(species, 'celebrate'),
      emoji: species.emoji,
    }
  }

  const railTravelers = useMemo(() => {
    const kids = filteredChild ? [filteredChild] : crew
    return kids.map((child) => ({
      child,
      speciesKey: speciesKeyFor(child.id),
      pct: stars.statsFor(selectedDay, date, child.id).pct,
    }))
    // speciesKeyFor closes over creatureFor; list identity is enough for memo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredChild, crew, creatureFor, stars, selectedDay, date])

  useEffect(() => {
    if (dayStats.pct < 100 || celebrationDismissedFor === dismissKey) {
      setLandingReady(false)
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setLandingReady(true)
      return
    }
    const id = window.setTimeout(() => setLandingReady(true), LANDING_BEAT_MS)
    return () => window.clearTimeout(id)
  }, [dayStats.pct, dismissKey, celebrationDismissedFor])

  const isToday = date === todayIso()
  // Ticking ahead would bank tomorrow's stars today. A parent can still do it.
  const locked = date > todayIso() && !parentMode
  const nowBlock = isToday ? currentTimeBlock() : null

  const stripRef = useRef<HTMLElement>(null)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <DayPicker selected={selectedDay} onSelect={setSelectedDay} />
        <CrewFilter
          crew={crew}
          filterChild={filterChild}
          onSelect={setFilterChild}
          companionFor={companionFor}
          starsFor={stars.walletBalance}
        />
      </div>

      {boardActivities.length === 0 ? (
        <div className="mt-6 text-center" style={mcPanel({ padding: 32 })}>
          <p className="font-display text-2xl" style={{ color: MC.ink }}>
            A BLANK PAGE!
          </p>
          <p className="mt-1 font-body text-sm" style={{ color: MC.mute }}>
            No quests for this day yet.
          </p>
          {parentMode && (
            <button
              type="button"
              onClick={() => setActivityModal({ open: true, editing: undefined })}
              className="mt-3 rounded-xl px-4 py-2 font-display"
              style={{ border: `2px solid ${MC.ink}`, background: MC.gold, color: MC.ink }}
            >
              + WRITE PANEL ONE!
            </button>
          )}
        </div>
      ) : (
        <>
          {BLOCKS.map(({ block, label }) => (
            <ChapterStrip
              key={block}
              label={label}
              timeBlock={block}
              activities={boardActivities.filter((a) => a.timeBlock === block)}
              // One child picked: show only their own tick, so their finished quest reads as finished.
              crew={filteredChild ? [filteredChild] : crew}
              now={block === nowBlock}
              locked={locked}
              counts={blockTaskCounts(activities, completions, selectedDay, date, block, filterChild ?? undefined)}
              isComplete={(activityId, childId) => isComplete(activityId, childId, date)}
              onToggle={(activityId, childId) => stars.toggleTaskCompletion(activityId, childId, selectedDay, date)}
              onEditActivity={parentMode ? (a) => setActivityModal({ open: true, editing: a }) : undefined}
              companionFor={companionFor}
            />
          ))}
          {parentMode && (
            <button
              type="button"
              onClick={() => setActivityModal({ open: true, editing: undefined })}
              className="mt-6 w-full rounded-xl py-3 font-display"
              style={{ border: `2px dashed ${MC.ink}`, color: MC.mute }}
            >
              TO BE CONTINUED… ADD A PANEL!
            </button>
          )}
        </>
      )}

      <div className="mt-6">
        <MissionStrip
          ref={stripRef}
          selectedDay={selectedDay}
          filteredChild={filteredChild}
          travelers={railTravelers}
          stats={{ pct: dayStats.pct, lucky: dayStats.lucky }}
          luckyReveal={luckyReveal}
        />
      </div>

      {showCelebration && (
        <Celebration
          crew={filteredChild ? [filteredChild] : crew}
          onDismiss={() => setCelebrationDismissedFor(dismissKey)}
        />
      )}

      <ActivityModal
        open={activityModal.open}
        initial={activityModal.editing}
        defaultDay={selectedDay}
        crew={crew}
        onClose={() => setActivityModal({ open: false })}
        onSave={saveActivity}
        onDelete={deleteActivity}
      />
    </div>
  )
}
