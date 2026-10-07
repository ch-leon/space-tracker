import { useState } from 'react'
import { MC_BLOCKS, CBBurst, CBCaption, CBCrewDot, MC, mcPanel, type CBSpriteClip } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import { CBSound } from '../../lib/audio'
import type { Activity, Child } from '../../types'

export interface StoryPanelProps {
  activity: Activity
  crew: Child[]
  isComplete: (childId: string) => boolean
  onToggle: (childId: string) => void
  /** Parent-mode only — omit to hide the edit affordance entirely. */
  onEdit?: () => void
  /** Fires on a completion tap with the face's viewport rect (strip punch). */
  onCompleteJuice?: (origin: DOMRect) => void
  /** Companion sprite per child — assignees show creatures, not faces. */
  companionFor?: (childId: string) => { idle: CBSpriteClip; celebrate?: CBSpriteClip; emoji: string }
}

export function StoryPanel({
  activity,
  crew,
  isComplete,
  onToggle,
  onEdit,
  onCompleteJuice,
  companionFor,
}: StoryPanelProps) {
  const assignedCrew = crew.filter((c) => activity.assignees.includes(c.id))
  const isEvent = activity.type === 'EVENT'
  const doneCount = assignedCrew.filter((c) => isComplete(c.id)).length
  const allDone = !isEvent && assignedCrew.length > 0 && doneCount === assignedCrew.length
  const partiallyDone = !isEvent && doneCount > 0 && !allDone
  const rot = rotationFor(activity.id, 1.5)

  const [cheers, setCheers] = useState<Record<string, number>>({})
  const toggle = (childId: string, origin?: DOMRect) => {
    if (!isComplete(childId)) {
      setCheers((c) => ({ ...c, [childId]: (c[childId] ?? 0) + 1 }))
      CBSound.play('pop')
      if (origin) onCompleteJuice?.(origin)
    } else {
      CBSound.play('unpop')
    }
    onToggle(childId)
  }

  return (
    <div
      className="cb-interactive cb-lift cb-pop relative"
      data-complete={allDone || undefined}
      style={mcPanel({
        padding: 14,
        background: allDone ? '#d8f0e0' : MC.paperHi,
        transform: `rotate(${rot}deg)`,
      })}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
          style={{ background: MC.warm, border: `2px solid ${MC.ink}` }}
        >
          {activity.icon}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title={`Edit ${activity.title}`}
              className="rounded-lg px-1.5 py-0.5 text-xs"
              style={{ border: `1px solid ${MC.ink}`, background: MC.paperHi }}
            >
              ✎
            </button>
          )}
        </div>
      </div>

      <h3 className="mt-2 font-display text-base leading-tight" style={{ color: MC.ink }}>
        {activity.title}
      </h3>
      {activity.description && (
        <p className="mt-0.5 font-body text-xs" style={{ color: MC.mute }}>
          {activity.description}
        </p>
      )}

      {partiallyDone && (
        <div className="mt-1 inline-block">
          <CBCaption color={MC_BLOCKS.morning} rot={0} style={{ fontSize: 12, padding: '2px 8px' }}>
            IN PROGRESS
          </CBCaption>
        </div>
      )}

      <div className={`mt-2 flex items-center gap-2 ${isEvent ? 'justify-start' : 'justify-end'}`}>
        {isEvent ? (
          <CBCaption color={MC.core} rot={0} style={{ color: MC.paperHi }}>
            {activity.time ?? 'TODAY'}
          </CBCaption>
        ) : (
          <div className="flex gap-1" role="group" aria-label={`Who did ${activity.title}`}>
            {assignedCrew.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={(e) => toggle(c.id, e.currentTarget.getBoundingClientRect())}
                aria-pressed={isComplete(c.id)}
                aria-label={`${c.name} did ${activity.title}`}
                className="cb-bump"
              >
                <CBCrewDot
                  child={c}
                  done={isComplete(c.id)}
                  size={44}
                  celebrateSignal={cheers[c.id] ?? 0}
                  companion={companionFor?.(c.id)}
                  ring={MC.ink}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {allDone && (
        <>
          <span className="sr-only">All done!</span>
          <div aria-hidden data-testid="quest-done-stamp" className="absolute -right-3 -top-3">
            <CBBurst size={72} fill={MC.gold} text="★" textColor={MC.ink} fontSize={36} rot={8} slap />
          </div>
        </>
      )}
    </div>
  )
}
