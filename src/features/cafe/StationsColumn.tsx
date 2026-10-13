import type { StationId, StationsState } from '../../lib/cafe/types'
import { STATIONS, STATION_IDS, progress } from '../../lib/cafe/stations'
import { getIngredient } from '../../lib/cafe/ingredients'
import { MC, MC_BLOCKS, mcPanel } from '../../design-system'

interface Props {
  stations: StationsState
  now: number
  onTakeReady: (stationId: StationId, slot: number) => void
  className?: string
}

const RING = 44
const R = (RING - 6) / 2
const CIRC = 2 * Math.PI * R

/** Grill / toaster / fryer with a fill ring per slot. Ready slots wait forever. */
export function StationsColumn({ stations, now, onTakeReady, className = '' }: Props) {
  return (
    <div className={`flex flex-row gap-2 sm:flex-col ${className}`} role="group" aria-label="Cooking stations">
      {STATION_IDS.map((sid) => {
        const def = STATIONS[sid]
        return (
          <div key={sid} className="flex flex-col items-center gap-1 p-2" style={mcPanel({ background: MC.paperHi, padding: 8 })}>
            <span className="font-display text-xs">{def.label}</span>
            <div className="flex gap-2">
              {stations[sid].map((slot, i) => {
                const pct = progress(slot, def, now)
                const label =
                  slot.kind === 'empty'
                    ? `${def.label.toLowerCase()} slot ${i + 1}, empty`
                    : slot.kind === 'cooking'
                      ? `${def.label.toLowerCase()} slot ${i + 1}, cooking ${getIngredient(slot.id).name.toLowerCase()}`
                      : `${def.label.toLowerCase()} slot ${i + 1}, ${getIngredient(slot.id).name.toLowerCase()} ready`
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={label}
                    disabled={slot.kind === 'empty'}
                    aria-disabled={slot.kind === 'cooking' || undefined}
                    onClick={() => slot.kind === 'ready' && onTakeReady(sid, i)}
                    className="relative flex h-12 w-12 items-center justify-center"
                  >
                    <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true" className="absolute inset-0 m-auto -rotate-90">
                      <circle cx={RING / 2} cy={RING / 2} r={R} fill={slot.kind === 'empty' ? MC.paper : slot.kind === 'ready' ? MC.gold : MC.paperHi} />
                      {slot.kind !== 'empty' && (
                        <circle
                          cx={RING / 2}
                          cy={RING / 2}
                          r={R - 1}
                          fill="none"
                          stroke={slot.kind === 'ready' ? MC_BLOCKS.afternoon : MC.core}
                          strokeWidth={2}
                          strokeDasharray={CIRC}
                          strokeDashoffset={CIRC * (1 - pct)}
                          strokeLinecap="butt"
                        />
                      )}
                      <circle cx={RING / 2} cy={RING / 2} r={R} fill="none" stroke={MC.ink} strokeWidth={2} />
                    </svg>
                    <span className="relative text-xl" aria-hidden="true">
                      {slot.kind === 'empty' ? '' : getIngredient(slot.id).emoji}
                    </span>
                    {slot.kind === 'ready' && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-mc-ink font-display text-xs leading-none"
                        style={{ background: MC_BLOCKS.afternoon }}
                      >
                        ✓
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
