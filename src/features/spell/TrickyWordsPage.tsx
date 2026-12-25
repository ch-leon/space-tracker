import { useEffect, useRef, useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { MC, mcPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { primeSpeech, speak, stopSpeaking } from '../../lib/speech'
import { ROUND_SIZE, tapTile, tilesFor, type LetterTile } from '../../lib/spell/round'
import { TRICKY_WORDS, splitSentence, type TrickyLevel, type TrickyWord } from '../../lib/spell/trickyWords'
import { HearCard } from './HearCard'
import { RoundEnd, RoundLights } from './roundParts'

/** How long the finished word stays up before the next one. */
export const SPELT_MS = 1800

const LEVELS: { level: TrickyLevel; name: string; sample: string; says: string }[] = [
  { level: 1, name: 'LEVEL 1', sample: 'the · was', says: 'Level one. Short words, like the, and was.' },
  { level: 2, name: 'LEVEL 2', sample: 'said · they', says: 'Level two. Longer words, like said, and they.' },
  { level: 3, name: 'LEVEL 3', sample: 'could · people', says: 'Level three. The longest words, like could, and people.' },
]

export interface TrickyWordsPageProps {
  /** Picks the round's words. Tests inject fixed ones. */
  makeRound?: (level: TrickyLevel) => TrickyWord[]
}

const randomRound = (level: TrickyLevel) =>
  TRICKY_WORDS[level]
    .map((entry) => ({ entry, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, ROUND_SIZE)
    .map(({ entry }) => entry)

export function TrickyWordsPage({ makeRound = randomRound }: TrickyWordsPageProps) {
  const [game, setGame] = useState<{ id: number; level: TrickyLevel; words: TrickyWord[] } | null>(null)
  const [index, setIndex] = useState(0)

  function start(level: TrickyLevel) {
    // iOS drops the first words spoken outside a tap, so wake speech up inside this one.
    primeSpeech({ enabled: true })
    setIndex(0)
    setGame((prev) => ({ id: (prev?.id ?? 0) + 1, level, words: makeRound(level) }))
  }

  function next() {
    if (game && index + 1 === game.words.length) CBSound.play('fanfare')
    setIndex(index + 1)
  }

  const entry = game?.words[index]
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-5">
      <h1 className="font-display text-sm text-mc-ink">TRICKY WORDS</h1>
      {!game && (
        <div className="flex flex-wrap justify-center gap-4">
          {LEVELS.map(({ level, name, sample, says }) => (
            <HearCard key={level} name={name} says={says}>
              <button
                type="button"
                onClick={() => start(level)}
                className="flex min-h-32 w-52 touch-manipulation flex-col items-center justify-center gap-4 p-5"
                style={mcPanel()}
              >
                <span className="font-display text-xs text-mc-ink">{name}</span>
                <span className="font-reading text-2xl font-bold text-mc-ink">{sample}</span>
              </button>
            </HearCard>
          ))}
        </div>
      )}
      {game && <RoundLights count={index} total={game.words.length} />}
      {game && entry && <WordStep key={`${game.id}-${index}`} entry={entry} onDone={next} />}
      {game && !entry && (
        <RoundEnd title="You spelt them all!" onPlayAgain={() => start(game.level)} onLevels={() => setGame(null)}>
          {game.words.map(({ word }) => (
            <li key={word} className="p-4 font-reading text-3xl font-bold text-mc-ink" style={mcPanel()}>
              {word}
            </li>
          ))}
        </RoundEnd>
      )}
    </div>
  )
}

/** One word: look at it, hide it, spell it from memory. Peeking keeps the letters already placed. */
function WordStep({ entry, onDone }: { entry: TrickyWord; onDone: () => void }) {
  const { word, tricky, sentence } = entry
  const { soundEnabled } = useAppSettings()
  const [tiles] = useState(() => tilesFor(word, Math.random))
  const [looking, setLooking] = useState(true)
  const [placed, setPlaced] = useState<string[]>([])
  const [used, setUsed] = useState<string[]>([])
  const [wobble, setWobble] = useState<{ id: string; tick: number } | null>(null)
  const spelt = placed.length === word.length

  // Speech follows the sound setting as it is when it speaks; toggling it does not repeat the word.
  const soundRef = useRef(soundEnabled)
  const doneRef = useRef(onDone)
  useEffect(() => {
    soundRef.current = soundEnabled
    doneRef.current = onDone
  })

  function say(text: string) {
    speak(text, { enabled: soundRef.current })
  }

  useEffect(() => {
    say(`${word}. ${sentence}`)
    return () => stopSpeaking()
  }, [word, sentence])

  useEffect(() => {
    if (!spelt) return
    const timer = setTimeout(() => doneRef.current(), SPELT_MS)
    return () => clearTimeout(timer)
  }, [spelt])

  function hide() {
    CBSound.play('whoosh')
    setLooking(false)
    say(word)
  }

  function peek() {
    setWobble(null)
    setLooking(true)
    say(word)
  }

  function tapLetter(tile: LetterTile) {
    const result = tapTile(word, placed, tile.letter)
    if (!result.accepted) {
      CBSound.play('nope')
      setWobble((prev) => ({ id: tile.id, tick: (prev?.tick ?? 0) + 1 }))
      return
    }
    setWobble(null)
    setPlaced(result.placed)
    setUsed((prev) => [...prev, tile.id])
    CBSound.play(result.complete ? 'tada' : 'pop')
    if (result.complete) say(word)
  }

  const [before, after] = splitSentence(entry)
  const showWord = looking || spelt
  const action = 'flex min-h-20 touch-manipulation items-center justify-center gap-3 px-6 font-display text-xs text-mc-ink'
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div data-testid="tricky-word" className="flex flex-wrap justify-center gap-2">
        {[...word].map((letter, i) => (
          <span
            key={i}
            data-tricky={showWord && tricky.includes(i)}
            className={`flex h-20 w-16 items-center justify-center rounded-xl border-2 border-mc-ink font-reading text-5xl font-bold text-mc-ink ${showWord && tricky.includes(i) ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`}
          >
            {looking ? letter : (placed[i] ?? '')}
          </span>
        ))}
      </div>

      <p data-testid="tricky-sentence" className="text-center font-reading text-2xl font-bold text-mc-ink">
        {before}
        {showWord ? sentence.slice(before.length, sentence.length - after.length) : '____'}
        {after}
      </p>

      <div className="flex flex-wrap justify-center gap-4">
        <button
          type="button"
          onClick={() => say(`${word}. ${sentence}`)}
          aria-label="Hear the word again"
          className={action}
          style={mcPanel({ background: MC.core })}
        >
          <span aria-hidden className="text-3xl">
            🔊
          </span>
          HEAR IT
        </button>
        {looking ? (
          <button type="button" onClick={hide} className={action} style={mcPanel({ background: MC.gold })}>
            <span aria-hidden className="text-3xl">
              👾
            </span>
            HIDE IT
          </button>
        ) : (
          <button type="button" onClick={peek} disabled={spelt} className={`${action} disabled:opacity-40`} style={mcPanel()}>
            <span aria-hidden className="text-3xl">
              👀
            </span>
            PEEK
          </button>
        )}
      </div>

      {!looking && !spelt && (
        <div role="group" aria-label="Letters" className="flex flex-wrap justify-center gap-3">
          {tiles
            .filter((tile) => !used.includes(tile.id))
            .map((tile) => {
              const shaking = wobble?.id === tile.id
              return (
                <button
                  key={tile.id}
                  type="button"
                  data-wobble={shaking}
                  onClick={() => tapLetter(tile)}
                  className="flex touch-manipulation items-center justify-center font-reading text-4xl font-bold text-mc-ink"
                  style={mcPanel({ width: 80, height: 80 })}
                >
                  <span key={shaking ? wobble.tick : 'still'} style={{ animation: shaking ? 'cb-shake 0.45s' : undefined }}>
                    {tile.letter}
                  </span>
                </button>
              )
            })}
        </div>
      )}
    </div>
  )
}
