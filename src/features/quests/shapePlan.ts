import { hashStr } from '../../lib/hash'
import type { Activity } from '../../types'

export type PanelShape = 'standard' | 'wide' | 'tall' | 'hero'

/**
 * Deterministic panel shape for the comic mosaic — derived purely from `hashStr(id)`
 * and structural role (event vs. task, last-bedtime-task-of-the-day), never a hand-tuned
 * per-activity lookup table. A hand-tuned SHAPE_PLAN keyed by specific activity ids (as
 * the design prototype used) looks great for its own demo data but falls apart the
 * moment a real family creates their own activities — this must hold up for arbitrary
 * user-created boards, which is exactly what determinism-by-hash buys us.
 */
export function getPanelShape(activity: Activity, isLastBedtimeTask: boolean): PanelShape {
  if (isLastBedtimeTask) return 'hero' // one per day, a positional rule — not content-specific
  if (activity.type === 'EVENT') return 'tall' // "meanwhile…" panels
  const bucket = hashStr(activity.id) % 4
  return bucket === 2 ? 'wide' : 'standard' // ~25% wide, rest standard
}

/** Tailwind grid classes for a shape, on a 12-col mosaic. */
export function shapeClasses(shape: PanelShape): string {
  switch (shape) {
    case 'hero':
      return 'col-span-12 row-span-2'
    case 'wide':
      return 'col-span-12 sm:col-span-8'
    case 'tall':
      return 'col-span-12 sm:col-span-4 row-span-2'
    case 'standard':
    default:
      return 'col-span-12 sm:col-span-4'
  }
}
