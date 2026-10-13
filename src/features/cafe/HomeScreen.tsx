import type { GameMode } from '../../lib/cafe/types'
import { MC, MC_BLOCKS, mcPanel } from '../../design-system'

interface Props {
  isOpen: (mode: GameMode) => boolean
  onPick: (mode: GameMode) => void
}

interface ModeInfo {
  mode: GameMode
  icon: string
  name: string
  desc: string
  lockedHint: string
  fill: string
}

const MODES: readonly ModeInfo[] = [
  { mode: 'match', icon: '🍔', name: 'Match', desc: 'Build the order. Any order you like!', lockedHint: '', fill: MC.gold },
  { mode: 'recipe', icon: '🔢', name: 'Recipe', desc: 'Follow the steps, 1, 2, 3…', lockedHint: 'Finish a Match shift to open this', fill: MC_BLOCKS.afternoon },
  { mode: 'checkout', icon: '💰', name: 'Checkout', desc: 'Build it, then count out the coins.', lockedHint: 'Finish a Recipe shift to open this', fill: MC_BLOCKS.bedtime },
]

/** Home and mode select are one screen: one tap to start playing. */
export function HomeScreen({ isOpen, onPick }: Props) {
  return (
    <div className="flex flex-col items-center gap-4">
      <span
        className="rounded-xl px-3 py-1.5 font-display text-xs"
        style={{ border: `2px solid ${MC.ink}`, background: MC.gold, color: MC.ink }}
      >
        LITTLE CAFE
      </span>
      <p className="font-body text-sm font-bold text-mc-mute">A calm little cafe. No clocks, no rush.</p>

      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
        {MODES.map((m) => {
          const open = isOpen(m.mode)
          return (
            <button
              key={m.mode}
              type="button"
              onClick={() => open && onPick(m.mode)}
              aria-disabled={!open}
              aria-label={open ? `${m.name} mode. ${m.desc}` : `${m.name} mode, locked. ${m.lockedHint}`}
              className={`${open ? 'cb-lift cb-pop ' : ''}flex min-h-[120px] flex-col items-center justify-center gap-2 p-4 text-center`}
              style={mcPanel({
                background: open ? m.fill : MC.paper,
                opacity: open ? 1 : 0.75,
              })}
            >
              <span className="relative text-4xl" aria-hidden="true">{open ? m.icon : '🔒'}</span>
              <span className="relative font-display text-xl">{m.name.toUpperCase()}</span>
              <span className="relative font-body text-xs font-bold text-mc-ink">{open ? m.desc : m.lockedHint}</span>
            </button>
          )
        })}
      </div>

      <p className="font-body text-xs font-bold text-mc-mute">Five customers a shift. Everybody leaves happy.</p>
    </div>
  )
}
