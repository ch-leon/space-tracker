import { CB } from './tokens'

export interface CBBurstProps {
  size: number
  fill: string
  stroke?: string
  text?: string
  rot?: number
  /** Defaults to CB.paperHi — pass CB.ink for light fills. */
  textColor?: string
  fontSize?: number
  spikes?: number
  slap?: boolean
}

/** Jagged action-burst star — the workhorse stamp for rewards and DONE!/KA-POW!. */
export function CBBurst({
  size,
  fill,
  stroke = CB.ink,
  text,
  rot = 0,
  textColor = CB.paperHi,
  fontSize,
  spikes = 12,
  slap = false,
}: CBBurstProps) {
  const pts: string[] = []
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 50 : 35
    const a = (Math.PI / spikes) * i - Math.PI / 2
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`)
  }
  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        transform: `rotate(${rot}deg)`,
        // cb-slap's keyframes end on rotate(var(--r)) and fill-mode `both` keeps that
        // final frame — without --r every slapped burst would land at the -12deg
        // fallback instead of its own rotation.
        ['--r' as string]: `${rot}deg`,
        animation: slap ? 'cb-slap .28s cubic-bezier(.2,1.4,.4,1) both' : undefined,
      }}
    >
      <svg
        viewBox="0 0 100 100"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', filter: 'drop-shadow(2px 3px 0 rgba(0,0,0,0.32))' }}
      >
        <polygon points={pts.join(' ')} fill={fill} stroke={stroke} strokeWidth={3.5} strokeLinejoin="round" />
      </svg>
      {text != null && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'var(--font-display)',
            fontSize: fontSize ?? size * 0.26,
            color: textColor,
            letterSpacing: '0.02em',
            textShadow: `1.5px 1.5px 0 ${CB.ink}`,
            transform: `rotate(${-rot}deg)`,
            lineHeight: 0.9,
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
