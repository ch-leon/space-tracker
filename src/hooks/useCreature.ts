import { useCallback, useContext, useEffect, useState } from 'react'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { computeStats, type CreatureStats } from '../lib/creature'
import { activeTrip, awayIntervalsFor, returnAtIso } from '../lib/adventure'
import type { CareAction, Creature, CreatureAdventure, CreatureCareEvent } from '../types'
import { AuthContext } from '../contexts/AuthContext'
import { requireSupabase } from '../lib/supabase'
import {
  creatureAdventureToRow,
  creatureCareEventToRow,
  creatureToRow,
  mapCreature,
  mapCreatureAdventure,
  mapCreatureCareEvent,
  type CreatureAdventureRow,
  type CreatureCareEventRow,
  type CreaturePostcardSeenRow,
  type CreatureRow,
} from '../lib/db/mappers'

/** How often on-screen stats/countdowns re-derive while the page is open. */
const TICK_MS = 30_000

function useCreaturePersistence(familyId: string | null) {
  const [localCreatures, setLocalCreatures] = usePersistentState<Creature[]>('st_creatures', [])
  const [localCareEvents, setLocalCareEvents] = usePersistentState<CreatureCareEvent[]>('st_creature_care', [])
  const [localAdventures, setLocalAdventures] = usePersistentState<CreatureAdventure[]>('st_creature_adventures', [])
  const [localSeenPostcards, setLocalSeenPostcards] = usePersistentState<string[]>('st_creature_postcards_seen', [])

  const [remoteCreatures, setRemoteCreatures] = useState<Creature[]>([])
  const [remoteCareEvents, setRemoteCareEvents] = useState<CreatureCareEvent[]>([])
  const [remoteAdventures, setRemoteAdventures] = useState<CreatureAdventure[]>([])
  const [remoteSeenPostcards, setRemoteSeenPostcards] = useState<string[]>([])

  const client = familyId ? requireSupabase() : null

  const reload = useCallback(async () => {
    if (!client || !familyId) return
    const [creatureRes, careRes, advRes, seenRes] = await Promise.all([
      client.from('creature').select('*').eq('family_id', familyId),
      client.from('creature_care_event').select('*').eq('family_id', familyId),
      client.from('creature_adventure').select('*').eq('family_id', familyId),
      client.from('creature_postcard_seen').select('*').eq('family_id', familyId),
    ])
    if (creatureRes.error) throw creatureRes.error
    if (careRes.error) throw careRes.error
    if (advRes.error) throw advRes.error
    if (seenRes.error) throw seenRes.error
    setRemoteCreatures(((creatureRes.data ?? []) as CreatureRow[]).map(mapCreature))
    setRemoteCareEvents(((careRes.data ?? []) as CreatureCareEventRow[]).map(mapCreatureCareEvent))
    setRemoteAdventures(((advRes.data ?? []) as CreatureAdventureRow[]).map(mapCreatureAdventure))
    setRemoteSeenPostcards(((seenRes.data ?? []) as CreaturePostcardSeenRow[]).map((r) => r.adventure_id))
  }, [client, familyId])

  const safeReload = useCallback(() => {
    void reload().catch((err) => console.error('creature reload failed', err))
  }, [reload])

  useEffect(() => {
    if (!familyId || !client) return
    safeReload()
    const channel = client
      .channel(`creature-${familyId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'creature', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'creature_care_event', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'creature_adventure', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'creature_postcard_seen', filter: `family_id=eq.${familyId}` },
        () => {
          safeReload()
        },
      )
      .subscribe()
    return () => {
      void client.removeChannel(channel)
    }
  }, [client, familyId, safeReload])

  if (familyId) {
    return {
      creatures: remoteCreatures,
      setCreatures: setRemoteCreatures,
      careEvents: remoteCareEvents,
      setCareEvents: setRemoteCareEvents,
      adventures: remoteAdventures,
      setAdventures: setRemoteAdventures,
      seenPostcards: remoteSeenPostcards,
      setSeenPostcards: setRemoteSeenPostcards,
      familyId,
      reload: safeReload,
    }
  }

  return {
    creatures: localCreatures,
    setCreatures: setLocalCreatures,
    careEvents: localCareEvents,
    setCareEvents: setLocalCareEvents,
    adventures: localAdventures,
    setAdventures: setLocalAdventures,
    seenPostcards: localSeenPostcards,
    setSeenPostcards: setLocalSeenPostcards,
    familyId: null as string | null,
    reload: async () => {},
  }
}

/**
 * Creature ownership + care log + adventure log, on the usePersistentState seam
 * (BAK-141 swaps this for Supabase). Star spending is deliberately NOT here — pages
 * compose useStars().walletBalance with StarLedgerContext's addCareSpend and logCare,
 * mirroring how ShopPage buys rewards.
 */
export function useCreature() {
  const auth = useContext(AuthContext)
  const familyId = auth?.mode === 'supabase' && auth.family ? auth.family.id : null
  const {
    creatures,
    setCreatures,
    careEvents,
    setCareEvents,
    adventures,
    setAdventures,
    seenPostcards,
    setSeenPostcards,
    reload,
  } = useCreaturePersistence(familyId)

  const client = familyId ? requireSupabase() : null
  const [nowIso, setNowIso] = useState(() => new Date().toISOString())

  useEffect(() => {
    const id = setInterval(() => setNowIso(new Date().toISOString()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  const creatureFor = useCallback(
    (childId: string): Creature | undefined => creatures.find((c) => c.childId === childId),
    [creatures],
  )

  /** One creature per child in v1 — a second adopt for the same child is a no-op. */
  const adopt = useCallback(
    (childId: string, speciesKey: string, name: string) => {
      setCreatures((prev) => {
        if (prev.some((c) => c.childId === childId)) return prev
        const creature: Creature = {
          id: newId(),
          childId,
          speciesKey,
          name,
          createdAt: new Date().toISOString(),
        }
        if (client && familyId) {
          void client
            .from('creature')
            .insert(creatureToRow(familyId, creature))
            .then(({ error }) => {
              if (error) {
                console.error(error)
                reload()
              }
            })
        }
        return [...prev, creature]
      })
    },
    [client, familyId, reload, setCreatures],
  )

  /** Append a care event (restores its stat by construction — stats derive from events). */
  const logCare = useCallback(
    (creatureId: string, action: CareAction) => {
      const at = new Date().toISOString()
      const event: CreatureCareEvent = { id: newId(), creatureId, action, at }
      setCareEvents((prev) => [...prev, event])
      setNowIso(at) // reflect the restored stat immediately, not at the next tick
      if (client && familyId) {
        void client
          .from('creature_care_event')
          .insert(creatureCareEventToRow(familyId, event))
          .then(({ error }) => {
            if (error) {
              console.error(error)
              reload()
            }
          })
      }
    },
    [client, familyId, reload, setCareEvents],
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
        const adventure: CreatureAdventure = {
          id: newId(),
          creatureId,
          destinationKey,
          departedAt: at,
          durationHours,
          seed: newId(),
        }
        if (client && familyId) {
          void client
            .from('creature_adventure')
            .insert(creatureAdventureToRow(familyId, adventure))
            .then(({ error }) => {
              if (error) {
              console.error(error)
              reload()
            }
          })
        }
        return [...prev, adventure]
      })
      setNowIso(at)
    },
    [client, familyId, reload, setAdventures],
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
      if (client && familyId) {
        void client
          .from('creature_postcard_seen')
          .insert({ family_id: familyId, adventure_id: adventureId })
          .then(({ error }) => {
            if (error) {
            console.error(error)
            reload()
          }
        })
      }
    },
    [client, familyId, reload, setSeenPostcards],
  )

  const statsFor = useCallback(
    (creature: Creature): CreatureStats => computeStats(creature, careEvents, nowIso, awayIntervalsFor(adventures, creature.id)),
    [careEvents, adventures, nowIso],
  )

  return { creatureFor, adopt, logCare, statsFor, depart, activeTripFor, pendingPostcardFor, markPostcardSeen, adventures, nowIso }
}
