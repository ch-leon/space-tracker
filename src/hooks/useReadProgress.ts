// src/hooks/useReadProgress.ts
import { useCallback } from 'react'
import { usePersistentState } from '../lib/storage'
import { NEW_PROGRESS, placeAt, recordRound } from '../lib/read/mastery'
import { STAGES, type ReadProgress, type RequestResult, type Stage } from '../lib/read/types'

/** What storage holds: written by this version, an older or newer one, or corrupted. */
type Saved = Record<string, unknown>

function asRecord(value: unknown): Saved {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Saved) : {}
}

/** The history entries that are lists of round ids; anything else is dropped. */
function usableHistory(value: unknown): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(asRecord(value)).filter(
      (entry): entry is [string, string[]] => Array.isArray(entry[1]) && entry[1].every((id) => typeof id === 'string'),
    ),
  )
}

/**
 * A child's saved progress, made usable. An unknown stage (corrupt, or from a newer version)
 * starts over on letters, keeping the history; a broken history entry is dropped; an unlocked
 * count that isn't a whole number from 1 becomes 1 (groups.ts caps it at the top).
 */
function usableProgress(byChild: unknown, childId: string): ReadProgress {
  const saved = asRecord(asRecord(byChild)[childId])
  const firstTry = usableHistory(saved.firstTry)
  if (!STAGES.includes(saved.stage as Stage)) return { ...NEW_PROGRESS, firstTry }
  const unlocked = Number.isInteger(saved.unlocked) && (saved.unlocked as number) >= 1 ? (saved.unlocked as number) : 1
  return { stage: saved.stage as Stage, unlocked, firstTry }
}

/** Per-child Read & Feed progress on the usePersistentState seam (BAK-141 swaps it for Supabase). */
export function useReadProgress() {
  const [byChild, setByChild] = usePersistentState<Saved>('st_read_progress', {})

  const progressFor = useCallback((childId: string): ReadProgress => usableProgress(byChild, childId), [byChild])

  const saveRound = useCallback(
    (childId: string, results: readonly RequestResult[], roundId: string) => {
      setByChild((prev) => ({ ...asRecord(prev), [childId]: recordRound(usableProgress(prev, childId), results, roundId) }))
    },
    [setByChild],
  )

  const setStage = useCallback(
    (childId: string, stage: Stage) => {
      setByChild((prev) => ({ ...asRecord(prev), [childId]: placeAt(usableProgress(prev, childId), stage) }))
    },
    [setByChild],
  )

  return { progressFor, saveRound, setStage }
}
