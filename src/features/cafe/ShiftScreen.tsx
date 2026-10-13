// src/features/cafe/ShiftScreen.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { GameMode, IngredientId, PlateItem, StationId, Ticket } from '../../lib/cafe/types'
import { canAccept, isComplete } from '../../lib/cafe/rules'
import { stationFor } from '../../lib/cafe/stations'
import { formatMoney } from '../../lib/cafe/checkout'
import { CBSound } from '../../lib/audio'
import { MC } from '../../design-system'
import { TicketCard } from './TicketCard'
import { Plate } from './Plate'
import { Tray } from './Tray'
import { StationsColumn } from './StationsColumn'
import { useStations } from './useStations'
import { Celebration } from './Celebration'
import { CheckoutPanel } from './CheckoutPanel'

interface Props {
  mode: GameMode
  tickets: readonly Ticket[]
  onExit: () => void
  /** Called once every customer is served (and paid, in Checkout). `earned` is dollars. */
  onFinish: (served: number, earned: number) => void
}

const CELEBRATION_MS = 1600

export function ShiftScreen({ mode, tickets, onExit, onFinish }: Props) {
  const [index, setIndex] = useState(0)
  const [plate, setPlate] = useState<PlateItem[]>([])
  const [nudge, setNudge] = useState<{ id: IngredientId; token: number } | null>(null)
  const [celebrating, setCelebrating] = useState(false)
  const [earned, setEarned] = useState(0)
  const [money, setMoney] = useState(false)
  const [liveText, setLiveText] = useState('')
  // Stations keep cooking through the celebration and the money round, by design: nothing is lost.
  const { stations, now, start, take, confirmTake } = useStations()
  const keyCounter = useRef(0)
  const timers = useRef<number[]>([])
  const nudgeTimer = useRef<number | null>(null)
  const nudgeCounter = useRef(0)

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach(clearTimeout)
      if (nudgeTimer.current !== null) clearTimeout(nudgeTimer.current)
    }
  }, [])

  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const ticket = tickets[index]
  const plateIds = useMemo(() => plate.map((p) => p.id), [plate])
  const complete = isComplete(mode, ticket, plateIds)
  const busy = celebrating || money

  const nudgeTile = useCallback((id: IngredientId) => {
    nudgeCounter.current += 1
    setNudge({ id, token: nudgeCounter.current })
    CBSound.play('unpop')
    if (nudgeTimer.current !== null) clearTimeout(nudgeTimer.current)
    // Fallback only: Tray clears the nudge itself via onNudgeEnd when the shake animation ends.
    nudgeTimer.current = window.setTimeout(() => setNudge(null), 500)
  }, [])

  const handleNudgeEnd = useCallback(() => setNudge(null), [])

  const advance = useCallback(
    (takings: number) => {
      setPlate([])
      setLiveText('')
      if (index + 1 >= tickets.length) onFinish(tickets.length, takings)
      else setIndex((i) => i + 1)
    },
    [index, onFinish, tickets.length],
  )

  const placeOnPlate = useCallback(
    (id: IngredientId): boolean => {
      if (!canAccept(mode, ticket, plateIds, id)) {
        nudgeTile(id)
        return false
      }
      keyCounter.current += 1
      setPlate((prev) => [...prev, { key: `k${keyCounter.current}`, id }])
      CBSound.play('pop')
      return true
    },
    [mode, nudgeTile, plateIds, ticket],
  )

  const handlePick = useCallback(
    (id: IngredientId) => {
      if (busy) return
      if (!stationFor(id)) placeOnPlate(id)
      else if (!start(id)) nudgeTile(id)
    },
    [busy, nudgeTile, placeOnPlate, start],
  )

  const handleTakeReady = useCallback(
    (stationId: StationId, slot: number) => {
      if (busy) return
      const item = take(stationId, slot)
      if (!item) return
      // Always clear the slot. If the plate refuses the item (Recipe mode, wrong step) placeOnPlate has
      // already wobbled its tray tile and played unpop, so the item simply goes back to the tray (which
      // is infinite, nothing is lost). A refused item must never keep occupying a station: a one-slot
      // toaster shared by both buns would otherwise soft-lock Recipe mode.
      placeOnPlate(item)
      confirmTake(stationId, slot)
    },
    [busy, confirmTake, placeOnPlate, take],
  )

  const handleRemove = useCallback((key: string) => {
    if (busy) return
    setPlate((prev) => prev.filter((item) => item.key !== key))
  }, [busy])

  const handleUndo = useCallback(() => {
    if (busy) return
    setPlate((prev) => prev.slice(0, -1))
  }, [busy])

  const handleServe = useCallback(() => {
    if (!complete || busy) return
    setCelebrating(true)
    setLiveText(`${ticket.customer} is happy with their order.`)
    CBSound.play('tada')
    after(CELEBRATION_MS, () => {
      setCelebrating(false)
      if (mode === 'checkout') {
        setMoney(true)
        return
      }
      advance(earned)
    })
  }, [advance, after, busy, complete, earned, mode, ticket.customer])

  const handlePaid = useCallback(() => {
    const takings = earned + ticket.price
    setEarned(takings)
    setMoney(false)
    advance(takings)
    // After advance(), which clears the live text; this announces the payment for the customer just served.
    setLiveText(`${ticket.customer} paid ${formatMoney(ticket.price)}. Thank you!`)
  }, [advance, earned, ticket.customer, ticket.price])

  return (
    <div className="relative">
      {/* Everything under the celebration / money round is unreachable by keyboard and AT while it is up. React 18 has no `inert` prop typing or boolean support, so set the attribute directly. */}
      {/* React 18 renders inert only as a string attribute ('' = present); React 19 accepts a boolean — revisit on upgrade. */}
      <div className="flex flex-col gap-3" {...(busy ? { inert: '' } : {})}>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onExit} aria-label="Back to the front door" className="cb-raise rounded-xl border-2 border-mc-ink bg-mc-paper-hi px-3 py-2 text-xl">
            🏠
          </button>
          <div className="flex flex-1 justify-center gap-1" role="img" aria-label={`Customer ${index + 1} of ${tickets.length}`}>
            {tickets.map((t, i) => (
              <span key={t.id} aria-hidden="true" className="h-3 w-3 rounded-full border-2 border-mc-ink" style={{ background: i < index ? MC.gold : MC.paperHi }} />
            ))}
          </div>
          <span className="font-display text-sm" role="img" aria-label={mode === 'checkout' ? `Tip jar: ${formatMoney(earned)}` : `Tip jar: ${index} ${index === 1 ? 'coin' : 'coins'}`}>
            🫙 {mode === 'checkout' ? formatMoney(earned) : index}
          </span>
        </div>

        <TicketCard mode={mode} ticket={ticket} plate={plateIds} customerNumber={index + 1} customerTotal={tickets.length} happy={celebrating} />

        <div className="flex flex-col gap-3 sm:flex-row">
          <StationsColumn stations={stations} now={now} onTakeReady={handleTakeReady} className="order-2 sm:order-1" />
          <Plate items={plate} autoStack={mode !== 'recipe'} onRemove={handleRemove} className="order-1 sm:order-2" />
        </div>

        <div className="flex items-stretch gap-3">
          <button
            type="button"
            onClick={handleUndo}
            disabled={plate.length === 0}
            aria-label="Undo: take off the top thing"
            className="cb-raise w-16 rounded-xl border-2 border-mc-ink bg-mc-paper-hi font-display text-2xl disabled:opacity-40"
          >
            ↶
          </button>
          <button
            type="button"
            onClick={handleServe}
            disabled={!complete}
            className="cb-raise flex-1 rounded-xl border-2 border-mc-ink py-3 font-display text-xl disabled:opacity-60"
            style={{ background: complete ? MC.gold : MC.paper }}
          >
            {complete ? 'SERVE IT! 🛎️' : 'KEEP BUILDING…'}
          </button>
        </div>

        <Tray onPick={handlePick} nudge={nudge} onNudgeEnd={handleNudgeEnd} />
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {liveText}
      </span>

      {celebrating && <Celebration face={ticket.face} />}
      {money && <CheckoutPanel ticket={ticket} onPaid={handlePaid} />}
    </div>
  )
}
