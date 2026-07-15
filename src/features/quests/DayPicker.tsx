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
              'shrink-0 border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm',
              active
                ? '-translate-y-0.5 bg-cb-yellow shadow-[3px_3px_0_0_var(--color-cb-ink)]'
                : 'bg-cb-paper-hi cb-raise',
            ].join(' ')}
          >
            {d.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}
