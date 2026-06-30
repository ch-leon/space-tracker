import type { CSSProperties } from 'react'
import { CB, CB_BORDER, CB_SHADOW } from './tokens'

/** Base inked-panel style: paper bg, 3.5px ink border, hard offset shadow. */
export function cbPanel(extra: CSSProperties = {}): CSSProperties {
  return {
    background: CB.paperHi,
    border: CB_BORDER,
    boxShadow: CB_SHADOW,
    position: 'relative',
    ...extra,
  }
}
