// src/features/cafe/ShiftScreen.tsx
import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameMode, IngredientId, PlateItem, StationId, StationsState, Ticket } from '../../lib/cafe/types'
import { canAccept, isComplete } from '../../lib/cafe/rules'
import { STATION_IDS, anyCooking, emptyStations, startCooking, stationFor, takeReady, tick } from '../../lib/cafe/stations'
import { CBSound } from '../../lib/audio'
import { CB } from '../../design-system'
import { TicketCard } from './TicketCard'
import { Plate } from './Plate'
import { Tray } from './Tray'
import { StationsColumn } from './StationsColumn'
import { Celebration } from './Celebration'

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
  const [earned] = useState(0)
  const [stations, setStations] = useState<StationsState>(emptyStations)
  const [now, setNow] = useState(() => Date.now())
  const keyCounter = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  // Redraw rings while anything cooks. Progress is derived from timestamps, so a
  // backgrounded tab resumes correct; this loop only decides how often to repaint.
  useEffect(() => {
    if (!anyCooking(stations)) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      setStations((prev) => tick(prev, t))
    }, 100)
    return () => clearInterval(id)
  }, [stations])

  const ticket = tickets[index]
  const plateIds = plate.map((p) => p.id)
  const complete = isComplete(mode, ticket, plateIds)
  const busy = celebrating

  const advance = useCallback(
    (takings: number) => {
      setPlate([])
      if (index + 1 >= tickets.length) onFinish(tickets.length, takings)
      else setIndex((i) => i + 1)
    },
    [index, onFinish, tickets.length],
  )

  const placeOnPlate = useCallback(
    (id: IngredientId): boolean => {
      if (!canAccept(mode, ticket, plateIds, id)) {
        setNudge({ id, token: Date.now() })
        CBSound.play('unpop')
        after(500, () => setNudge(null))
        return false
      }
      keyCounter.current += 1
      setPlate((prev) => [...prev, { key: `k${keyCounter.current}`, id }])
      CBSound.play('pop')
      return true
    },
    [after, mode, plateIds, ticket],
  )

  const handlePick = useCallback(
    (id: IngredientId) => {
      if (busy) return
      const def = stationFor(id)
      if (!def) {
        placeOnPlate(id)
        return
      }
      const t = Date.now()
      const next = startCooking(stations, def.id, id, t)
      if (!next) {
        setNudge({ id, token: t })
        CBSound.play('unpop')
        after(500, () => setNudge(null))
        return
      }
      setNow(t)
      setStations(next)
      CBSound.play('pop')
    },
    [after, busy, placeOnPlate, stations],
  )

  // Cook-done cue: play `tick` whenever the number of ready slots goes UP (never on take).
  const readyCount = STATION_IDS.reduce((n, sid) => n + stations[sid].filter((s) => s.kind === 'ready').length, 0)
  const prevReady = useRef(0)
  useEffect(() => {
    if (readyCount > prevReady.current) CBSound.play('tick')
    prevReady.current = readyCount
  }, [readyCount])

  const handleTakeReady = useCallback(
    (stationId: StationId, slot: number) => {
      if (busy) return
      const taken = takeReady(stations, stationId, slot)
      if (!taken) return
      if (placeOnPlate(taken.id)) setStations(taken.stations)
    },
    [busy, placeOnPlate, stations],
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
    CBSound.play('tada')
    after(CELEBRATION_MS, () => {
      setCelebrating(false)
      advance(earned)
    })
  }, [advance, after, busy, complete, earned])

  return (
    <div className="relative flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onExit} aria-label="Back to the front door" className="cb-raise border-[3px] border-cb-ink bg-cb-paper-hi px-3 py-2 text-xl">
          🏠
        </button>
        <div className="flex flex-1 justify-center gap-1" aria-label={`Customer ${index + 1} of ${tickets.length}`}>
          {tickets.map((t, i) => (
            <span key={t.id} aria-hidden="true" className="h-3 w-3 rounded-full border-[2px] border-cb-ink" style={{ background: i < index ? CB.green : CB.paperHi }} />
          ))}
        </div>
        <span className="font-display text-sm" aria-label={`Tip jar: ${index} coins`}>
          🫙 {index}
        </span>
      </div>

      <TicketCard mode={mode} ticket={ticket} plate={plateIds} customerNumber={index + 1} customerTotal={tickets.length} happy={celebrating} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <StationsColumn stations={stations} now={now} onTakeReady={handleTakeReady} />
        <Plate items={plate} autoStack={mode !== 'recipe'} onRemove={handleRemove} />
      </div>

      <div className="flex items-stretch gap-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={plate.length === 0}
          aria-label="Undo: take off the top thing"
          className="cb-raise w-16 border-[3px] border-cb-ink bg-cb-paper-hi font-display text-2xl disabled:opacity-40"
        >
          ↶
        </button>
        <button
          type="button"
          onClick={handleServe}
          disabled={!complete}
          className="cb-raise flex-1 border-[3.5px] border-cb-ink py-3 font-display text-xl disabled:opacity-60"
          style={{ background: complete ? CB.green : CB.paper }}
        >
          {complete ? 'SERVE IT! 🛎️' : 'KEEP BUILDING…'}
        </button>
      </div>

      <Tray onPick={handlePick} nudge={nudge} />

      {celebrating && <Celebration face={ticket.face} customer={ticket.customer} />}
    </div>
  )
}
