import { LAYERS } from '../../lib/cafe/menu'
import { MC, mcPanel } from '../../design-system'
import type { CafeGame, GameState } from './game'
import { Arrow, Pic, Pin } from './Pin'

interface Props {
  game: CafeGame
  state: GameState
  bench: NonNullable<GameState['bench']>
  hint: string | null
}

/** Building a burger: the picture card, and a button over each plate of layers. */
export function BenchHud({ game, state, bench, hint }: Props) {
  const { nudge, mode } = state
  const recipe = mode === 'recipe'
  const isDone = (at: number) => (recipe ? at < bench.stack.length : bench.stack.includes(bench.recipe[at]))
  return (
    <>
      <div
        role="img"
        aria-label={`Burger picture, bottom to top: ${bench.recipe.map((id) => LAYERS.find((l) => l.id === id)?.word).join(', ')}`}
        className="absolute left-3 top-[76px] flex flex-col-reverse items-center p-2"
        style={mcPanel({ position: 'absolute' })}
      >
        {bench.recipe.map((id, i) => {
          const next = recipe && i === bench.stack.length
          return (
            <span
              key={id}
              className="flex items-center rounded-lg px-1"
              style={{ height: 'clamp(38px, 7vh, 58px)', background: next ? MC.gold : 'transparent', opacity: isDone(i) ? 0.35 : 1 }}
            >
              {recipe && <span className="w-5 text-center font-body text-lg font-black text-mc-ink">{i + 1}</span>}
              <Pic id={id} size={54} />
            </span>
          )
        })}
      </div>
      {LAYERS.map(({ id, word }) => {
        const key = `layer-${id}`
        return (
          <Pin key={id} name={key}>
            <button
              key={nudge.key === key ? nudge.n : 0}
              type="button"
              aria-label={word}
              onClick={() => void game.tapLayer(id)}
              className="cafe-hot absolute -left-14 -top-14 flex h-32 w-28 items-end justify-center rounded-xl"
              style={nudge.key === key ? { animation: 'cb-shake 0.45s' } : undefined}
            >
              <span className="rounded-full border-2 border-mc-ink bg-mc-paper-hi px-2 font-body text-base font-extrabold leading-tight text-mc-ink">{word}</span>
              {hint === key && <Arrow />}
            </button>
          </Pin>
        )
      })}
    </>
  )
}
