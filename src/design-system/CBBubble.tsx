import type { CSSProperties, ReactNode } from 'react'
import { MC } from './tokens'

export interface CBBubbleProps {
  children: ReactNode
  tail?: 'bl' | 'br'
  style?: CSSProperties
}

/** Soft speech chip. Circles and rounded panels only — no ink tail stamp. */
export function CBBubble({ children, style }: CBBubbleProps) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: MC.paperHi,
        border: `2px solid ${MC.ink}`,
        borderRadius: 16,
        boxShadow: '0 4px 12px rgba(26, 35, 50, 0.12)',
        color: MC.ink,
        fontFamily: 'var(--font-body)',
        fontWeight: 700,
        padding: '8px 12px',
        ...style,
      }}
    >
      {children}
    </div>
  )
}
