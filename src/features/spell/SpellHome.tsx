import { Link, Outlet } from 'react-router-dom'
import { mcPanel } from '../../design-system'
import { HearCard } from './HearCard'

const GAMES = [
  { path: '/spell/rocket', icon: '🚀', name: 'SPACE SPELL', hint: 'Build the word', says: 'Space Spell. Build the word to fuel the rocket.' },
  { path: '/spell/machine', icon: '⚙️', name: 'WORD MACHINE', hint: 'Swap a letter', says: 'Word Machine. Swap a letter to make a new word.' },
  { path: '/spell/tricky', icon: '👾', name: 'TRICKY WORDS', hint: 'Look, hide, spell', says: 'Tricky Words. Look at the word, hide it, then spell it.' },
]

/** The Spell tab: pick a spelling game. */
export function SpellHome() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-6">
      <h1 className="font-display text-sm text-mc-ink">PICK A GAME</h1>
      <div className="flex flex-wrap justify-center gap-5">
        {GAMES.map((game) => (
          <HearCard key={game.path} name={game.name} says={game.says}>
            <Link
              to={game.path}
              className="flex w-64 touch-manipulation flex-col items-center gap-4 p-6"
              style={mcPanel()}
            >
              <span aria-hidden className="text-8xl leading-none">
                {game.icon}
              </span>
              <span className="font-display text-xs text-mc-ink">{game.name}</span>
              <span className="font-body text-lg font-bold text-mc-ink">{game.hint}</span>
            </Link>
          </HearCard>
        ))}
      </div>
    </div>
  )
}

/** Wraps each spelling game with a way back to the picker. */
export function SpellGameLayout() {
  return (
    <div>
      <Link
        to="/spell"
        className="mb-3 inline-flex min-h-16 touch-manipulation items-center px-5 font-display text-xs text-mc-ink"
        style={mcPanel()}
      >
        ◀ GAMES
      </Link>
      <Outlet />
    </div>
  )
}
