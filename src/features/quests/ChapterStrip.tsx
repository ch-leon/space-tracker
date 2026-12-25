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
  /** This is the part of the day it is right now. */
  now?: boolean
  /** The day has not come yet, so nothing can be ticked. */
  locked?: boolean
}

const BLOCK_COLOR: Record<TimeBlock, string> = {
  MORNING: MC_BLOCKS.morning,
  AFTERNOON: MC_BLOCKS.afternoon,
  BEDTIME: MC_BLOCKS.bedtime,
}

const BLOCK_ICON: Record<TimeBlock, string> = { MORNING: '☀️', AFTERNOON: '🌤️', BEDTIME: '🌙' }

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
  now = false,
  locked = false,
}: ChapterStripProps) {
  return (
    <section
      className="mt-6 rounded-xl"
      data-now={now || undefined}
      style={now ? { background: MC.warm, boxShadow: `0 0 0 10px ${MC.warm}, 0 0 0 13px ${MC.gold}` } : undefined}
    >
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span
          className="whitespace-nowrap rounded-xl px-3 py-1.5 font-display text-xs"
          style={{ border: `2px solid ${MC.ink}`, background: BLOCK_COLOR[timeBlock], color: MC.ink }}
        >
          <span aria-hidden className="mr-2 text-base">
            {BLOCK_ICON[timeBlock]}
          </span>
          <span>{label}</span>
        </span>
        {now && (
          <span
            className="rounded-xl px-3 py-1.5 font-display text-xs"
            style={{ border: `2px solid ${MC.ink}`, background: MC.gold, color: MC.ink }}
          >
            NOW
          </span>
        )}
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              locked={locked}
            />
          ))}
        </div>
      )}
    </section>
  )
}
