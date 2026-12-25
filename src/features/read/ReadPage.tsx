// src/features/read/ReadPage.tsx
import { useEffect, useReducer, useRef, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { useStars } from '../../hooks/useStars'
import { useCreature } from '../../hooks/useCreature'
import { useReadProgress } from '../../hooks/useReadProgress'
import { usePersistentState } from '../../lib/storage'
import { dowOf, todayIso } from '../../lib/date'
import { newId } from '../../lib/id'
import { CBSound } from '../../lib/audio'
import { primeSpeech, speak, stopSpeaking } from '../../lib/speech'
import { playClip, playSequence, preloadClips, stopClips, unlockAudio } from '../../lib/clips'
import { CBConfetti, CBCrewDot, MC, mcPanel } from '../../design-system'
import { PHONEMES, phonemeOf } from '../../lib/read/content/letters'
import { sentenceText } from '../../lib/read/content/sentences'
import { pickRequests, sentenceHint, soundOut, type Choice, type PictureChoice, type ReadRequest } from '../../lib/read/pick'
import { currentRequest, roundReducer, startRound, type RoundEvent, type RoundState } from '../../lib/read/round'
import type { ReadProgress, Stage } from '../../lib/read/types'
import { clipFor, speciesFor } from '../creature/species'
import { ChoiceCard, type CardState } from './ChoiceCard'
import { Companion } from './Companion'
import { Sign } from './Sign'

export const WIN_STARS = 5
/** The shortest the gobble (right) and spit-out (wrong) beats play before the round moves on. */
const RIGHT_MS = 1400
const WRONG_MS = 900
/** A beat also waits for its audio, but never longer than this: iOS can drop a speech `end`. */
export const MAX_FEEDBACK_MS = 4000
const SOUND_OUT_GAP_MS = 250

const STAGE_LABEL: Record<Stage, string> = { sounds: 'LETTERS', words: 'WORDS', sentences: 'SENTENCES' }

type PageEvent = RoundEvent | { type: 'start'; requests: ReadRequest[] } | { type: 'stop' }

function pageReducer(s: RoundState | null, e: PageEvent): RoundState | null {
  if (e.type === 'start') return startRound(e.requests)
  if (e.type === 'stop') return null
  return s ? roundReducer(s, e) : s
}

export interface ReadPageProps {
  /** Builds a round from a child's progress. Tests inject fixed rounds. */
  makeRound?: (progress: ReadProgress) => ReadRequest[]
}

const randomRound = (progress: ReadProgress) => pickRequests(progress, Math.random)

/** Settles when `audio` does, or after `ms`, whichever comes first. */
function capped(audio: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    const timer = setTimeout(done, ms)
    audio.then(done, done)
  })
}

/** Silences the page: clips, a running sound-out and speech. */
function stopAudio() {
  stopClips()
  stopSpeaking()
}

export function ReadPage({ makeRound = randomRound }: ReadPageProps) {
  const { children: crew } = useFamily()
  const { soundEnabled } = useAppSettings()
  const stars = useStars()
  const { creatureFor } = useCreature()
  const { progressFor, saveRound } = useReadProgress()
  const [wins, setWins] = usePersistentState<Record<string, string[]>>('st_read_wins', {})
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)
  const [round, dispatch] = useReducer(pageReducer, null)
  const [lit, setLit] = useState<number[]>([])
  const [chomp, setChomp] = useState(0)
  // Frozen when the round starts, so the celebration doesn't flip once the win is recorded.
  const [paysStars, setPaysStars] = useState(false)
  const roundIdRef = useRef('')
  const completedRef = useRef<string | null>(null)
  const requestKeyRef = useRef<string | null>(null)
  // The latest tap's feedback audio (capped); its beat waits for it.
  const feedbackRef = useRef<Promise<void>>(Promise.resolve())
  // Speech follows the sound toggle as it is when it speaks, not as it was at the tap.
  const soundRef = useRef(soundEnabled)

  const request = round && round.phase !== 'done' ? currentRequest(round) : null
  const phase = round?.phase ?? null
  const index = round?.index ?? -1
  const wrongTaps = round?.wrongTaps ?? 0
  const requestKey = round ? `${roundIdRef.current}:${index}` : null
  const requestPhoneme = request?.stage === 'sounds' ? request.phoneme : null

  useEffect(() => {
    requestKeyRef.current = requestKey
  }, [requestKey])

  useEffect(() => {
    soundRef.current = soundEnabled
  }, [soundEnabled])

  // Move on once the right/wrong beat has played AND its audio has finished, so feedback never
  // talks over the next request or tap. A beat cut short (new round, other child) never moves on.
  useEffect(() => {
    if (phase !== 'right' && phase !== 'wrong') return
    let live = true
    let waiting = 2 // the beat and its audio
    const finish = () => {
      waiting -= 1
      if (live && waiting === 0) dispatch({ type: 'feedbackDone' })
    }
    const timer = setTimeout(finish, phase === 'right' ? RIGHT_MS : WRONG_MS)
    void feedbackRef.current.then(finish)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [phase, index, wrongTaps])

  // Each new request: clear hint highlights; at the letter stage, play the sound once.
  useEffect(() => {
    if (!requestKey) return
    setLit([])
    if (requestPhoneme) void playClip(requestPhoneme)
  }, [requestKey, requestPhoneme])

  // A completed round: record progress, pay stars once per child per day, celebrate.
  useEffect(() => {
    if (!round || round.phase !== 'done' || !playerId || round.results.length === 0) return
    if (completedRef.current === roundIdRef.current) return
    completedRef.current = roundIdRef.current
    saveRound(playerId, round.results, roundIdRef.current)
    CBSound.play('fanfare')
    const date = todayIso()
    if (paysStars && !(wins[date] ?? []).includes(playerId)) {
      stars.addBonusStars(playerId, WIN_STARS, dowOf(), date)
      setWins((prev) => ({ ...prev, [date]: [...(prev[date] ?? []), playerId] }))
    }
  }, [round, playerId, paysStars, wins, stars, saveRound, setWins])

  // Leaving the page silences it, and a clip still finishing can't speak over the next screen.
  // StrictMode's remount is safe: the effect above sets the request key again.
  useEffect(
    () => () => {
      requestKeyRef.current = null
      stopAudio()
    },
    [],
  )

  const creature = playerId ? creatureFor(playerId) : undefined
  const species = speciesFor(creature?.speciesKey ?? 'gearwolf')
  const mood = phase === 'right' ? 'eat' : phase === 'done' ? 'celebrate' : 'idle'

  /** Speaks with the sound setting as it is now. Settles when the speech ends, at once if none. */
  function say(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (!speak(text, { enabled: soundRef.current, onEnd: () => resolve() })) resolve()
    })
  }

  function choosePlayer(id: string) {
    if (id === playerId) return
    setPlayerId(id)
    dispatch({ type: 'stop' }) // switching child abandons the round: nothing is recorded
    requestKeyRef.current = null // nothing still finishing may speak (the stop below ends clips at once)
    stopAudio()
  }

  function play() {
    if (!playerId) return
    requestKeyRef.current = null // nothing from before may speak into this round
    stopAudio() // first: stopping speech after the primer below would cancel it
    unlockAudio() // inside the tap: iOS only unlocks audio during a gesture
    primeSpeech({ enabled: true }) // and drops the first utterance spoken outside one; silent, so always
    preloadClips(PHONEMES)
    roundIdRef.current = newId('round')
    setPaysStars(!(wins[todayIso()] ?? []).includes(playerId))
    dispatch({ type: 'start', requests: makeRound(progressFor(playerId)) })
  }

  /** After a right answer, say what was just read. Settles when that audio is done. */
  function reinforce(req: ReadRequest): Promise<void> {
    if (req.stage === 'sounds') {
      const word = (req.choices[req.answer] as PictureChoice).word
      const key = requestKey
      // A clip that finishes late (slow load, stalled audio) must not speak over the next request.
      return playClip(req.phoneme).then(() => (requestKeyRef.current === key ? say(word) : undefined))
    }
    if (req.stage === 'words') return say(req.word.text)
    return say(sentenceText(req.sentence))
  }

  /** After a wrong answer, help. Settles when that audio is done. */
  function hint(req: ReadRequest, wrong: Choice): Promise<void> {
    if (req.stage === 'sounds') return playClip(req.phoneme)
    if (req.stage === 'words') {
      const key = requestKey
      return playSequence(soundOut(req.word), SOUND_OUT_GAP_MS, (i) => {
        if (requestKeyRef.current === key) setLit([i])
      }).then(() => {
        if (requestKeyRef.current === key) setLit([])
      })
    }
    if (wrong.kind !== 'scene') return Promise.resolve()
    const positions = sentenceHint(req.sentence, wrong)
    const words = sentenceText(req.sentence).split(' ')
    setLit(positions)
    return say(positions.map((k) => words[k]).join(' '))
  }

  function tapChoice(i: number) {
    if (!round || round.phase !== 'asking' || round.disabled.includes(i)) return
    const req = currentRequest(round)
    dispatch({ type: 'tap', choice: i })
    setLit([])
    let audio: Promise<void>
    if (i === req.answer) {
      CBSound.play('pop')
      setChomp((n) => n + 1)
      audio = reinforce(req)
    } else {
      CBSound.play('nope')
      audio = hint(req, req.choices[i])
    }
    feedbackRef.current = capped(audio, MAX_FEEDBACK_MS) // the beat waits for it
  }

  function touchLetter(i: number) {
    if (request?.stage === 'words') void playClip(phonemeOf(request.word.text[i]))
  }

  function touchWord(i: number) {
    if (request?.stage === 'sentences') void say(sentenceText(request.sentence).split(' ')[i])
  }

  function replay() {
    if (request?.stage === 'sounds') void playClip(request.phoneme)
  }

  function cardState(i: number): CardState {
    if (!round) return 'idle'
    if (round.tapped === i && round.phase === 'right') return 'gobbled'
    if (round.tapped === i && round.phase === 'wrong') return 'spat'
    if (round.disabled.includes(i)) return 'disabled'
    return 'idle'
  }

  return (
    <div data-testid="read-page" className="mx-auto flex max-w-2xl select-none flex-col gap-4 [-webkit-touch-callout:none]">
      <div className="flex items-center gap-3 p-1" role="group" aria-label="Player">
        {crew.map((c) => {
          const sp = speciesFor(creatureFor(c.id)?.speciesKey ?? 'gearwolf')
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => choosePlayer(c.id)}
              aria-pressed={playerId === c.id}
              aria-label={`Play as ${c.name}`}
              title={c.name}
              className="flex h-16 w-16 items-center justify-center"
            >
              <CBCrewDot
                child={c}
                size={52}
                selected={playerId === c.id}
                tint={c.color}
                companion={{ idle: clipFor(sp, 'idle'), celebrate: clipFor(sp, 'celebrate'), emoji: sp.emoji }}
              />
            </button>
          )
        })}
        {playerId && <span className="ml-auto font-display text-sm text-mc-mute">{STAGE_LABEL[progressFor(playerId).stage]}</span>}
      </div>

      {crew.length === 0 && <p className="text-center font-body text-mc-mute">Add a hero in Family HQ to start reading.</p>}

      {request && <Sign request={request} lit={lit} onLetter={touchLetter} onWord={touchWord} onReplay={replay} />}

      <Companion species={species} name={creature?.name} mood={mood} chompKey={chomp} />

      {round && request && (
        <div className="flex flex-wrap justify-center gap-4" role="group" aria-label="Choices">
          {request.choices.map((choice, i) => (
            <ChoiceCard key={`${requestKey}-${i}`} choice={choice} state={cardState(i)} onTap={() => tapChoice(i)} />
          ))}
        </div>
      )}

      {phase === 'done' && (
        <p role="status" className="text-center font-display text-3xl text-mc-ink">
          {paysStars ? `YUM! ★ +${WIN_STARS}` : 'YUM! NICE READING!'}
        </p>
      )}

      {(phase === null || phase === 'done') && playerId && (
        <div className="flex justify-center">
          <button type="button" onClick={play} className="h-20 min-w-48 px-8 font-display text-3xl text-mc-ink" style={mcPanel({ background: MC.gold })}>
            {phase === 'done' ? '▶ PLAY AGAIN' : '▶ PLAY'}
          </button>
        </div>
      )}

      {phase === 'done' && <CBConfetti />}
    </div>
  )
}
