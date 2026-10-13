import { useCallback, useEffect, useState } from 'react'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { computeStats, type CreatureStats } from '../lib/creature'
import { activeTrip, awayIntervalsFor, returnAtIso } from '../lib/adventure'
import type { CareAction, Creature, CreatureAdventure, CreatureCareEvent } from '../types'

/** How often on-screen stats/countdowns re-derive while the page is open. */
const TICK_MS = 30_000

/**
 * Creature ownership + care log + adventure log, on the usePersistentState seam
 * (BAK-141 swaps this for Supabase). Star spending is deliberately NOT here — pages
 * compose useStars().canAfford with StarLedgerContext's addCareSpend and logCare,
 * mirroring how ShopPage buys rewards.
 */
export function useCreature() {
  const [creatures, setCreatures] = usePersistentState<Creature[]>('st_creatures', [])
  const [careEvents, setCareEvents] = usePersistentState<CreatureCareEvent[]>('st_creature_care', [])
  const [adventures, setAdventures] = usePersistentState<CreatureAdventure[]>('st_creature_adventures', [])
  // UI state, not economy: which return-postcards the child has already opened.
  const [seenPostcards, setSeenPostcards] = usePersistentState<string[]>('st_creature_postcards_seen', [])
  const [nowIso, setNowIso] = useState(() => new Date().toISOString())

  useEffect(() => {
    const id = setInterval(() => setNowIso(new Date().toISOString()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  const creatureFor = useCallback((childId: string): Creature | undefined => creatures.find((c) => c.childId === childId), [creatures])

  /** One creature per child in v1 — a second adopt for the same child is a no-op. */
  const adopt = useCallback(
    (childId: string, speciesKey: string, name: string) => {
      setCreatures((prev) => {
        if (prev.some((c) => c.childId === childId)) return prev
        return [...prev, { id: newId('creature'), childId, speciesKey, name, createdAt: new Date().toISOString() }]
      })
    },
    [setCreatures],
  )

  /** Append a care event (restores its stat by construction — stats derive from events). */
  const logCare = useCallback(
    (creatureId: string, action: CareAction) => {
      const at = new Date().toISOString()
      setCareEvents((prev) => [...prev, { id: newId('care'), creatureId, action, at }])
      setNowIso(at) // reflect the restored stat immediately, not at the next tick
    },
    [setCareEvents],
  )

  /** Send the creature to a destination. No-op if a trip is already in flight —
   * charge availability AND destination content are the PAGE's concern (it has
   * activities/completions and the destinations catalog); the hook just stores what
   * it's told, keeping hooks/ free of a dependency on features/. */
  const depart = useCallback(
    (creatureId: string, destinationKey: string, durationHours: number) => {
      const at = new Date().toISOString()
      setAdventures((prev) => {
        if (activeTrip(prev, creatureId, at)) return prev
        return [...prev, { id: newId('adventure'), creatureId, destinationKey, departedAt: at, durationHours, seed: newId('seed') }]
      })
      setNowIso(at)
    },
    [setAdventures],
  )

  const activeTripFor = useCallback(
    (creature: Creature): CreatureAdventure | undefined => activeTrip(adventures, creature.id, nowIso),
    [adventures, nowIso],
  )

  /** Most recent finished trip whose postcard hasn't been opened yet. */
  const pendingPostcardFor = useCallback(
    (creature: Creature): CreatureAdventure | undefined => {
      const now = Date.parse(nowIso)
      return adventures
        .filter((a) => a.creatureId === creature.id && Date.parse(returnAtIso(a)) <= now && !seenPostcards.includes(a.id))
        .sort((a, b) => Date.parse(b.departedAt) - Date.parse(a.departedAt))[0]
    },
    [adventures, seenPostcards, nowIso],
  )

  const markPostcardSeen = useCallback(
    (adventureId: string) => {
      setSeenPostcards((prev) => (prev.includes(adventureId) ? prev : [...prev, adventureId]))
    },
    [setSeenPostcards],
  )

  const statsFor = useCallback(
    (creature: Creature): CreatureStats => computeStats(creature, careEvents, nowIso, awayIntervalsFor(adventures, creature.id)),
    [careEvents, adventures, nowIso],
  )

  return { creatureFor, adopt, logCare, statsFor, depart, activeTripFor, pendingPostcardFor, markPostcardSeen, adventures, nowIso }
}
