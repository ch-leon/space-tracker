import { useNavigate } from 'react-router-dom'
import type { Child } from '../../types'
import type { GameMode } from '../../lib/cafe/types'
import { CBCrewDot, MC, MC_BLOCKS, mcPanel } from '../../design-system'
import { Pic } from './Pin'
import { Coin } from './ShiftHud'
import { CHEFS, type ChefId } from './world/layout'

const LEVELS: readonly { mode: GameMode; name: string; fill: string }[] = [
  { mode: 'match', name: 'Serve the food', fill: MC_BLOCKS.afternoon },
  { mode: 'recipe', name: 'Build the burgers', fill: MC_BLOCKS.morning },
  { mode: 'checkout', name: 'Count the coins', fill: MC_BLOCKS.bedtime },
]

interface Props {
  crew: readonly Child[]
  playerId: string | null
  onPlayer: (id: string) => void
  chef: ChefId
  onChef: (id: ChefId) => void
  isOpen: (mode: GameMode) => boolean
  onStart: (mode: GameMode) => void
}

export function HomeHud({ crew, playerId, onPlayer, chef, onChef, isOpen, onStart }: Props) {
  const navigate = useNavigate()
  const newest = [...LEVELS].reverse().find((l) => isOpen(l.mode))?.mode
  return (
    <>
      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
        <RoundButton label="Leave the cafe" onClick={() => navigate('/quests')}>
          🚪
        </RoundButton>
        <div role="group" aria-label="Player" className="flex gap-2">
          {crew.map((c) => (
            <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={playerId === c.id} onClick={() => onPlayer(c.id)} className="flex h-12 w-12 items-center justify-center rounded-full">
              <CBCrewDot child={c} size={44} ring={playerId === c.id ? MC.gold : undefined} />
            </button>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-3 mx-auto flex max-w-lg flex-col gap-3 p-3" style={mcPanel({ position: 'absolute' })}>
        <div role="group" aria-label="Choose your chef" className="flex justify-between overflow-x-auto">
          {CHEFS.map((id, i) => (
            <button
              key={id}
              type="button"
              aria-label={`Chef ${i + 1}`}
              aria-pressed={chef === id}
              onClick={() => onChef(id)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2"
              style={{ background: chef === id ? MC.gold : MC.warm, borderColor: chef === id ? MC.ink : 'transparent' }}
            >
              <Pic id={id} size={42} />
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {LEVELS.map(({ mode, name, fill }) => {
            const open = isOpen(mode)
            return (
              <button
                key={mode}
                type="button"
                aria-label={open ? name : `${name}, locked. Finish the one before it first.`}
                aria-disabled={!open}
                onClick={() => open && onStart(mode)}
                className={`relative flex h-28 items-center justify-center rounded-xl border-2 border-mc-ink ${mode === newest ? 'cafe-invite' : ''}`}
                style={{ background: open ? fill : MC.warm }}
              >
                <span style={{ opacity: open ? 1 : 0.3 }}>
                  {mode === 'checkout' ? <Coin value={5} size={64} /> : <Pic id={mode === 'match' ? 'donut' : 'burger'} size={88} />}
                </span>
                <span aria-hidden className="absolute bottom-1 right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-mc-ink bg-mc-paper-hi text-base">
                  {open ? '▶' : '🔒'}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

export function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-mc-ink bg-mc-paper-hi text-2xl">
      <span aria-hidden>{children}</span>
    </button>
  )
}
