import { useEffect, useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { CBConfetti, MC, mcPanel } from '../../design-system'
import { speak, stopSpeaking } from '../../lib/speech'
import { ROUND_SIZE, buildRound, tapTile, type LetterTile, type SpellPrompt } from '../../lib/spell/round'
import { SPELL_WORDS } from '../../lib/spell/words'

export interface SpellPageProps {
  /** Fixed prompts for tests. A real round draws five words when this is omitted. */
  challenges?: readonly SpellPrompt[]
  random?: () => number
}

function say(word: string, enabled: boolean) {
  try {
    speak(word, { enabled })
  } catch {
    // speechSynthesis can be missing or throw. The picture still shows the word.
  }
}

export function SpellPage({ challenges, random = Math.random }: SpellPageProps) {
  const { soundEnabled } = useAppSettings()
  const [round, setRound] = useState(() => (challenges ? challenges : buildRound(SPELL_WORDS, random)))
  const [index, setIndex] = useState(0)
  const [placed, setPlaced] = useState<string[]>([])
  const [used, setUsed] = useState<string[]>([])
  const [wobble, setWobble] = useState<{ id: string; tick: number } | null>(null)

  const prompt = round[index]
  const launched = !prompt
  const fuel = Math.min(index, ROUND_SIZE)

  useEffect(() => {
    if (!prompt) return
    say(prompt.word.word, soundEnabled)
    return () => stopSpeaking()
  }, [prompt, soundEnabled])

  function replay() {
    if (!prompt) return
    say(prompt.word.word, soundEnabled)
  }

  function onTile(tile: LetterTile) {
    if (!prompt) return
    const result = tapTile(prompt.word.word, placed, tile.letter)
    if (!result.accepted) {
      setWobble((prev) => ({ id: tile.id, tick: (prev?.tick ?? 0) + 1 }))
      return
    }
    setWobble(null)
    if (result.complete) {
      setIndex((current) => current + 1)
      setPlaced([])
      setUsed([])
      return
    }
    setPlaced(result.placed)
    setUsed((current) => [...current, tile.id])
  }

  function playAgain() {
    setIndex(0)
    setPlaced([])
    setUsed([])
    setWobble(null)
    if (!challenges) setRound(buildRound(SPELL_WORDS, random))
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-5">
      <h1 className="font-display text-sm" style={{ color: MC.ink }}>
        SPACE SPELL
      </h1>
      <Fuel count={fuel} />
      {launched ? (
        <Launch onPlayAgain={playAgain} />
      ) : (
        <Word
          prompt={prompt}
          placed={placed}
          used={used}
          wobble={wobble}
          onTile={onTile}
          onReplay={replay}
        />
      )}
    </div>
  )
}

function Fuel({ count }: { count: number }) {
  return (
    <div role="img" aria-label={`Rocket fuel, ${count} of ${ROUND_SIZE}`} className="flex items-center gap-3">
      <span aria-hidden className="text-4xl">
        🚀
      </span>
      <span className="flex gap-2">
        {Array.from({ length: ROUND_SIZE }, (_, i) => (
          <span
            key={i}
            data-fuel={i < count ? 'full' : 'empty'}
            className={`h-8 w-8 rounded-full border-2 border-mc-ink ${i < count ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
          />
        ))}
      </span>
    </div>
  )
}

function Word({
  prompt,
  placed,
  used,
  wobble,
  onTile,
  onReplay,
}: {
  prompt: SpellPrompt
  placed: string[]
  used: string[]
  wobble: { id: string; tick: number } | null
  onTile: (tile: LetterTile) => void
  onReplay: () => void
}) {
  const tiles = prompt.tiles.filter((tile) => !used.includes(tile.id))
  return (
    <div className="flex w-full flex-col items-center gap-5">
      <div data-testid="spell-picture" aria-hidden className="text-8xl leading-none">
        {prompt.word.emoji}
      </div>
      <button
        type="button"
        onClick={onReplay}
        aria-label="Hear the word again"
        className="flex min-h-20 min-w-20 touch-manipulation items-center justify-center gap-3 rounded-xl px-6 font-display text-xs"
        style={mcPanel({ background: MC.core })}
      >
        <span aria-hidden className="text-3xl">
          🔊
        </span>
        HEAR IT
      </button>
      <div data-testid="spell-built" aria-live="polite" className="flex gap-2">
        {prompt.word.word.split('').map((_, slot) => (
          <span
            key={slot}
            className={`flex h-16 w-16 items-center justify-center rounded-xl border-2 border-mc-ink font-display text-lg ${placed[slot] ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
          >
            {placed[slot]?.toUpperCase() ?? ''}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {tiles.map((tile) => {
          const shaking = wobble?.id === tile.id
          return (
            <button
              key={tile.id}
              type="button"
              aria-label={tile.letter.toUpperCase()}
              data-wobble={shaking ? 'true' : 'false'}
              onClick={() => onTile(tile)}
              className="flex min-h-20 min-w-20 touch-manipulation items-center justify-center font-display text-lg"
              style={mcPanel({ width: 88, height: 88, padding: 0, background: MC.paperHi })}
            >
              <span
                key={shaking ? wobble.tick : 'still'}
                className="flex h-full w-full items-center justify-center"
                style={{ animation: shaking ? 'cb-shake 0.45s' : undefined }}
              >
                {tile.letter.toUpperCase()}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Launch({ onPlayAgain }: { onPlayAgain: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 py-6">
      <CBConfetti />
      <div aria-hidden className="text-8xl" style={{ animation: 'spell-launch 1.4s ease-in forwards' }}>
        🚀
      </div>
      <h2 className="font-display text-lg" style={{ color: MC.ink }}>
        Blast off!
      </h2>
      <p className="font-body text-lg font-bold" style={{ color: MC.ink }}>
        The rocket is fuelled.
      </p>
      <button
        type="button"
        onClick={onPlayAgain}
        className="min-h-20 touch-manipulation rounded-xl px-8 font-display text-xs"
        style={mcPanel({ background: MC.gold })}
      >
        Play again
      </button>
    </div>
  )
}
