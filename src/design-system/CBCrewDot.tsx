import { CB } from './tokens'
import { CBAvatar } from './CBAvatar'

export interface CrewChild {
  name: string
  avatar: string
  /** Child id — enables the animated sprite avatar. Optional so plain portraits still work. */
  id?: string
}

export interface CBCrewDotProps {
  child: CrewChild
  done?: boolean
  locked?: boolean
  size?: number
  ring?: string
  /** Bump to play the child's celebrate clip once (passed through to CBAvatar). */
  celebrateSignal?: number
}

/** Round inked crew portrait with a green tick when done. */
export function CBCrewDot({ child, done = false, locked = false, size = 40, ring = CB.ink, celebrateSignal }: CBCrewDotProps) {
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
        <CBAvatar
          childId={child.id ?? ''}
          name={child.name}
          staticSrc={child.avatar}
          size={size - 6 /* inside the 3px ring */}
          celebrateSignal={celebrateSignal}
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
