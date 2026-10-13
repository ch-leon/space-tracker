import { MC, MC_BLOCKS } from '../../design-system'
import type { CafeColorKey } from '../../lib/cafe/types'

const FILLS: Record<CafeColorKey, string> = {
  ink: MC.ink,
  paper: MC.paper,
  paperHi: MC.paperHi,
  mute: MC.mute,
  gold: MC.gold,
  core: MC.core,
  night: MC.night,
  warm: MC.warm,
  morning: MC_BLOCKS.morning,
  afternoon: MC_BLOCKS.afternoon,
  bedtime: MC_BLOCKS.bedtime,
}

/** Resolve a palette key from lib/cafe data to the MC token. */
export function mcFill(key: CafeColorKey): string {
  return FILLS[key]
}
