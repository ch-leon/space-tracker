import { DAYS, type DayOfWeek } from '../../types'
import { MC } from '../../design-system'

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
            className="min-h-11 shrink-0 rounded-xl px-3 font-display text-xs transition-colors"
            style={{
              border: `2px solid ${MC.ink}`,
              background: active ? MC.gold : MC.paperHi,
              color: MC.ink,
              boxShadow: active ? 'none' : MC_SHADOW_SOFT,
            }}
          >
            {d.toUpperCase()}
          </button>
        )
      })}
    </div>
  )
}

const MC_SHADOW_SOFT = '0 2px 6px rgba(26, 35, 50, 0.1)'
