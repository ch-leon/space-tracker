// src/features/read/ChoiceCard.tsx
import type { CSSProperties } from 'react'
import { mcPanel } from '../../design-system'
import { WORDS } from '../../lib/read/content/words'
import { choiceLabel, type Choice, type SceneChoice } from '../../lib/read/pick'
import { layoutScene } from '../../lib/read/scene'

/** Three cards and their gaps must fit the 512px content column beside the shell sidebar on a 768px iPad. */
const CARD_PX = 152

export type CardState = 'idle' | 'gobbled' | 'spat' | 'disabled'

export interface ChoiceCardProps {
  choice: Choice
  state: CardState
  onTap: () => void
}

const ANIMATION: Partial<Record<CardState, string>> = {
  gobbled: 'read-gobble 0.6s ease-in forwards',
  spat: 'cb-shake 0.5s',
}

export function ChoiceCard({ choice, state, onTap }: ChoiceCardProps) {
  const style: CSSProperties = {
    ...mcPanel({ width: CARD_PX, height: CARD_PX, padding: 0 }),
    opacity: state === 'disabled' ? 0.35 : 1,
    filter: state === 'disabled' ? 'grayscale(1)' : undefined,
    animation: ANIMATION[state],
  }
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={state === 'disabled'}
      aria-label={choiceLabel(choice)}
      data-state={state}
      className="flex shrink-0 touch-manipulation items-center justify-center overflow-hidden"
      style={style}
    >
      {choice.kind === 'picture' ? (
        <span aria-hidden className="text-8xl leading-none">
          {choice.emoji}
        </span>
      ) : (
        <Scene choice={choice} />
      )}
    </button>
  )
}

function emojiFor(word: string): string {
  return WORDS.find((w) => w.text === word)?.emoji ?? '❓'
}

/** Two emoji placed by layoutScene; mcPanel is position: relative, so they sit inside the card. */
function Scene({ choice }: { choice: SceneChoice }) {
  const layout = layoutScene(choice.relation)
  const parts = [
    { key: 'animal', emoji: emojiFor(choice.animal), at: layout.animal },
    { key: 'thing', emoji: emojiFor(choice.thing), at: layout.thing },
  ]
  return (
    <>
      {parts.map(({ key, emoji, at }) => (
        <span
          key={key}
          aria-hidden
          className="absolute leading-none"
          style={{
            left: `${at.left}%`,
            top: `${at.top}%`,
            zIndex: at.z,
            fontSize: (CARD_PX * at.size) / 100,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {emoji}
        </span>
      ))}
    </>
  )
}
