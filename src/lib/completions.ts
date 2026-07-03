import type { Completion } from '../types'

/**
 * Pure toggle over a completion list — adds or removes the (activity, child, date)
 * triple. Shared by `FamilyContext.toggleCompletion` and `useStars` (which needs to
 * simulate the post-toggle state synchronously, before React re-renders) so the two
 * can never disagree on what "toggled" means.
 */
export function toggleCompletionIn(
  completions: Completion[],
  activityId: string,
  childId: string,
  date: string,
): Completion[] {
  const idx = completions.findIndex((c) => c.activityId === activityId && c.childId === childId && c.date === date)
  if (idx >= 0) return completions.filter((_, i) => i !== idx)
  return [...completions, { activityId, childId, date }]
}
