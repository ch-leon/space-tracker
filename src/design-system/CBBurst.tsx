import { MC } from './tokens'

export interface CBBurstProps {
  size: number
  fill: string
  stroke?: string
  text?: string
  rot?: number
  textColor?: string
  fontSize?: number
  spikes?: number
  slap?: boolean
}

/** Round reward badge. Replaces the jagged comic stamp; slap timing stays. */
export function CBBurst({
  size,
  fill,
  text,
  textColor = MC.ink,
  fontSize,
  slap = false,
}: CBBurstProps) {
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: '50%',
        background: fill,
        border: `2px solid ${MC.ink}`,
        boxShadow: '0 4px 12px rgba(26, 35, 50, 0.12)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: slap ? 'cb-slap .28s cubic-bezier(.2,1.4,.4,1) both' : undefined,
      }}
    >
      {text != null && (
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: fontSize ?? size * 0.22,
            color: textColor,
            letterSpacing: '0.02em',
            lineHeight: 1.1,
            textAlign: 'center',
            whiteSpace: 'pre-line',
          }}
        >
          {text}
        </div>
      )}
    </div>
  )
}
