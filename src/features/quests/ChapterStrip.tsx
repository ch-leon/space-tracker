import { CB, CBCaption, CB_BLOCKS, cbPanel } from '../../design-system'
import type { Activity, Child, TimeBlock } from '../../types'
import { getPanelShape } from './shapePlan'
import { StoryPanel } from './StoryPanel'

export interface ChapterStripProps {
  label: string
  timeBlock: TimeBlock
  activities: Activity[]
  crew: Child[]
  counts: { done: number; total: number }
  isComplete: (activityId: string, childId: string) => boolean
  onToggle: (activityId: string, childId: string) => void
  /** The one activity in this block that gets the big "hero" panel treatment, if any. */
  heroActivityId?: string
  /** Parent-mode only — omit to hide every panel's edit affordance. */
  onEditActivity?: (activity: Activity) => void
}

const BLOCK_COLOR: Record<TimeBlock, string> = {
  MORNING: CB_BLOCKS.morning,
  AFTERNOON: CB_BLOCKS.afternoon,
  BEDTIME: CB_BLOCKS.bedtime,
}

export function ChapterStrip({
  label,
  timeBlock,
  activities,
  crew,
  counts,
  isComplete,
  onToggle,
  heroActivityId,
  onEditActivity,
}: ChapterStripProps) {
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center gap-3">
        <CBCaption color={BLOCK_COLOR[timeBlock]} rot={-1}>
          {label}
        </CBCaption>
        {counts.total > 0 && (
          <span className="font-display text-sm text-cb-mute">
            {counts.done}/{counts.total} CLEARED
          </span>
        )}
      </div>
      {activities.length === 0 ? (
        <div className="font-body text-sm text-cb-mute" style={cbPanel({ padding: 16, background: CB.paperHi })}>
          Nothing here yet.
        </div>
      ) : (
        <div className="grid auto-rows-fr grid-cols-12 gap-3">
          {activities.map((a, i) => (
            <StoryPanel
              key={a.id}
              activity={a}
              index={i}
              shape={getPanelShape(a, a.id === heroActivityId)}
              crew={crew}
              isComplete={(childId) => isComplete(a.id, childId)}
              onToggle={(childId) => onToggle(a.id, childId)}
              onEdit={onEditActivity ? () => onEditActivity(a) : undefined}
            />
          ))}
        </div>
      )}
    </section>
  )
}
