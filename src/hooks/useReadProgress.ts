// src/hooks/useReadProgress.ts
import { useCallback } from 'react'
import { usePersistentState } from '../lib/storage'
import { NEW_PROGRESS, placeAt, recordRound } from '../lib/read/mastery'
import type { ReadProgress, RequestResult, Stage } from '../lib/read/types'

/** Per-child Read & Feed progress on the usePersistentState seam (BAK-141 swaps it for Supabase). */
export function useReadProgress() {
  const [byChild, setByChild] = usePersistentState<Record<string, ReadProgress>>('st_read_progress', {})

  const progressFor = useCallback((childId: string): ReadProgress => byChild[childId] ?? NEW_PROGRESS, [byChild])

  const saveRound = useCallback(
    (childId: string, results: readonly RequestResult[], roundId: string) => {
      setByChild((prev) => ({ ...prev, [childId]: recordRound(prev[childId] ?? NEW_PROGRESS, results, roundId) }))
    },
    [setByChild],
  )

  const setStage = useCallback(
    (childId: string, stage: Stage) => {
      setByChild((prev) => ({ ...prev, [childId]: placeAt(prev[childId] ?? NEW_PROGRESS, stage) }))
    },
    [setByChild],
  )

  return { progressFor, saveRound, setStage }
}
