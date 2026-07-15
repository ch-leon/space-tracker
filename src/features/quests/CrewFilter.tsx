import { CBCrewDot } from '../../design-system'
import type { Child } from '../../types'

export interface CrewFilterProps {
  crew: Child[]
  filterChild: string | null
  onSelect: (id: string | null) => void
  starsFor: (childId: string) => number
}

export function CrewFilter({ crew, filterChild, onSelect, starsFor }: CrewFilterProps) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-1" role="group" aria-label="Crew filter">
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-pressed={filterChild === null}
        className={[
          'shrink-0 border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm',
          filterChild === null ? 'bg-cb-yellow' : 'bg-cb-paper-hi cb-raise',
        ].join(' ')}
      >
        EVERYONE
      </button>
      {crew.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c.id)}
          aria-pressed={filterChild === c.id}
          aria-label={`Filter to ${c.name}, ${starsFor(c.id)} stars`}
          className="cb-bump flex shrink-0 items-center gap-1.5"
        >
          <span
            className="block rounded-full"
            style={filterChild === c.id ? { boxShadow: `0 0 0 3px ${c.color}` } : undefined}
          >
            <CBCrewDot child={c} size={44} />
          </span>
          <span className="font-body text-xs font-bold">★{starsFor(c.id)}</span>
        </button>
      ))}
    </div>
  )
}
