import { useEffect, useMemo, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { dateForDayInWeek } from '../../lib/date'
import { LANDING_BEAT_MS } from '../../lib/journey'
import { blockTaskCounts } from '../../lib/stars'
import { CB, CBFlyStar, cbPanel } from '../../design-system'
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

export function QuestsPage() {
  const { activities, children: crew, completions, isComplete, saveActivity, deleteActivity } = useFamily()
  const { selectedDay, setSelectedDay, filterChild, setFilterChild, parentMode } = useAppSettings()
  const stars = useStars()

  const [activityModal, setActivityModal] = useState<{ open: boolean; editing?: Activity }>({ open: false })

  const date = useMemo(() => dateForDayInWeek(selectedDay), [selectedDay])

  // When a crew filter is active, the whole scoreboard (jar tally + rocket) scopes to
  // that child's own tasks + bonus stars — not the family aggregate — matching the
  // "<Name>'s jar" label. `statsFor`'s optional childId does this scoping for us.
  const dayStats = stars.statsFor(selectedDay, date, filterChild ?? undefined)

  const boardActivities = useMemo(
    () => activities.filter((a) => a.days.includes(selectedDay) && (!filterChild || a.assignees.includes(filterChild))),
    [activities, selectedDay, filterChild],
  )

  const [celebrationDismissedFor, setCelebrationDismissedFor] = useState<string | null>(null)
  const [landingReady, setLandingReady] = useState(false)
  const dismissKey = `${date}:${filterChild ?? 'all'}`
  const showCelebration = landingReady && celebrationDismissedFor !== dismissKey

  const filteredChild = filterChild ? crew.find((c) => c.id === filterChild) : undefined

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
  const stripRef = useRef<HTMLElement>(null)
  const flyerSeq = useRef(0)
  const [flyers, setFlyers] = useState<{ id: number; from: { x: number; y: number }; to: { x: number; y: number } }[]>(
    [],
  )

  const onCompleteJuice = (origin: DOMRect) => {
    const dest = stripRef.current?.getBoundingClientRect()
    const from = { x: origin.left + origin.width / 2, y: origin.top + origin.height / 2 }
    const to = dest
      ? { x: dest.left + dest.width * 0.55, y: dest.top + dest.height * 0.58 }
      : { x: from.x, y: from.y - 80 }
    flyerSeq.current += 1
    setFlyers((f) => [...f, { id: flyerSeq.current, from, to }])
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <DayPicker selected={selectedDay} onSelect={setSelectedDay} />
        <CrewFilter
          crew={crew}
          filterChild={filterChild}
          onSelect={setFilterChild}
          starsFor={(childId) => stars.statsFor(selectedDay, date, childId).earned}
        />
      </div>

      <MissionStrip
        ref={stripRef}
        selectedDay={selectedDay}
        filteredChild={filteredChild}
        crew={crew}
        stats={dayStats}
      />

      {boardActivities.length === 0 ? (
        <div className="mt-6 text-center" style={cbPanel({ padding: 32, background: CB.paperHi })}>
          <p className="font-display text-2xl">A BLANK PAGE!</p>
          <p className="mt-1 font-body text-sm text-cb-mute">No quests for this day yet.</p>
          {parentMode && (
            <button
              type="button"
              onClick={() => setActivityModal({ open: true, editing: undefined })}
              className="mt-3 border-[3px] border-cb-ink bg-cb-yellow px-4 py-2 font-display"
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
              crew={crew}
              counts={blockTaskCounts(activities, completions, selectedDay, date, block, filterChild ?? undefined)}
              isComplete={(activityId, childId) => isComplete(activityId, childId, date)}
              onToggle={(activityId, childId) => stars.toggleTaskCompletion(activityId, childId, selectedDay, date)}
              onEditActivity={parentMode ? (a) => setActivityModal({ open: true, editing: a }) : undefined}
              onCompleteJuice={onCompleteJuice}
            />
          ))}
          {parentMode && (
            <button
              type="button"
              onClick={() => setActivityModal({ open: true, editing: undefined })}
              className="mt-6 w-full border-[3px] border-dashed border-cb-ink py-3 font-display text-cb-mute"
            >
              TO BE CONTINUED… ADD A PANEL!
            </button>
          )}
        </>
      )}

      {flyers.map((f) => (
        <CBFlyStar
          key={f.id}
          from={f.from}
          to={f.to}
          onDone={() => setFlyers((cur) => cur.filter((x) => x.id !== f.id))}
        />
      ))}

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
