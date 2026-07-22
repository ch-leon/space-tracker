import { CB, CBDialog, CBDots, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { DESTINATIONS, type Destination } from './destinations'

interface DestinationPickerProps {
  open: boolean
  creatureName: string
  onClose: () => void
  onPick: (destination: Destination) => void
}

/** Comic-panel destination cards. Durations are shown in kid terms. */
export function DestinationPicker({ open, creatureName, onClose, onPick }: DestinationPickerProps) {
  return (
    <CBDialog
      open={open}
      label={`Where should ${creatureName} go?`}
      onClose={onClose}
      panelClassName="my-8 w-full max-w-2xl"
      panelStyle={cbPanel({ padding: 24, background: CB.paperHi })}
    >
      {(close) => (
        <div>
          <h2 className="mb-4 font-display text-3xl uppercase text-cb-ink">
            WHERE SHOULD <span className="text-cb-red">{creatureName}</span> GO?
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DESTINATIONS.map((d) => {
              const rot = ((hashStr(d.key) % 100) / 100 - 0.5) * 2
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => {
                    onPick(d)
                    close()
                  }}
                  className="relative flex items-center gap-3 p-4 text-left cb-lift"
                  style={{ ...cbPanel(), transform: `rotate(${rot}deg)` }}
                >
                  <div className="absolute inset-0 overflow-hidden">
                    <CBDots color={d.color} size={12} opacity={0.14} />
                  </div>
                  <span className="relative text-4xl">{d.emoji}</span>
                  <span className="relative">
                    <span className="block font-display text-xl uppercase text-cb-ink">{d.name}</span>
                    <span className="block font-body text-xs font-bold text-cb-mute">
                      back in about {d.durationHours} {d.durationHours === 1 ? 'hour' : 'hours'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </CBDialog>
  )
}
