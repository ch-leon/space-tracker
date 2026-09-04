import { CBCrewDot, MC, type CBSpriteClip } from '../../design-system'
import type { Child } from '../../types'

export interface CrewFilterProps {
  crew: Child[]
  filterChild: string | null
  onSelect: (id: string | null) => void
  /** Companion sprite for each child (replaces face avatars on Quests). */
  companionFor?: (childId: string) => { idle: CBSpriteClip; celebrate?: CBSpriteClip; emoji: string }
}

export function CrewFilter({ crew, filterChild, onSelect, companionFor }: CrewFilterProps) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-1" role="group" aria-label="Crew filter">
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-pressed={filterChild === null}
        className="shrink-0 rounded-xl px-3 py-1.5 font-display text-sm"
        style={{
          border: `2px solid ${MC.ink}`,
          background: filterChild === null ? MC.gold : MC.paperHi,
          color: MC.ink,
        }}
      >
        EVERYONE
      </button>
      {crew.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c.id)}
          aria-pressed={filterChild === c.id}
          aria-label={`Filter to ${c.name}`}
          className="cb-bump flex shrink-0 items-center gap-1.5"
        >
          <span
            className="block rounded-full"
            style={filterChild === c.id ? { boxShadow: `0 0 0 3px ${MC.core}` } : undefined}
          >
            <CBCrewDot child={c} size={44} companion={companionFor?.(c.id)} ring={MC.ink} />
          </span>
        </button>
      ))}
    </div>
  )
}
