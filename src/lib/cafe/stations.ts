// src/lib/cafe/stations.ts
import type { IngredientId, SlotState, StationDef, StationId, StationsState } from './types'
import { getIngredient } from './ingredients'

/**
 * Cooking stations. Everything here is pure and takes `now` as a parameter so tests
 * use a fixed clock and the UI derives progress from timestamps (a backgrounded tab
 * resumes correct). Nothing ever burns: a ready slot waits forever.
 */
export const STATIONS: Record<StationId, StationDef> = {
  grill: { id: 'grill', label: 'GRILL', accepts: ['patty'], cookMs: 3000, slots: 2 },
  toaster: { id: 'toaster', label: 'TOASTER', accepts: ['bun-bottom', 'bun-top'], cookMs: 2000, slots: 1 },
  fryer: { id: 'fryer', label: 'FRYER', accepts: ['chips'], cookMs: 4000, slots: 1 },
}

export const STATION_IDS: StationId[] = ['grill', 'toaster', 'fryer']

export function stationFor(id: IngredientId): StationDef | undefined {
  const sid = getIngredient(id).station
  return sid ? STATIONS[sid] : undefined
}

export function emptyStations(): StationsState {
  return {
    grill: Array.from({ length: STATIONS.grill.slots }, () => ({ kind: 'empty' as const })),
    toaster: Array.from({ length: STATIONS.toaster.slots }, () => ({ kind: 'empty' as const })),
    fryer: Array.from({ length: STATIONS.fryer.slots }, () => ({ kind: 'empty' as const })),
  }
}

/** Put `id` on `stationId` at time `now`. Null when the station is full or won't take it. */
export function startCooking(stations: StationsState, stationId: StationId, id: IngredientId, now: number): StationsState | null {
  const def = STATIONS[stationId]
  if (!def.accepts.includes(id)) return null
  const slots = stations[stationId]
  const free = slots.findIndex((s) => s.kind === 'empty')
  if (free === -1) return null
  const next = slots.slice()
  next[free] = { kind: 'cooking', id, startedAt: now }
  return { ...stations, [stationId]: next }
}

/** Promote any cooking slot whose time is up. Returns the same reference if nothing changed. */
export function tick(stations: StationsState, now: number): StationsState {
  let changed = false
  const out = { ...stations }
  for (const sid of STATION_IDS) {
    const def = STATIONS[sid]
    const slots = stations[sid]
    let nextSlots: SlotState[] | null = null
    slots.forEach((slot, i) => {
      if (slot.kind === 'cooking' && now - slot.startedAt >= def.cookMs) {
        if (!nextSlots) nextSlots = slots.slice()
        nextSlots[i] = { kind: 'ready', id: slot.id }
      }
    })
    if (nextSlots) {
      out[sid] = nextSlots
      changed = true
    }
  }
  return changed ? out : stations
}

/** Take a ready item off a slot. Null if the slot is empty or still cooking. */
export function takeReady(stations: StationsState, stationId: StationId, slot: number): { stations: StationsState; id: IngredientId } | null {
  const current = stations[stationId][slot]
  if (!current || current.kind !== 'ready') return null
  const next = stations[stationId].slice()
  next[slot] = { kind: 'empty' }
  return { stations: { ...stations, [stationId]: next }, id: current.id }
}

/** 0..1 fill for the cook ring. */
export function progress(slot: SlotState, def: StationDef, now: number): number {
  if (slot.kind === 'empty') return 0
  if (slot.kind === 'ready') return 1
  return Math.min(1, Math.max(0, (now - slot.startedAt) / def.cookMs))
}

export function anyCooking(stations: StationsState): boolean {
  return STATION_IDS.some((sid) => stations[sid].some((s) => s.kind === 'cooking'))
}
