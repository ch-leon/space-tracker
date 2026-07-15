import { CB, CBBurst, CBCaption, CBCrewDot, cbPanel } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import type { Activity, Child } from '../../types'
import { shapeClasses, type PanelShape } from './shapePlan'

export interface StoryPanelProps {
  activity: Activity
  shape: PanelShape
  index: number
  crew: Child[]
  isComplete: (childId: string) => boolean
  onToggle: (childId: string) => void
  /** Parent-mode only — omit to hide the edit affordance entirely. */
  onEdit?: () => void
}

export function StoryPanel({ activity, shape, index, crew, isComplete, onToggle, onEdit }: StoryPanelProps) {
  const assignedCrew = crew.filter((c) => activity.assignees.includes(c.id))
  const isEvent = activity.type === 'EVENT'
  const doneCount = assignedCrew.filter((c) => isComplete(c.id)).length
  const allDone = !isEvent && assignedCrew.length > 0 && doneCount === assignedCrew.length
  const partiallyDone = !isEvent && doneCount > 0 && !allDone
  const rot = rotationFor(activity.id, 1.5)

  return (
    <div
      className={`cb-interactive cb-lift cb-pop relative ${shapeClasses(shape)}`}
      style={cbPanel({ padding: 14, background: CB.paperHi, transform: `rotate(${rot}deg)` })}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
          style={{ background: CB.paper, border: `2.5px solid ${CB.ink}` }}
        >
          {activity.icon}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <span className="border-2 border-cb-ink bg-cb-paper px-1.5 py-0.5 font-display text-xs">#{index + 1}</span>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={`Edit ${activity.title}`}
              className="border-2 border-cb-ink bg-cb-paper-hi px-1 py-0.5 text-xs"
            >
              ✎
            </button>
          )}
        </div>
      </div>

      <h3 className={`mt-2 font-display leading-tight ${shape === 'hero' ? 'text-2xl' : 'text-base'}`}>{activity.title}</h3>
      {activity.description && <p className="mt-0.5 font-body text-xs text-cb-mute">{activity.description}</p>}

      {partiallyDone && (
        <div className="mt-1 inline-block">
          <CBCaption color={CB.orange} rot={0} style={{ fontSize: 12, padding: '2px 8px' }}>
            IN PROGRESS
          </CBCaption>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-2">
        {isEvent ? (
          <CBCaption color={CB.blue} rot={0} style={{ color: CB.paperHi }}>
            {activity.time ?? 'TODAY'}
          </CBCaption>
        ) : (
          <CBBurst size={44} fill={CB.yellow} text={`+${activity.stars}`} textColor={CB.ink} rot={-6} />
        )}

        {!isEvent && (
          <div className="flex gap-1" role="group" aria-label={`Who did ${activity.title}`}>
            {assignedCrew.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onToggle(c.id)}
                aria-pressed={isComplete(c.id)}
                className="cb-bump"
              >
                <CBCrewDot child={c} done={isComplete(c.id)} size={44} />
              </button>
            ))}
          </div>
        )}
      </div>

      {allDone && (
        <>
          <span className="sr-only">All done!</span>
          <div aria-hidden className="absolute -right-3 -top-3">
            <CBBurst
              size={shape === 'hero' ? 88 : 60}
              fill={CB.red}
              text={shape === 'hero' ? 'KA-\nPOW!' : 'DONE!'}
              fontSize={shape === 'hero' ? 20 : undefined}
              rot={8}
              slap
            />
          </div>
        </>
      )}
    </div>
  )
}
