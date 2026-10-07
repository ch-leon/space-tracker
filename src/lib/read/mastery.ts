// src/lib/read/mastery.ts
import { STAGES, type ReadProgress, type RequestResult, type Stage } from './types'
import { groupsFor, newestGroup } from './groups'

/** Right on the first try in this many different rounds = known. */
export const KNOWN_AFTER = 3
/** Share of the newest group that must be known to unlock the next one (rounded up). */
export const UNLOCK_RATIO = 0.8

export const NEW_PROGRESS: ReadProgress = { stage: 'sounds', unlocked: 1, firstTry: {} }

export function isKnown(p: ReadProgress, itemId: string): boolean {
  return (p.firstTry[itemId]?.length ?? 0) >= KNOWN_AFTER
}

export function knownCount(p: ReadProgress, stage: Stage = p.stage): number {
  return groupsFor(stage)
    .flat()
    .filter((id) => isKnown(p, id)).length
}

/** Unlock groups (and then stages) while the newest group is at least 80% known. */
export function advance(p: ReadProgress): ReadProgress {
  let next = p
  for (;;) {
    const newest = newestGroup(next)
    const known = newest.filter((id) => isKnown(next, id)).length
    if (known < Math.ceil(newest.length * UNLOCK_RATIO)) return next
    if (next.unlocked < groupsFor(next.stage).length) {
      next = { ...next, unlocked: next.unlocked + 1 }
      continue
    }
    const stageIndex = STAGES.indexOf(next.stage)
    if (stageIndex === STAGES.length - 1) return next // sentences is the ceiling
    next = { ...next, stage: STAGES[stageIndex + 1], unlocked: 1 }
  }
}

/** Fold one completed round into progress. Each round counts once per item. */
export function recordRound(p: ReadProgress, results: readonly RequestResult[], roundId: string): ReadProgress {
  const firstTry = { ...p.firstTry }
  for (const r of results) {
    if (!r.firstTry) continue
    const rounds = firstTry[r.itemId] ?? []
    if (rounds.includes(roundId) || rounds.length >= KNOWN_AFTER) continue
    firstTry[r.itemId] = [...rounds, roundId]
  }
  return advance({ ...p, firstTry })
}

/**
 * Parent placement: start a stage from its first group. The history of that stage and every
 * later one is cleared, so the placement sticks: a child moved back to letters isn't sent on
 * again by what they knew before. Earlier stages keep their history.
 */
export function placeAt(p: ReadProgress, stage: Stage): ReadProgress {
  const cleared = new Set(STAGES.slice(STAGES.indexOf(stage)).flatMap((s) => groupsFor(s).flat()))
  const firstTry = Object.fromEntries(Object.entries(p.firstTry).filter(([itemId]) => !cleared.has(itemId)))
  return { ...p, stage, unlocked: 1, firstTry }
}
