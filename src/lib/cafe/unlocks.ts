// src/lib/cafe/unlocks.ts
import type { GameMode } from './types'

/** childId → modes opened beyond Match. Match is implicit and always open. */
export type UnlockRecord = Record<string, GameMode[]>

const NEXT: Partial<Record<GameMode, GameMode>> = { match: 'recipe', recipe: 'checkout' }

export function isUnlocked(rec: UnlockRecord, childId: string, mode: GameMode): boolean {
  if (mode === 'match') return true
  return (rec[childId] ?? []).includes(mode)
}

/** The mode this shift would open for the child, or null if none / already open. */
export function newlyUnlocked(rec: UnlockRecord, childId: string, finished: GameMode): GameMode | null {
  const next = NEXT[finished]
  if (!next) return null
  return isUnlocked(rec, childId, next) ? null : next
}

/** Finishing a shift opens the next mode along. Never re-locks. Returns a new record. */
export function unlockAfterShift(rec: UnlockRecord, childId: string, finished: GameMode): UnlockRecord {
  const opened = newlyUnlocked(rec, childId, finished)
  if (!opened) return rec
  return { ...rec, [childId]: [...(rec[childId] ?? []), opened] }
}
