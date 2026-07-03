import { useMemo, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { useViewport } from '../../hooks/useViewport'
import { dateForDayInWeek } from '../../lib/date'
import {
  blockTaskCounts,
  earnedForChildOnDay,
  isLuckyDay,
  possibleForChildOnDay,
  progressPercent,
  starGoalForDay,
} from '../../lib/stars'
import { CB, CBCaption, cbPanel } from '../../design-system'
import { DayPicker } from './DayPicker'
import { CrewFilter } from './CrewFilter'
import { ChapterStrip } from './ChapterStrip'
import { RocketRail } from './RocketRail'
import { HeroBanner } from './HeroBanner'
import { Celebration } from './Celebration'
import type { TimeBlock } from '../../types'

const BLOCKS: { block: TimeBlock; label: string }[] = [
  { block: 'MORNING', label: 'MORNING' },
  { block: 'AFTERNOON', label: 'AFTERNOON' },
  { block: 'BEDTIME', label: 'BEDTIME' },
]

export function QuestsPage() {
  const { activities, children: crew, completions, isComplete } = useFamily()
  const { selectedDay, setSelectedDay, filterChild, setFilterChild } = useAppSettings()
  const stars = useStars()
  const { phone } = useViewport()

  const date = useMemo(() => dateForDayInWeek(selectedDay), [selectedDay])

  // When a crew filter is active, the whole scoreboard (jar tally + rocket) scopes to
  // that child's own tasks — not the family aggregate — matching the "<Name>'s jar" label.
  const familyStats = stars.statsFor(selectedDay, date)
  const dayStats = filterChild
    ? (() => {
        const possible = possibleForChildOnDay(activities, filterChild, selectedDay)
        const earned = earnedForChildOnDay(activities, completions, filterChild, date, selectedDay)
        const goal = starGoalForDay(possible, date)
        return { possible, earned, goal, pct: progressPercent(earned, goal), lucky: isLuckyDay(date) }
      })()
    : familyStats

  const boardActivities = useMemo(
    () => activities.filter((a) => a.days.includes(selectedDay) && (!filterChild || a.assignees.includes(filterChild))),
    [activities, selectedDay, filterChild],
  )

  // The day's one "hero" panel — the last bedtime task, a positional rule (not tied to
  // any specific activity id) so it holds up for any user-created board.
  const bedtimeTasks = boardActivities.filter((a) => a.timeBlock === 'BEDTIME' && a.type === 'TASK')
  const heroActivityId = bedtimeTasks.at(-1)?.id

  const [celebrationDismissedFor, setCelebrationDismissedFor] = useState<string | null>(null)
  const showCelebration = dayStats.pct >= 100 && celebrationDismissedFor !== date

  const filteredChild = filterChild ? crew.find((c) => c.id === filterChild) : undefined

  return (
    <div className={phone ? '' : 'flex items-start gap-4'}>
      <div className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <DayPicker selected={selectedDay} onSelect={setSelectedDay} />
          <CrewFilter
            crew={crew}
            filterChild={filterChild}
            onSelect={setFilterChild}
            starsFor={(childId) => earnedForChildOnDay(activities, completions, childId, date, selectedDay)}
          />
        </div>

        {phone && <HeroBanner pct={dayStats.pct} earned={dayStats.earned} goal={dayStats.goal} />}

        <div className="relative overflow-hidden" style={cbPanel({ background: CB.blue, padding: 20 })}>
          <CBCaption rot={-1.5}>{filteredChild ? `${filteredChild.name.toUpperCase()}'S JAR` : "TODAY'S MISSION!"}</CBCaption>
          <p className="mt-3 font-body text-sm font-bold text-white">
            ★ {dayStats.earned} / {dayStats.goal} stars{dayStats.lucky ? ' — LUCKY DAY! ✨' : ''}
          </p>
        </div>

        {boardActivities.length === 0 ? (
          <div className="mt-6 text-center" style={cbPanel({ padding: 32, background: CB.paperHi })}>
            <p className="font-display text-2xl">A BLANK PAGE!</p>
            <p className="mt-1 font-body text-sm text-cb-mute">No quests for this day yet.</p>
          </div>
        ) : (
          BLOCKS.map(({ block, label }) => (
            <ChapterStrip
              key={block}
              label={label}
              timeBlock={block}
              activities={boardActivities.filter((a) => a.timeBlock === block)}
              crew={crew}
              counts={blockTaskCounts(activities, completions, selectedDay, date, block, filterChild ?? undefined)}
              isComplete={(activityId, childId) => isComplete(activityId, childId, date)}
              onToggle={(activityId, childId) => stars.toggleTaskCompletion(activityId, childId, selectedDay, date)}
              heroActivityId={block === 'BEDTIME' ? heroActivityId : undefined}
            />
          ))
        )}
      </div>

      {!phone && <RocketRail pct={dayStats.pct} earned={dayStats.earned} goal={dayStats.goal} />}

      {showCelebration && <Celebration onDismiss={() => setCelebrationDismissedFor(date)} />}
    </div>
  )
}
