import type { ReactNode } from 'react'
import { CBConfetti, MC, mcPanel } from '../../design-system'

/** One light per word in the round, lit as each is made. */
export function RoundLights({ count, total }: { count: number; total: number }) {
  return (
    <div role="img" aria-label={`Words made, ${count} of ${total}`} className="flex gap-2">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-8 w-8 rounded-full border-2 border-mc-ink ${i < count ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
        />
      ))}
    </div>
  )
}

export interface RoundEndProps {
  title: string
  /** The words made, as list items. */
  children: ReactNode
  onPlayAgain: () => void
  onLevels: () => void
}

export function RoundEnd({ title, children, onPlayAgain, onLevels }: RoundEndProps) {
  const button = 'min-h-20 touch-manipulation px-8 font-display text-xs text-mc-ink'
  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <CBConfetti />
      <h2 className="font-display text-lg text-mc-ink">{title}</h2>
      <ul className="flex flex-wrap justify-center gap-3">{children}</ul>
      <div className="flex flex-wrap justify-center gap-4">
        <button type="button" onClick={onPlayAgain} className={button} style={mcPanel({ background: MC.gold })}>
          Play again
        </button>
        <button type="button" onClick={onLevels} className={button} style={mcPanel()}>
          Change level
        </button>
      </div>
    </div>
  )
}
