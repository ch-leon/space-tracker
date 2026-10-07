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
import { playClip, playSequence, preloadClips, unlockAudio } from '../../lib/clips'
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
/** How long the gobble (right) and spit-out (wrong) beats play before the round moves on. */
const RIGHT_MS = 1400
const WRONG_MS = 900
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

  const request = round && round.phase !== 'done' ? currentRequest(round) : null
  const phase = round?.phase ?? null
  const index = round?.index ?? -1
  const wrongTaps = round?.wrongTaps ?? 0
  const requestKey = round ? `${roundIdRef.current}:${index}` : null
  const requestPhoneme = request?.stage === 'sounds' ? request.phoneme : null

  useEffect(() => {
    requestKeyRef.current = requestKey
  }, [requestKey])

  // Move on once the right/wrong beat has played.
  useEffect(() => {
    if (phase !== 'right' && phase !== 'wrong') return
    const t = setTimeout(() => dispatch({ type: 'feedbackDone' }), phase === 'right' ? RIGHT_MS : WRONG_MS)
    return () => clearTimeout(t)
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

  // Leaving mid-sentence shouldn't keep talking over the next screen.
  useEffect(() => () => stopSpeaking(), [])

  const creature = playerId ? creatureFor(playerId) : undefined
  const species = speciesFor(creature?.speciesKey ?? 'gearwolf')
  const mood = phase === 'right' ? 'eat' : phase === 'done' ? 'celebrate' : 'idle'

  function say(text: string) {
    speak(text, { enabled: soundEnabled })
  }

  function choosePlayer(id: string) {
    if (id === playerId) return
    setPlayerId(id)
    dispatch({ type: 'stop' }) // switching child abandons the round: nothing is recorded
    stopSpeaking()
  }

  function play() {
    if (!playerId) return
    unlockAudio() // inside the tap: iOS only unlocks audio during a gesture
    primeSpeech({ enabled: soundEnabled }) // and drops the first utterance spoken outside one
    preloadClips(PHONEMES)
    roundIdRef.current = newId('round')
    setPaysStars(!(wins[todayIso()] ?? []).includes(playerId))
    dispatch({ type: 'start', requests: makeRound(progressFor(playerId)) })
  }

  /** After a right answer, say what was just read. */
  function reinforce(req: ReadRequest) {
    if (req.stage === 'sounds') {
      const word = (req.choices[req.answer] as PictureChoice).word
      const key = requestKey
      // A clip that finishes late (slow load, stalled audio) must not speak over the next request.
      void playClip(req.phoneme).then(() => {
        if (requestKeyRef.current === key) say(word)
      })
    } else if (req.stage === 'words') {
      say(req.word.text)
    } else {
      say(sentenceText(req.sentence))
    }
  }

  function hint(req: ReadRequest, wrong: Choice) {
    if (req.stage === 'sounds') {
      void playClip(req.phoneme)
    } else if (req.stage === 'words') {
      const key = requestKey
      void playSequence(soundOut(req.word), SOUND_OUT_GAP_MS, (i) => {
        if (requestKeyRef.current === key) setLit([i])
      }).then(() => {
        if (requestKeyRef.current === key) setLit([])
      })
    } else if (wrong.kind === 'scene') {
      const positions = sentenceHint(req.sentence, wrong)
      const words = sentenceText(req.sentence).split(' ')
      setLit(positions)
      say(positions.map((k) => words[k]).join(' '))
    }
  }

  function tapChoice(i: number) {
    if (!round || round.phase !== 'asking' || round.disabled.includes(i)) return
    const req = currentRequest(round)
    dispatch({ type: 'tap', choice: i })
    setLit([])
    if (i === req.answer) {
      CBSound.play('pop')
      setChomp((n) => n + 1)
      reinforce(req)
    } else {
      CBSound.play('nope')
      hint(req, req.choices[i])
    }
  }

  function touchLetter(i: number) {
    if (request?.stage === 'words') void playClip(phonemeOf(request.word.text[i]))
  }

  function touchWord(i: number) {
    if (request?.stage === 'sentences') say(sentenceText(request.sentence).split(' ')[i])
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
      <div className="flex items-center gap-2" role="group" aria-label="Player">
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
                ring={playerId === c.id ? MC.gold : MC.ink}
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

      {phase === 'done' && paysStars && <CBConfetti />}
    </div>
  )
}
