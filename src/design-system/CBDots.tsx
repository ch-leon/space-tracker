import { CB } from './tokens'

export interface CBDotsProps {
  color?: string
  size?: number
  opacity?: number
  on?: boolean
}

/** Ben-Day halftone dot field — an absolutely-positioned overlay for colour surfaces. */
export function CBDots({ color = CB.ink, size = 11, opacity = 0.16, on = true }: CBDotsProps) {
  if (!on) return null
  return (
    <div
      aria-hidden
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        opacity,
        backgroundImage: `radial-gradient(${color} 28%, transparent 30%)`,
        backgroundSize: `${size}px ${size}px`,
      }}
    />
  )
}
