// src/features/cafe/SummaryScreen.tsx
import { useEffect, useRef } from 'react'
import type { GameMode } from '../../lib/cafe/types'
import { CB, CBBurst, CBCaption, CBConfetti, CBDots, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { formatMoney } from '../../lib/cafe/checkout'

interface Props {
  served: number
  /** Dollars taken this shift. Checkout only; 0 elsewhere. */
  earned: number
  mode: GameMode
  justUnlocked: GameMode | null
  /** Stars credited by this shift; 0 when today's cafe stars were already earned. */
  starsAwarded: number
  onPlayAgain: () => void
  onHome: () => void
}

const UNLOCK_TEXT: Record<GameMode, string> = {
  match: 'MATCH MODE IS OPEN! 🍔',
  recipe: 'RECIPE MODE IS OPEN! 🔢',
  checkout: 'CHECKOUT MODE IS OPEN! 💰',
}

/** End of shift: a full jar and a thank you. No stars out of five, no ranking. */
export function SummaryScreen({ served, earned, mode, justUnlocked, starsAwarded, onPlayAgain, onHome }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    CBSound.play('fanfare')
    // Move focus to the heading so the summary is announced on arrival.
    headingRef.current?.focus()
  }, [])

  return (
    <div className="relative flex flex-col items-center gap-4 text-center">
      {starsAwarded > 0 && <CBConfetti />}
      <CBCaption rot={-2}>SHIFT OVER!</CBCaption>
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-3xl outline-none">YOU SERVED {served}!</h2>
      <p className="font-body text-sm font-bold text-cb-mute">Every single one left happy. 💛</p>

      <div className="relative flex h-40 w-32 flex-col-reverse items-center justify-start overflow-hidden" style={cbPanel({ background: CB.paperHi, padding: 0 })} role="img" aria-label={`A jar with ${served} tokens${earned > 0 ? ` and ${formatMoney(earned)} in the till` : ''}`}>
        <div className="relative w-full" style={{ height: '100%', background: CB.yellow }}>
          <CBDots />
          <div className="absolute inset-0 flex flex-wrap content-end justify-center gap-1 p-2 text-2xl" aria-hidden="true">
            {Array.from({ length: served }, (_, i) => (
              <span key={i}>{earned > 0 && i % 2 === 1 ? '🪙' : '⭐️'}</span>
            ))}
          </div>
        </div>
      </div>
      {earned > 0 && <p className="font-display">💰 {formatMoney(earned)} IN THE TILL</p>}

      {starsAwarded > 0 ? (
        <CBBurst size={110} fill={CB.green} textColor={CB.ink} text={`AMAZING!\n★ +${starsAwarded}`} fontSize={16} rot={-4} slap />
      ) : (
        <>
          <CBBurst size={72} fill={CB.blue} textColor={CB.paperHi} text={'NICE\nSHIFT!'} fontSize={13} rot={3} />
          <p className="font-body text-xs text-cb-mute">(Already earned today's cafe stars — nice shift though!)</p>
        </>
      )}

      {justUnlocked && <CBCaption rot={2} color={CB.pink}>{UNLOCK_TEXT[justUnlocked]}</CBCaption>}

      <div className="flex gap-3">
        <button type="button" onClick={onPlayAgain} className="cb-raise border-[3.5px] border-cb-ink bg-cb-green px-4 py-3 font-display text-lg">
          ANOTHER SHIFT 🔁
        </button>
        <button type="button" onClick={onHome} aria-label="Back to the front door" className="cb-raise border-[3.5px] border-cb-ink bg-cb-paper-hi px-4 py-3 font-display text-lg">
          BACK HOME 🏠
        </button>
      </div>
      <span className="sr-only">{mode} shift complete</span>
    </div>
  )
}
