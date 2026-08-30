import type { CSSProperties } from 'react'
import { MC, MC_BORDER, MC_SHADOW } from './tokens'

/** Soft parchment panel for Mechanical Companions Quests chrome. */
export function mcPanel(extra: CSSProperties = {}): CSSProperties {
  return {
    background: MC.paperHi,
    border: MC_BORDER,
    boxShadow: MC_SHADOW,
    borderRadius: 16,
    position: 'relative',
    ...extra,
  }
}
