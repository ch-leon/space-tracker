import { MC, MC_BLOCKS, mcPanel, type CBSpriteClip } from '../../design-system'
import type { Activity, Child, TimeBlock } from '../../types'
import { StoryPanel } from './StoryPanel'

export interface ChapterStripProps {
  label: string
  timeBlock: TimeBlock
  activities: Activity[]
  crew: Child[]
  counts: { done: number; total: number }
  isComplete: (activityId: string, childId: string) => boolean
  onToggle: (activityId: string, childId: string) => void
  onEditActivity?: (activity: Activity) => void
  onCompleteJuice?: (origin: DOMRect) => void
  companionFor?: (childId: string) => { idle: CBSpriteClip; celebrate?: CBSpriteClip; emoji: string }
}

const BLOCK_COLOR: Record<TimeBlock, string> = {
  MORNING: MC_BLOCKS.morning,
  AFTERNOON: MC_BLOCKS.afternoon,
  BEDTIME: MC_BLOCKS.bedtime,
}

export function ChapterStrip({
  label,
  timeBlock,
  activities,
  crew,
  counts,
  isComplete,
  onToggle,
  onEditActivity,
  onCompleteJuice,
  companionFor,
}: ChapterStripProps) {
  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center gap-3">
        <span
          className="rounded-xl px-3 py-1.5 font-display text-xs"
          style={{ border: `2px solid ${MC.ink}`, background: BLOCK_COLOR[timeBlock], color: MC.ink }}
        >
          {label}
        </span>
        {counts.total > 0 && (
          <span className="font-display text-sm" style={{ color: MC.mute }}>
            {counts.done}/{counts.total} CLEARED
          </span>
        )}
      </div>
      {activities.length === 0 ? (
        <div className="font-body text-sm" style={mcPanel({ padding: 16, color: MC.mute })}>
          Nothing here yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {activities.map((a) => (
            <StoryPanel
              key={a.id}
              activity={a}
              crew={crew}
              isComplete={(childId) => isComplete(a.id, childId)}
              onToggle={(childId) => onToggle(a.id, childId)}
              onEdit={onEditActivity ? () => onEditActivity(a) : undefined}
              onCompleteJuice={onCompleteJuice}
              companionFor={companionFor}
            />
          ))}
        </div>
      )}
    </section>
  )
}
