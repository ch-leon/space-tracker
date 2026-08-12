import { DAYS, type DayOfWeek } from '../../types'

export interface DayPickerProps {
  selected: DayOfWeek
  onSelect: (d: DayOfWeek) => void
}

export function DayPicker({ selected, onSelect }: DayPickerProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Day">
      {DAYS.map((d) => {
        const active = d === selected
        return (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(d)}
            className={[
              'shrink-0 border-2 border-cb-ink px-2.5 py-1.5 font-display text-xs',
              active ? 'bg-cb-yellow' : 'bg-cb-paper-hi cb-raise',
            ].join(' ')}
          >
            {d.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
