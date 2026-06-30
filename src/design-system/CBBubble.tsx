import type { CSSProperties, ReactNode } from 'react'
import { CB } from './tokens'

export interface CBBubbleProps {
  children: ReactNode
  tail?: 'bl' | 'br'
  style?: CSSProperties
}

/** Speech bubble with a little 45°-rotated tail. */
export function CBBubble({ children, tail = 'bl', style }: CBBubbleProps) {
  return (
    <div style={{ position: 'relative', ...style }}>
      <div
        style={{
          background: '#fff',
          border: `3px solid ${CB.ink}`,
          borderRadius: 16,
          padding: '8px 14px',
          fontFamily: 'var(--font-body)',
          fontWeight: 700,
          fontSize: 14,
          color: CB.ink,
          lineHeight: 1.3,
        }}
      >
        {children}
      </div>
      <div
        style={{
          position: 'absolute',
          width: 15,
          height: 15,
          background: '#fff',
          borderRight: `3px solid ${CB.ink}`,
          borderBottom: `3px solid ${CB.ink}`,
          transform: 'rotate(45deg)',
          left: tail === 'bl' ? 22 : 'auto',
          right: tail === 'br' ? 22 : 'auto',
          bottom: -9,
        }}
      />
    </div>
  )
}
