import { useEffect, useRef, useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { CBConfetti, MC, mcPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'
import { primeSpeech, speak, stopSpeaking } from '../../lib/speech'
import { buildSwaps, type MachineLevel, type Swap } from '../../lib/spell/machine'
import { MACHINE_WORDS } from '../../lib/spell/machineWords'

/** How long the finished word stays up before the machine moves on. */
export const MADE_MS = 1600

const LEVELS: { level: MachineLevel; name: string; hint: string; marks: string[] }[] = [
  { level: 1, name: 'RHYMES', hint: 'Change the first letter', marks: ['★', '', ''] },
  { level: 2, name: 'MIX UP', hint: 'Change the gold letter', marks: ['', '★', ''] },
  { level: 3, name: 'FIND IT', hint: 'Find the letter to change', marks: ['?', '?', '?'] },
]

export interface WordMachinePageProps {
  /** Builds a round. Tests inject fixed swaps. */
  makeRound?: (level: MachineLevel) => Swap[]
}

const randomRound = (level: MachineLevel) => buildSwaps(MACHINE_WORDS, level, Math.random)

export function WordMachinePage({ makeRound = randomRound }: WordMachinePageProps) {
  const [game, setGame] = useState<{ id: number; level: MachineLevel; swaps: Swap[] } | null>(null)
  const [index, setIndex] = useState(0)

  function start(level: MachineLevel) {
    // iOS drops the first words spoken outside a tap, so wake speech up inside this one.
    primeSpeech({ enabled: true })
    setIndex(0)
    setGame((prev) => ({ id: (prev?.id ?? 0) + 1, level, swaps: makeRound(level) }))
  }

  function next() {
    if (game && index + 1 === game.swaps.length) CBSound.play('fanfare')
    setIndex(index + 1)
  }

  const swap = game?.swaps[index]
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-5">
      <h1 className="font-display text-sm text-mc-ink">WORD MACHINE</h1>
      {!game && <LevelPicker onPick={start} />}
      {game && <Lights count={index} total={game.swaps.length} />}
      {game && swap && (
        <SwapStep key={`${game.id}-${index}`} swap={swap} findSlot={game.level === 3} onDone={next} />
      )}
      {game && !swap && (
        <Finished swaps={game.swaps} onPlayAgain={() => start(game.level)} onLevels={() => setGame(null)} />
      )}
    </div>
  )
}

function LevelPicker({ onPick }: { onPick: (level: MachineLevel) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {LEVELS.map(({ level, name, hint, marks }) => (
        <button
          key={level}
          type="button"
          onClick={() => onPick(level)}
          className="flex w-52 touch-manipulation flex-col items-center gap-4 p-5"
          style={mcPanel()}
        >
          <span aria-hidden className="flex gap-1.5">
            {marks.map((mark, i) => (
              <span
                key={i}
                className={`flex h-12 w-12 items-center justify-center rounded-xl border-2 border-mc-ink font-reading text-2xl font-bold text-mc-ink ${mark ? 'bg-mc-gold' : 'bg-mc-warm'}`}
              >
                {mark}
              </span>
            ))}
          </span>
          <span className="font-display text-xs text-mc-ink">{name}</span>
          <span className="font-body font-bold text-mc-ink">{hint}</span>
        </button>
      ))}
    </div>
  )
}

function Lights({ count, total }: { count: number; total: number }) {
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

/** One swap: find the letter that changes (level 3 only), then pick the letter that goes there. */
function SwapStep({ swap, findSlot, onDone }: { swap: Swap; findSlot: boolean; onDone: () => void }) {
  const { from, to, slot, choices } = swap
  const { soundEnabled } = useAppSettings()
  const [found, setFound] = useState(!findSlot)
  const [made, setMade] = useState(false)
  const [wrong, setWrong] = useState<string[]>([])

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
    say(`Turn ${from.word} into ${to.word}`)
    return () => stopSpeaking()
  }, [from.word, to.word])

  useEffect(() => {
    if (!made) return
    const timer = setTimeout(() => doneRef.current(), MADE_MS)
    return () => clearTimeout(timer)
  }, [made])

  function miss(key: string) {
    CBSound.play('nope')
    setWrong((prev) => [...prev, key])
    say(to.word)
  }

  function tapSlot(i: number) {
    if (i !== slot) return miss(`slot-${i}`)
    CBSound.play('tick')
    setFound(true)
  }

  function tapLetter(letter: string) {
    if (made) return
    if (letter !== to.word[slot]) return miss(letter)
    CBSound.play('pop')
    setMade(true)
    say(to.word)
  }

  const shown = made ? to : from
  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div className="flex w-full max-w-xl items-center justify-between gap-3 p-5" style={mcPanel({ background: MC.warm })}>
        <span data-testid="machine-now" role="img" aria-label={shown.word} className="flex-1 text-center text-8xl leading-none">
          {shown.emoji}
        </span>
        <span aria-hidden className="text-4xl" style={{ animation: made ? 'machine-turn 0.6s ease-out' : undefined }}>
          ⚙️
        </span>
        <button
          type="button"
          onClick={() => say(to.word)}
          aria-label={`Make ${to.word}. Hear it again`}
          className="flex flex-1 touch-manipulation flex-col items-center gap-3 p-3"
          style={mcPanel()}
        >
          <span aria-hidden className="text-7xl leading-none">
            {to.emoji}
          </span>
          <span aria-hidden className="text-3xl leading-none">
            🔊
          </span>
        </button>
      </div>

      <div data-testid="machine-word" className="flex gap-3">
        {[...shown.word].map((letter, i) => {
          const target = found && i === slot
          const tile = `flex h-24 w-24 items-center justify-center rounded-xl border-2 border-mc-ink font-reading text-6xl font-bold text-mc-ink ${target ? 'bg-mc-gold' : 'bg-mc-paper-hi'}`
          if (found) {
            return (
              <span
                key={i}
                data-target={target}
                className={tile}
                style={{ animation: made && target ? 'machine-drop 0.4s ease-out' : undefined }}
              >
                {letter}
              </span>
            )
          }
          const missed = wrong.includes(`slot-${i}`)
          return (
            <button
              key={i}
              type="button"
              aria-label={`Change ${letter}, letter ${i + 1}`}
              disabled={missed}
              onClick={() => tapSlot(i)}
              className={`${tile} touch-manipulation ${missed ? 'opacity-40' : ''}`}
              style={{ animation: missed ? 'cb-shake 0.45s' : undefined }}
            >
              {letter}
            </button>
          )
        })}
      </div>

      {/* The row keeps its height while the letter is being found, so nothing jumps. */}
      <div role="group" aria-label="Letters" className="flex min-h-24 items-center gap-4">
        {found ? (
          choices.map((letter) => {
            const missed = wrong.includes(letter)
            return (
              <button
                key={letter}
                type="button"
                disabled={missed || made}
                onClick={() => tapLetter(letter)}
                className={`flex touch-manipulation items-center justify-center font-reading text-5xl font-bold text-mc-ink ${missed || made ? 'opacity-40' : ''}`}
                style={mcPanel({ width: 96, height: 96, background: MC.core, animation: missed ? 'cb-shake 0.45s' : undefined })}
              >
                {letter}
              </button>
            )
          })
        ) : (
          <p className="font-body text-xl font-bold text-mc-ink">Which letter changes?</p>
        )}
      </div>
    </div>
  )
}

function Finished({ swaps, onPlayAgain, onLevels }: { swaps: Swap[]; onPlayAgain: () => void; onLevels: () => void }) {
  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <CBConfetti />
      <h2 className="font-display text-lg text-mc-ink">You made them all!</h2>
      <ul className="flex flex-wrap justify-center gap-3">
        {swaps.map(({ to }) => (
          <li key={to.word} className="flex w-24 flex-col items-center gap-2 p-3" style={mcPanel()}>
            <span aria-hidden className="text-5xl leading-none">
              {to.emoji}
            </span>
            <span className="font-reading text-2xl font-bold text-mc-ink">{to.word}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-4">
        <button
          type="button"
          onClick={onPlayAgain}
          className="min-h-20 touch-manipulation px-8 font-display text-xs text-mc-ink"
          style={mcPanel({ background: MC.gold })}
        >
          Play again
        </button>
        <button
          type="button"
          onClick={onLevels}
          className="min-h-20 touch-manipulation px-8 font-display text-xs text-mc-ink"
          style={mcPanel()}
        >
          Change level
        </button>
      </div>
    </div>
  )
}
