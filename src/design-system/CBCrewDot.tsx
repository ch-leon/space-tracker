import { CB } from './tokens'

export interface CrewChild {
  name: string
  avatar: string
}

export interface CBCrewDotProps {
  child: CrewChild
  done?: boolean
  locked?: boolean
  size?: number
  ring?: string
}

/** Round inked crew portrait with a green tick when done. */
export function CBCrewDot({ child, done = false, locked = false, size = 40, ring = CB.ink }: CBCrewDotProps) {
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }} title={child.name}>
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          border: `3px solid ${done ? CB.green : ring}`,
          background: CB.paperHi,
          boxShadow: `2px 2px 0 0 ${CB.ink}`,
          filter: locked ? 'grayscale(1) opacity(0.5)' : 'none',
        }}
      >
        <img
          src={child.avatar}
          alt={child.name}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top center' }}
        />
      </div>
      {done && (
        <div
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            width: size * 0.42,
            height: size * 0.42,
            borderRadius: '50%',
            background: CB.green,
            border: `2.5px solid ${CB.ink}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.24,
            color: '#fff',
            fontWeight: 900,
          }}
        >
          ✓
        </div>
      )}
    </div>
  )
}
