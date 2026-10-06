// src/features/cafe/cafeColors.ts
import { CB } from '../../design-system'
import type { CBColorKey } from '../../lib/cafe/types'

/** Resolve a palette key from lib/cafe data to the actual CB token. */
export function cbColor(key: CBColorKey): string {
  return CB[key]
}
