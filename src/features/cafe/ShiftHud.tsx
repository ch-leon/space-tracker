import { FOODS, SHIFT_LENGTH, getFood, sayOrder } from '../../lib/cafe/menu'
import { MC, mcPanel } from '../../design-system'
import { COOK_MS, type CafeGame, type GameState, type SeatState } from './game'
import { Arrow, Pic, Pin } from './Pin'

interface Props {
  game: CafeGame
  state: GameState
  hint: string | null
}

const SHAKE = { animation: 'cb-shake 0.45s' }

/** The buttons that ride on the room: one per food, one per customer. */
export function ShiftHud({ game, state, hint }: Props) {
  const { nudge } = state
  return (
    <>
      {FOODS.map((food) => {
        const cooking = state.cooking[food.id]
        const key = `station-${food.id}`
        return (
          <Pin key={food.id} name={key}>
            <button
              key={nudge.key === key ? nudge.n : 0}
              type="button"
              aria-label={cooking === 'cooking' ? `${food.word}, cooking` : cooking === 'ready' ? `${food.word}, ready` : food.word}
              onClick={() => void game.tapStation(food.id)}
              className="cafe-hot absolute -left-[clamp(27px,4.6vmin,44px)] -top-10 h-24 w-[clamp(54px,9.2vmin,88px)] rounded-xl"
              style={nudge.key === key ? SHAKE : undefined}
            >
              {cooking && (
                <svg aria-hidden viewBox="0 0 36 36" className="absolute left-1/2 top-0 h-9 w-9 -translate-x-1/2">
                  <circle cx="18" cy="18" r="14" className="fill-mc-paper-hi stroke-mc-ink" strokeWidth="2" />
                  {cooking === 'ready' ? (
                    <path d="M11 19l5 5 9-11" fill="none" className="stroke-mc-ink" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <circle
                      cx="18"
                      cy="18"
                      r="10"
                      fill="none"
                      pathLength={100}
                      className="cafe-ring stroke-mc-gold"
                      strokeWidth="7"
                      strokeDasharray="100"
                      style={{ animationDuration: `${COOK_MS}ms` }}
                    />
                  )}
                </svg>
              )}
              {hint === key && <Arrow />}
            </button>
          </Pin>
        )
      })}
      {state.seats.map((seat, i) =>
        seat.customer && seat.stage !== 'coming' && seat.stage !== 'leaving' ? (
          <Pin key={i} name={`seat-${i}`}>
            <SeatButton
              seat={seat}
              hinted={hint === `seat-${i}`}
              nudgeN={nudge.key === `seat-${i}` ? nudge.n : 0}
              onTap={() => void game.tapSeat(i)}
            />
          </Pin>
        ) : null,
      )}
    </>
  )
}

function SeatButton({ seat, hinted, nudgeN, onTap }: { seat: SeatState; hinted: boolean; nudgeN: number; onTap: () => void }) {
  const { customer, given, stage } = seat
  if (!customer) return null
  const left = customer.order.filter((_, i) => !given[i])
  const label =
    stage === 'paying' ? `${customer.animal} wants to pay` : stage === 'eating' ? `${customer.animal} is eating` : `${customer.animal} wants ${sayOrder(left)}`
  return (
    <button key={nudgeN} type="button" aria-label={label} onClick={onTap} className="cafe-hot absolute flex w-max flex-col items-center" style={{ transform: 'translate(-50%, calc(-100% + 84px))' }}>
      <span className="relative flex min-h-14 items-center gap-1 px-2 pb-2 pt-1" style={{ ...mcPanel({ borderRadius: 18 }), ...(nudgeN ? SHAKE : {}), visibility: stage === 'eating' ? 'hidden' : 'visible' }}>
        {stage === 'paying' ? (
          <Coin value={null} size={44} />
        ) : (
          customer.order.map((item, i) => (
            <span key={i} className="relative flex flex-col items-center" style={{ opacity: given[i] ? 0.35 : 1 }}>
              <Pic id={item.food} size={48} />
              <span className="font-body text-sm font-extrabold leading-tight text-mc-ink">{getFood(item.food).word}</span>
            </span>
          ))
        )}
        <span aria-hidden className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-mc-ink bg-mc-paper-hi" />
        {hinted && <Arrow />}
      </span>
      {/* Room to tap the animal itself, not just the bubble. */}
      <span aria-hidden className="h-[84px] w-20" />
    </button>
  )
}

export function Coin({ value, size, fill = MC.gold }: { value: number | null; size: number; fill?: string }) {
  return (
    <span
      className="flex items-center justify-center rounded-full border-2 border-mc-ink font-body font-black text-mc-ink"
      style={{ width: size, height: size, background: fill, fontSize: size * 0.5, boxShadow: `inset 0 0 0 ${Math.round(size * 0.08)}px ${MC.paperHi}66` }}
    >
      {value}
    </span>
  )
}

export function Progress({ served }: { served: GameState['served'] }) {
  return (
    <div role="img" aria-label={`${served.length} of ${SHIFT_LENGTH} customers fed`} className="flex gap-1">
      {Array.from({ length: SHIFT_LENGTH }, (_, i) => (
        <span key={i} className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-mc-ink" style={{ background: served[i] ? MC.gold : `${MC.mute}aa` }}>
          {served[i] && <Pic id={served[i]} size={36} />}
        </span>
      ))}
    </div>
  )
}
