// src/features/cafe/useStations.ts
import { useCallback, useEffect, useRef, useState } from 'react'
import type { IngredientId, StationId, StationsState } from '../../lib/cafe/types'
import { STATIONS, STATION_IDS, anyCooking, emptyStations, startCooking, stationFor, takeReady, tick } from '../../lib/cafe/stations'
import { CBSound } from '../../lib/audio'

const REPAINT_MS = 100

/** Time the earliest cooking slot finishes, or null when nothing is cooking. */
function nextDoneAt(stations: StationsState): number | null {
  let earliest: number | null = null
  for (const sid of STATION_IDS) {
    for (const slot of stations[sid]) {
      if (slot.kind !== 'cooking') continue
      const done = slot.startedAt + STATIONS[sid].cookMs
      if (earliest === null || done < earliest) earliest = done
    }
  }
  return earliest
}

/**
 * Station state + clock + cues. Promotion cooking -> ready is one timeout aimed at the
 * earliest finish time; `now` only drives ring repaints while something cooks.
 */
export function useStations() {
  const [stations, setStations] = useState<StationsState>(emptyStations)
  const [now, setNow] = useState(() => Date.now())
  const stationsRef = useRef(stations)

  useEffect(() => {
    stationsRef.current = stations
  }, [stations])

  const cooking = anyCooking(stations)

  // Promote finished slots exactly when the earliest one is done.
  useEffect(() => {
    const done = nextDoneAt(stations)
    if (done === null) return
    const id = window.setTimeout(() => {
      setStations((prev) => tick(prev, Date.now()))
    }, Math.max(0, done - Date.now()))
    return () => clearTimeout(id)
  }, [stations])

  // Repaint the rings while anything cooks.
  useEffect(() => {
    if (!cooking) return
    const id = window.setInterval(() => setNow(Date.now()), REPAINT_MS)
    return () => clearInterval(id)
  }, [cooking])

  // Cook-done cue: play `tick` whenever the number of ready slots goes UP (never on take).
  const readyCount = STATION_IDS.reduce((n, sid) => n + stations[sid].filter((s) => s.kind === 'ready').length, 0)
  const prevReady = useRef(0)
  useEffect(() => {
    if (readyCount > prevReady.current) CBSound.play('tick')
    prevReady.current = readyCount
  }, [readyCount])

  /** Put `id` on its station. False = not cookable or station full (caller nudges). */
  const start = useCallback((id: IngredientId): boolean => {
    const def = stationFor(id)
    if (!def) return false
    const t = Date.now()
    const next = startCooking(stationsRef.current, def.id, id, t)
    if (!next) return false
    stationsRef.current = next
    setStations((prev) => startCooking(prev, def.id, id, t) ?? prev)
    setNow(t)
    CBSound.play('pop')
    return true
  }, [])

  /** Peek the ready item WITHOUT removing it. */
  const take = useCallback((stationId: StationId, slot: number): IngredientId | null => {
    const current = stationsRef.current[stationId][slot]
    return current?.kind === 'ready' ? current.id : null
  }, [])

  /** Remove a ready item once the plate has accepted it. */
  const confirmTake = useCallback((stationId: StationId, slot: number): void => {
    const taken = takeReady(stationsRef.current, stationId, slot)
    if (taken) stationsRef.current = taken.stations
    setStations((prev) => takeReady(prev, stationId, slot)?.stations ?? prev)
  }, [])

  return { stations, now, start, take, confirmTake }
}
