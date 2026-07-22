// Pure creature-care economy. The stars.ts twin: no React, no persistence — stats are
// always derived from the append-only care-event log, never stored.

import type { CareAction, Creature, CreatureCareEvent } from '../types'

export type CreatureStatKey = 'hunger' | 'cleanliness' | 'energy'

export interface CreatureStats {
  hunger: number
  cleanliness: number
  energy: number
}

export type CreatureMood = 'happy' | 'hungry' | 'dirty' | 'tired'

/** Star cost per care action (flat, v1). */
export const CARE_COSTS: Record<CareAction, number> = { feed: 2, clean: 2, train: 3 }

/** Which stat each action restores to full. */
export const STAT_FOR_ACTION: Record<CareAction, CreatureStatKey> = {
  feed: 'hunger',
  clean: 'cleanliness',
  train: 'energy',
}

/** Hours for a stat to fall 100 → 0 untouched. Staggered so needs don't empty in lockstep. */
export const DECAY_HOURS: Record<CreatureStatKey, number> = {
  hunger: 24,
  cleanliness: 36,
  energy: 48,
}

/** Below this a stat drags the creature's mood down. */
export const LOW_STAT_THRESHOLD = 30

export const STAT_MAX = 100

export interface AwayInterval {
  fromMs: number
  toMs: number
}

/** Total hours of [fromIso, toIso] covered by away intervals (clipped to the window). */
function awayHoursBetween(fromMs: number, toMs: number, away: AwayInterval[]): number {
  let ms = 0
  for (const interval of away) {
    const overlap = Math.min(toMs, interval.toMs) - Math.max(fromMs, interval.fromMs)
    if (overlap > 0) ms += overlap
  }
  return ms / 3_600_000
}

/** Linear decay from 100 at `lastCaredAtIso` to 0 after `decayHours`, clamped both ends.
 * Time spent on an adventure (awayIntervals) does not count — stats freeze mid-trip. */
export function computeStat(lastCaredAtIso: string, nowIso: string, decayHours: number, awayIntervals: AwayInterval[] = []): number {
  const fromMs = Date.parse(lastCaredAtIso)
  const toMs = Date.parse(nowIso)
  const hoursSince = (toMs - fromMs) / 3_600_000 - awayHoursBetween(fromMs, toMs, awayIntervals)
  const value = STAT_MAX - (STAT_MAX / decayHours) * hoursSince
  return Math.max(0, Math.min(STAT_MAX, value))
}

/** All three stats, derived from the most recent matching care event (or createdAt). */
export function computeStats(
  creature: Creature,
  events: CreatureCareEvent[],
  nowIso: string,
  awayIntervals: AwayInterval[] = [],
): CreatureStats {
  const lastFor = (action: CareAction): string => {
    let last = creature.createdAt
    for (const e of events) {
      if (e.creatureId === creature.id && e.action === action && Date.parse(e.at) > Date.parse(last)) last = e.at
    }
    return last
  }
  return {
    hunger: computeStat(lastFor('feed'), nowIso, DECAY_HOURS.hunger, awayIntervals),
    cleanliness: computeStat(lastFor('clean'), nowIso, DECAY_HOURS.cleanliness, awayIntervals),
    energy: computeStat(lastFor('train'), nowIso, DECAY_HOURS.energy, awayIntervals),
  }
}

/** Mood = worst low stat, ties broken hunger > cleanliness > energy; happy otherwise. */
export function moodFor(stats: CreatureStats): CreatureMood {
  const low: [CreatureMood, number][] = []
  if (stats.hunger <= LOW_STAT_THRESHOLD) low.push(['hungry', stats.hunger])
  if (stats.cleanliness <= LOW_STAT_THRESHOLD) low.push(['dirty', stats.cleanliness])
  if (stats.energy <= LOW_STAT_THRESHOLD) low.push(['tired', stats.energy])
  if (low.length === 0) return 'happy'
  let worst = low[0]
  for (const candidate of low.slice(1)) {
    if (candidate[1] < worst[1]) worst = candidate
  }
  return worst[0]
}
