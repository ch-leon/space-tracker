import { CBCrewDot, MC, type CBSpriteClip } from '../../design-system'
import type { Child } from '../../types'

export interface CrewFilterProps {
  crew: Child[]
  filterChild: string | null
  onSelect: (id: string | null) => void
  /** Companion sprite for each child (replaces face avatars on Quests). */
  companionFor?: (childId: string) => { idle: CBSpriteClip; celebrate?: CBSpriteClip; emoji: string }
  /** Each child's own spendable stars, shown under their name. Omit to hide. */
  starsFor?: (childId: string) => number
}

export function CrewFilter({ crew, filterChild, onSelect, companionFor, starsFor }: CrewFilterProps) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto p-1" role="group" aria-label="Crew filter">
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-pressed={filterChild === null}
        className="min-h-11 shrink-0 rounded-xl px-3 font-display text-sm"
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
          aria-label={starsFor ? `Filter to ${c.name}, ${starsFor(c.id)} stars` : `Filter to ${c.name}`}
          className="cb-bump flex shrink-0 flex-col items-center gap-1"
        >
          <span
            className="block rounded-full"
            style={filterChild === c.id ? { boxShadow: `0 0 0 3px ${MC.core}` } : undefined}
          >
            <CBCrewDot child={c} size={52} companion={companionFor?.(c.id)} tint={c.color} ring={MC.ink} />
          </span>
          <span className="font-body text-xs font-bold" style={{ color: MC.ink }}>
            {c.name}
          </span>
          {starsFor && (
            <span
              className="rounded-full px-2 font-body text-sm font-bold"
              style={{ background: MC.gold, border: `2px solid ${MC.ink}`, color: MC.ink }}
            >
              ★{starsFor(c.id)}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}
