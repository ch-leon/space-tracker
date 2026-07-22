// Pure adventure logic — the creature.ts twin. Charges, trip state, and rewards are all
// derived; the only stored fact is the append-only adventure log. Rewards derive
// deterministically from a seed fixed at departure (repo invariant: no randomness in
// render paths — hashStr only).

import { hashStr } from './hash'
import { blockTaskCounts } from './stars'
import type { Activity, Completion, CreatureAdventure, DayOfWeek, Souvenir } from '../types'
import { TIME_BLOCKS } from '../types'

export interface AwayInterval {
  fromMs: number
  toMs: number
}

/** Structural view of a destination's reward content — keeps lib/ free of feature
 * imports (Destination from features/creature/destinations.ts satisfies it). */
export interface AdventureContent {
  stories: readonly string[]
  souvenirs: readonly Souvenir[]
}

/** Local calendar date (YYYY-MM-DD) of an ISO timestamp — matches todayIso()'s locality. */
export function localDateOf(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function returnAtIso(adventure: CreatureAdventure): string {
  return new Date(Date.parse(adventure.departedAt) + adventure.durationHours * 3_600_000).toISOString()
}

/** The creature's in-flight adventure, if any (one at a time by construction). */
export function activeTrip(adventures: CreatureAdventure[], creatureId: string, nowIso: string): CreatureAdventure | undefined {
  const now = Date.parse(nowIso)
  return adventures.find((a) => a.creatureId === creatureId && now >= Date.parse(a.departedAt) && now < Date.parse(returnAtIso(a)))
}

/**
 * charges = (blocks 100% completed today) − (departures today), floored at 0.
 * A block with zero assigned tasks never counts. Expiry at midnight falls out of the
 * derivation: both terms are computed for `date` only.
 */
export function availableCharges(
  activities: Activity[],
  completions: Completion[],
  childId: string,
  date: string,
  dayOfWeek: DayOfWeek,
  adventures: CreatureAdventure[],
  creatureId: string,
): number {
  let completedBlocks = 0
  for (const block of TIME_BLOCKS) {
    const { total, done } = blockTaskCounts(activities, completions, dayOfWeek, date, block, childId)
    if (total > 0 && done === total) completedBlocks++
  }
  const departuresToday = adventures.filter((a) => a.creatureId === creatureId && localDateOf(a.departedAt) === date).length
  return Math.max(0, completedBlocks - departuresToday)
}

/** Deterministic story pick with the creature's name slotted in. */
export function storyFor(destination: AdventureContent, seed: string, creatureName: string): string {
  const template = destination.stories[hashStr(`${seed}:story`) % destination.stories.length]
  return template.replaceAll('{name}', creatureName)
}

/** Rarity weights: common 70 / uncommon 25 / rare 5. */
const RARITY_CUTOFFS: [number, Souvenir['rarity']][] = [
  [70, 'common'],
  [95, 'uncommon'],
  [100, 'rare'],
]

/** Deterministic souvenir pick: roll rarity first, then pick within that tier. */
export function souvenirFor(destination: AdventureContent, seed: string): Souvenir {
  const roll = hashStr(`${seed}:rarity`) % 100
  const rarity = RARITY_CUTOFFS.find(([cutoff]) => roll < cutoff)![1]
  const pool = destination.souvenirs.filter((s) => s.rarity === rarity)
  return pool[hashStr(`${seed}:souvenir`) % pool.length]
}

/** All of a creature's trips as ms intervals, for the care-stat freeze. */
export function awayIntervalsFor(adventures: CreatureAdventure[], creatureId: string): AwayInterval[] {
  return adventures
    .filter((a) => a.creatureId === creatureId)
    .map((a) => ({ fromMs: Date.parse(a.departedAt), toMs: Date.parse(returnAtIso(a)) }))
}
