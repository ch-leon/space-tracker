// src/features/cafe/StationsColumn.tsx
import type { StationId, StationsState } from '../../lib/cafe/types'
import { STATIONS, STATION_IDS, progress } from '../../lib/cafe/stations'
import { getIngredient } from '../../lib/cafe/ingredients'
import { CB, cbPanel } from '../../design-system'

interface Props {
  stations: StationsState
  now: number
  onTakeReady: (stationId: StationId, slot: number) => void
}

const RING = 44
const R = (RING - 6) / 2
const CIRC = 2 * Math.PI * R

/** Grill / toaster / fryer with a fill ring per slot. Ready slots wait forever. */
export function StationsColumn({ stations, now, onTakeReady }: Props) {
  return (
    <div className="flex flex-row gap-2 sm:flex-col" role="group" aria-label="Cooking stations">
      {STATION_IDS.map((sid) => {
        const def = STATIONS[sid]
        return (
          <div key={sid} className="flex flex-col items-center gap-1 p-2" style={cbPanel({ background: CB.paperHi, padding: 8 })}>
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
                    onClick={() => slot.kind === 'ready' && onTakeReady(sid, i)}
                    className={`relative flex h-12 w-12 items-center justify-center ${slot.kind === 'ready' ? 'cb-bump animate-[cb-slap_0.3s]' : ''}`}
                  >
                    <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true" className="absolute inset-0 m-auto -rotate-90">
                      <circle cx={RING / 2} cy={RING / 2} r={R} fill={slot.kind === 'empty' ? CB.paper : CB.paperHi} stroke={CB.ink} strokeWidth={3.5} />
                      {slot.kind !== 'empty' && (
                        <circle
                          cx={RING / 2}
                          cy={RING / 2}
                          r={R}
                          fill="none"
                          stroke={slot.kind === 'ready' ? CB.green : CB.orange}
                          strokeWidth={5}
                          strokeDasharray={CIRC}
                          strokeDashoffset={CIRC * (1 - pct)}
                          strokeLinecap="butt"
                        />
                      )}
                    </svg>
                    <span className="relative text-xl" aria-hidden="true">
                      {slot.kind === 'empty' ? '' : getIngredient(slot.id).emoji}
                    </span>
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
