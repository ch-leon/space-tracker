// src/features/read/Sign.tsx
import { MC, mcPanel } from '../../design-system'
import { sentenceText } from '../../lib/read/content/sentences'
import type { ReadRequest } from '../../lib/read/pick'

export interface SignProps {
  request: ReadRequest
  /** Letter (blending) or word (sentences) positions lit by a hint. */
  lit: readonly number[]
  onLetter: (index: number) => void
  onWord: (index: number) => void
  onReplay: () => void
}

function tileStyle(lit: boolean) {
  return { background: lit ? MC.gold : MC.warm, borderRadius: 12, transition: 'background 150ms' }
}

/**
 * The request. Touch fires on pointer-down, so a tap and a hold both work and iOS doesn't
 * wait for a click. Letters use Andika (`font-reading`).
 */
export function Sign({ request, lit, onLetter, onWord, onReplay }: SignProps) {
  return (
    <div data-testid="read-sign" className="flex min-h-40 flex-wrap items-center justify-center gap-3" style={mcPanel({ padding: 16 })}>
      {request.stage === 'sounds' && (
        <>
          <span aria-label={`letter ${request.letter}`} className="font-reading text-9xl leading-none text-mc-ink">
            {request.letter}
          </span>
          <button
            type="button"
            onPointerDown={onReplay}
            aria-label="Hear the sound again"
            className="flex h-16 w-16 items-center justify-center text-4xl"
            style={tileStyle(false)}
          >
            🔊
          </button>
        </>
      )}
      {request.stage === 'words' &&
        [...request.word.text].map((ch, i) => (
          <button
            key={i}
            type="button"
            onPointerDown={() => onLetter(i)}
            aria-label={`letter ${ch}`}
            data-lit={lit.includes(i) || undefined}
            className="flex h-24 w-20 items-center justify-center font-reading text-7xl text-mc-ink"
            style={tileStyle(lit.includes(i))}
          >
            {ch}
          </button>
        ))}
      {request.stage === 'sentences' &&
        sentenceText(request.sentence)
          .split(' ')
          .map((word, i) => (
            <button
              key={i}
              type="button"
              onPointerDown={() => onWord(i)}
              aria-label={`word ${word}`}
              data-lit={lit.includes(i) || undefined}
              className="flex h-16 min-w-16 items-center justify-center px-3 font-reading text-4xl text-mc-ink"
              style={tileStyle(lit.includes(i))}
            >
              {word}
            </button>
          ))}
    </div>
  )
}
