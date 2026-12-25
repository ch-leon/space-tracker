import { useState } from 'react'
import { DENOMINATIONS, isExact, suggestChange, sumMoney } from '../../lib/cafe/checkout'
import { MC, mcPanel } from '../../design-system'
import { mcFill } from './cafeColors'
import type { CafeGame, GameState } from './game'
import { Pic } from './Pin'
import { Coin } from './ShiftHud'

/** Count out the price. One dot per one, so a child can count up to the number they see. */
export function TillPanel({ game, till }: { game: CafeGame; till: NonNullable<GameState['till']> }) {
  const [showWay, setShowWay] = useState(false)
  const total = sumMoney(till.picked)
  const paid = isExact(till.picked, till.price)
  return (
    <div role="group" aria-label={`Count out ${till.price}`} className="absolute inset-x-3 bottom-3 mx-auto flex max-w-md flex-col items-center gap-3 p-4" style={mcPanel({ position: 'absolute' })}>
      <div className="flex items-center gap-3">
        <Pic id={till.animal} size={64} />
        <span className="font-body text-6xl font-black leading-none text-mc-ink">{till.price}</span>
      </div>
      <div role="img" aria-label={`${total} of ${till.price}`} className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: till.price }, (_, i) => (
          <span key={i} className="h-8 w-8 rounded-full border-2 border-mc-ink" style={{ background: i < total ? MC.gold : MC.paper }} />
        ))}
      </div>
      <div className="flex justify-center gap-4">
        {DENOMINATIONS.filter((d) => d.value <= till.price).map((d) => (
          <button key={d.value} type="button" aria-label={`Coin worth ${d.value}`} disabled={paid} onClick={() => game.tapCoin(d.value)} className="rounded-full">
            <Coin value={d.value} size={76} fill={mcFill(d.color)} />
          </button>
        ))}
      </div>
      {till.swept && !paid && (
        <button type="button" aria-label="Show me a way" onClick={() => setShowWay(true)} className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-mc-ink px-4" style={{ background: MC.warm }}>
          {showWay ? suggestChange(till.price).map((v, i) => <Coin key={i} value={v} size={34} />) : <span aria-hidden className="text-2xl">💡</span>}
        </button>
      )}
    </div>
  )
}
