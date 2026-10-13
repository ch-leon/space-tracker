// src/features/read/Sign.tsx
import type { MouseEvent as ReactMouseEvent } from 'react'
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
 * Touch fires on pointer-down, so a tap and a hold both work and iOS doesn't wait for a click.
 * Enter, Space and screen readers fire only `click`, always with detail 0, so that path fires
 * too. A real tap's click has detail >= 1 and stays silent, so a tap never fires twice.
 */
function pressProps(fire: () => void) {
  return {
    onPointerDown: () => fire(),
    onClick: (e: ReactMouseEvent) => {
      if (e.detail === 0) fire()
    },
  }
}

/**
 * The request. Every control is a button that fires on touch (see pressProps). Letters use
 * Nunito (`font-reading`). Holding a letter must not open iOS's copy / look-up callout.
 */
export function Sign({ request, lit, onLetter, onWord, onReplay }: SignProps) {
  return (
    <div
      data-testid="read-sign"
      className="flex min-h-40 flex-wrap touch-manipulation items-center justify-center gap-3 select-none [-webkit-touch-callout:none]"
      style={mcPanel({ padding: 16 })}
    >
      {request.stage === 'sounds' && (
        <>
          <button
            type="button"
            {...pressProps(onReplay)}
            aria-label={`letter ${request.letter}`}
            className="flex min-w-24 items-center justify-center font-reading text-9xl leading-none text-mc-ink"
          >
            {request.letter}
          </button>
          <button
            type="button"
            {...pressProps(onReplay)}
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
            {...pressProps(() => onLetter(i))}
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
              {...pressProps(() => onWord(i))}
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
