import type { CSSProperties, ReactNode } from 'react'
import { MC } from './tokens'

export interface CBCaptionProps {
  children: ReactNode
  color?: string
  /** Kept so existing call sites compile. The app skin does not rotate labels. */
  rot?: number
  style?: CSSProperties
}

/** MC pill label. Same call shape as the old comic caption, without ink or tilt. */
export function CBCaption({ children, color = MC.gold, style }: CBCaptionProps) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: color,
        border: `2px solid ${MC.ink}`,
        borderRadius: 12,
        color: MC.ink,
        fontFamily: 'var(--font-display)',
        letterSpacing: '0.03em',
        padding: '4px 12px',
        whiteSpace: 'nowrap',
        flexShrink: 0,
        ...style,
      }}
    >
      {children}
    </div>
  )
}
