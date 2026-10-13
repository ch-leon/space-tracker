// src/features/cafe/CheckoutPanel.tsx
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ticket } from '../../lib/cafe/types'
import { DENOMINATIONS, formatMoney, getDenomination, isExact, shouldSoftReset, suggestChange, sumMoney } from '../../lib/cafe/checkout'
import { CBSound } from '../../lib/audio'
import { MC, mcPanel } from '../../design-system'
import { Celebration } from './Celebration'
import { mcFill } from './cafeColors'

interface Props {
  ticket: Ticket
  onPaid: () => void
}

interface PickedMoney {
  key: string
  value: number
}

const SWEEP_MS = 700
const PAID_MS = 1600

/**
 * The money round. Only ever runs after a correct serve, so nothing here can take the
 * burger away. Over the price isn't a fail: wobble, whoosh, start again.
 */
export function CheckoutPanel({ ticket, onPaid }: Props) {
  const [picked, setPicked] = useState<PickedMoney[]>([])
  const [sweeping, setSweeping] = useState(false)
  const [sweptOnce, setSweptOnce] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [paid, setPaid] = useState(false)
  const keyCounter = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const values = picked.map((p) => p.value)
  const total = sumMoney(values)
  const exact = isExact(values, ticket.price)

  const add = useCallback(
    (value: number) => {
      if (sweeping || paid) return
      keyCounter.current += 1
      const next = [...picked, { key: `m${keyCounter.current}`, value }]
      setPicked(next)
      if (shouldSoftReset(next.map((p) => p.value), ticket.price)) {
        CBSound.play('whoosh')
        setSweeping(true)
        after(SWEEP_MS, () => {
          setPicked([])
          setSweeping(false)
          setSweptOnce(true)
        })
        return
      }
      CBSound.play('coin')
    },
    [after, paid, picked, sweeping, ticket.price],
  )

  const remove = useCallback(
    (key: string) => {
      if (sweeping || paid) return
      setPicked((prev) => prev.filter((item) => item.key !== key))
      CBSound.play('unpop')
    },
    [paid, sweeping],
  )

  const pay = useCallback(() => {
    if (!exact || paid) return
    setPaid(true)
    CBSound.play('tada')
    after(PAID_MS, onPaid)
  }, [after, exact, onPaid, paid])

  /** A piece of play money. `ghost` pieces are decorative (the hint pile), never interactive. */
  const money = (value: number, key: string, label: string, onClick?: () => void, ghost = false) => {
    const den = getDenomination(value)
    const shape = den.kind === 'coin' ? 'h-14 w-14 rounded-full' : 'h-12 w-20 rounded-xl'
    const common = `flex items-center justify-center border-2 border-mc-ink font-display text-lg ${shape}`
    const style = { background: mcFill(den.color) }
    if (ghost) {
      return (
        <span key={key} aria-hidden="true" className={`${common} opacity-40`} style={style}>
          {den.label}
        </span>
      )
    }
    return (
      <button key={key} type="button" onClick={onClick} aria-label={label} className={`cb-raise ${common}`} style={style}>
        {den.label}
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-3" style={mcPanel({ position: 'absolute', inset: 0, zIndex: 10, padding: 12, background: MC.paper, overflowY: 'auto' })}>
      <div className="flex items-start gap-3">
        <span className="text-4xl" aria-hidden="true">{ticket.face}</span>
        <div className="font-body font-bold" style={mcPanel({ flex: 1, background: MC.paperHi, padding: '8px 12px' })}>
          <b>{ticket.customer}</b> is paying…
        </div>
        <div
          role="img"
          aria-label={`The order costs ${ticket.price} dollars`}
          className="flex h-16 min-w-16 items-center justify-center rounded-xl border-2 border-mc-ink px-2 font-display text-sm"
          style={{ background: MC.gold, color: MC.ink }}
        >
          {formatMoney(ticket.price)}
        </div>
      </div>

      <div
        className={`flex min-h-[96px] flex-wrap items-center justify-center gap-2 ${sweeping ? 'animate-[cb-shake_0.5s]' : ''}`}
        style={mcPanel({ background: MC.paperHi, padding: 8 })}
      >
        {picked.length === 0 && !sweeping && <p className="font-body text-sm font-bold text-mc-mute">Tap money below to make {formatMoney(ticket.price)} 👇</p>}
        {picked.map((item) => money(item.value, item.key, `Take back the ${getDenomination(item.value).label}`, () => remove(item.key)))}
      </div>

      <p className="text-center font-display text-lg" aria-live="polite">
        {sweeping ? 'WHOOPS, A BIT TOO MUCH — STARTING AGAIN!' : `YOU HAVE ${formatMoney(total)}${exact ? ' — EXACTLY RIGHT!' : ''}`}
      </p>

      {sweptOnce && !paid && (
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={() => setShowHint((v) => !v)} className="cb-raise min-h-12 rounded-xl border-2 border-mc-ink bg-mc-gold px-3 py-1 font-display">
            {showHint ? 'THANKS! 👍' : 'SHOW ME A WAY 💡'}
          </button>
          {showHint && (
            <span
              data-testid="cafe-hint-pile"
              role="img"
              aria-label={`Try ${suggestChange(ticket.price).map(formatMoney).join(' and ')}`}
              className="flex gap-2"
            >
              {suggestChange(ticket.price).map((value, i) => money(value, `g${i}`, '', undefined, true))}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Play money">
        {DENOMINATIONS.map((den) => money(den.value, `t${den.value}`, `Add a ${den.label} ${den.kind}`, () => add(den.value)))}
      </div>

      <button
        type="button"
        onClick={pay}
        disabled={!exact || paid}
        className="cb-raise rounded-xl border-2 border-mc-ink py-3 font-display text-xl disabled:opacity-60"
        style={{ background: exact ? MC.gold : MC.paper }}
      >
        {exact ? `PAY ${formatMoney(ticket.price)} 💰` : 'KEEP COUNTING…'}
      </button>

      {paid && <Celebration face={ticket.face} text={'EXACTLY\nRIGHT!'} note={`${formatMoney(ticket.price)} — thank you!`} />}
    </div>
  )
}
