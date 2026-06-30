import type { CSSProperties, ReactNode } from 'react'
import { CB } from './tokens'

export interface CBCaptionProps {
  children: ReactNode
  color?: string
  rot?: number
  style?: CSSProperties
}

/** Caption tab (yellow eyebrow). Rotate-only — skew breaks Bangers width measuring. */
export function CBCaption({ children, color = CB.yellow, rot = -1.2, style }: CBCaptionProps) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: color,
        border: `3px solid ${CB.ink}`,
        color: CB.ink,
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.03em',
        padding: '4px 16px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        transform: `rotate(${rot}deg)`,
        boxShadow: `3px 3px 0 0 ${CB.ink}`,
        ...style,
      }}
    >
      {children}
    </div>
  )
}
