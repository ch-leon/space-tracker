import { MC, MC_BLOCKS } from '../../design-system'

// Placeholder rocket art. Per the design handoff, the rocket animation is a stand-in
// the client intends to replace later — isolated here so that swap never has to touch
// Quests/Focus logic, only this file.
export function RocketArt({ size = 32, gold = false }: { size?: number; gold?: boolean }) {
  if (gold) return <GoldenRocket size={size} />
  return (
    <span role="img" aria-label="Rocket" style={{ fontSize: size, lineHeight: 1, display: 'block' }}>
      🚀
    </span>
  )
}

/** The Star Shop's Golden rocket unlock: a gold hull with a glinting star. */
function GoldenRocket({ size }: { size: number }) {
  const line = { stroke: MC.ink, strokeWidth: 3, strokeLinejoin: 'round' as const }
  return (
    <svg role="img" aria-label="Golden rocket" width={size} height={size} viewBox="0 0 64 64" style={{ display: 'block' }}>
      <path d="M14 26 L2 32 L14 38 Z" fill={MC.core} {...line} />
      <path d="M24 20 L12 8 L34 14 Z M24 44 L12 56 L34 50 Z" fill={MC.night} {...line} />
      <path d="M14 20 H40 Q54 22 62 32 Q54 42 40 44 H14 Z" fill={MC.gold} {...line} />
      <path d="M17 24 H40 Q47 25 52 29 H17 Z" fill={MC_BLOCKS.morning} />
      <circle cx="38" cy="32" r="6" fill={MC.core} {...line} />
      <path
        d="M52 4 L54 10 L60 12 L54 14 L52 20 L50 14 L44 12 L50 10 Z"
        fill={MC.gold}
        stroke={MC.ink}
        strokeWidth={1.5}
        style={{ animation: 'cb-victory-sparkle 2.4s ease-in-out infinite' }}
      />
    </svg>
  )
}
