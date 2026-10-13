// src/features/read/ReadPage.test.tsx
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_FEEDBACK_MS, ReadPage, WIN_STARS } from './ReadPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { primeSpeech, speak, stopSpeaking, type SpeakOptions } from '../../lib/speech'
import { playClip, playSequence, stopClips } from '../../lib/clips'
import { SENTENCES } from '../../lib/read/content/sentences'
import type { ReadRequest, SceneChoice } from '../../lib/read/pick'
import type { PhonemeId, ReadProgress } from '../../lib/read/types'
import type { Child } from '../../types'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
  primeSpeech: vi.fn(() => true),
}))

vi.mock('../../lib/clips', () => ({
  playClip: vi.fn(),
  playSequence: vi.fn(),
  preloadClips: vi.fn(),
  unlockAudio: vi.fn(),
  stopClips: vi.fn(),
}))

/** A browser that speaks at once: when sound is on, the utterance is queued (true) and ends. */
function speakAndEnd(_text: string, opts: SpeakOptions): boolean {
  if (!opts.enabled) return false
  opts.onEnd?.()
  return true
}

const AVA: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const BO: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }
const TODAY = '2026-10-07'
const LETTERS = ['s', 'a', 't', 'p', 'i'] as const

function seed(children: Child[] = [AVA, BO]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

/** Five letter requests. Choice 0 ("<letter>-right") is always right. */
function lettersRound(): ReadRequest[] {
  return LETTERS.map(
    (letter): ReadRequest => ({
      stage: 'sounds',
      itemId: `letter-${letter}`,
      letter,
      phoneme: letter as PhonemeId,
      answer: 0,
      choices: [
        { kind: 'picture', word: `${letter}-right`, emoji: '✅' },
        { kind: 'picture', word: `${letter}-wrong1`, emoji: '❌' },
        { kind: 'picture', word: `${letter}-wrong2`, emoji: '⭕' },
      ],
    }),
  )
}

function wordsRound(): ReadRequest[] {
  return Array.from(
    { length: 5 },
    (): ReadRequest => ({
      stage: 'words',
      itemId: 'word-pig',
      word: { text: 'pig', emoji: '🐷' },
      answer: 0,
      choices: [
        { kind: 'picture', word: 'pig', emoji: '🐷' },
        { kind: 'picture', word: 'pin', emoji: '📌' },
        { kind: 'picture', word: 'dog', emoji: '🐶' },
      ],
    }),
  )
}

function sentencesRound(): ReadRequest[] {
  const target: SceneChoice = { kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' }
  return Array.from(
    { length: 5 },
    (): ReadRequest => ({
      stage: 'sentences',
      itemId: 'sentence-s01',
      sentence: SENTENCES[0], // the cat is in the box
      answer: 0,
      choices: [target, { ...target, relation: 'on' }, { ...target, animal: 'dog' }],
    }),
  )
}

function renderPage(makeRound: (p: ReadProgress) => ReadRequest[] = lettersRound) {
  return render(
    <AppProviders>
      <ReadPage makeRound={makeRound} />
    </AppProviders>,
  )
}

/** Stands in for the header's sound toggle. */
function MuteButton() {
  const { setSoundEnabled } = useAppSettings()
  return (
    <button type="button" onClick={() => setSoundEnabled(false)}>
      mute
    </button>
  )
}

async function tap(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

/** Let time pass, and whatever was waiting on it run. */
async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

/** Let the gobble / spit-out beat, and its audio, finish. */
async function finishBeat() {
  await wait(2000)
}

async function answerAllRight() {
  for (const letter of LETTERS) {
    await tap(`${letter}-right`)
    await finishBeat()
  }
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => (resolve = r))
  return { promise, resolve }
}

function bonusFor(childId: string): number | undefined {
  return JSON.parse(localStorage.getItem('st_star_stats') ?? '{}').bonusByDate?.[TODAY]?.[childId]
}

function confettiIsShowing(container: HTMLElement) {
  return container.querySelector('[aria-hidden].fixed') !== null
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0))
  vi.mocked(speak).mockReset().mockImplementation(speakAndEnd)
  vi.mocked(stopSpeaking).mockClear()
  vi.mocked(primeSpeech).mockClear()
  vi.mocked(playClip).mockReset().mockImplementation(async () => {})
  vi.mocked(playSequence).mockReset().mockImplementation(async () => {})
  vi.mocked(stopClips).mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ReadPage', () => {
  it('plays the letter sound when a request appears', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    expect(screen.getByLabelText('letter s')).toBeInTheDocument()
    expect(playClip).toHaveBeenCalledWith('s')
  })

  it('PLAY stops old audio, then primes speech, even with sound off', async () => {
    seed()
    localStorage.setItem('st_sound', 'false')
    renderPage()
    vi.mocked(stopSpeaking).mockClear()
    expect(primeSpeech).not.toHaveBeenCalled()
    await tap('▶ PLAY')
    expect(stopClips).toHaveBeenCalledTimes(1)
    expect(stopSpeaking).toHaveBeenCalledTimes(1)
    // The primer is silent, so it always runs: a round started muted still unlocks iOS speech.
    expect(primeSpeech).toHaveBeenCalledTimes(1)
    expect(primeSpeech).toHaveBeenCalledWith({ enabled: true })
    // It runs after the stop: stopping speech after priming would cancel the primer.
    expect(vi.mocked(stopSpeaking).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(primeSpeech).mock.invocationCallOrder[0],
    )
  })

  it('a right tap says the picture word after the sound, then moves on', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-right')
    expect(speak).toHaveBeenCalledWith('s-right', expect.objectContaining({ enabled: true }))
    await finishBeat()
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
  })

  it('the picture word waits for the letter clip', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    const clip = deferred()
    vi.mocked(playClip).mockImplementationOnce(() => clip.promise) // the reinforcement clip
    await tap('s-right')
    expect(speak).not.toHaveBeenCalledWith('s-right', expect.anything())
    await act(async () => clip.resolve())
    expect(speak).toHaveBeenCalledWith('s-right', expect.objectContaining({ enabled: true }))
  })

  it('the picture word is never spoken once the round has moved on', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    const clip = deferred()
    vi.mocked(playClip).mockImplementationOnce(() => clip.promise) // a reinforcement clip that stalls
    await tap('s-right')
    await wait(MAX_FEEDBACK_MS) // the beat stops waiting for it
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
    await act(async () => clip.resolve()) // it ends at last
    expect(speak).not.toHaveBeenCalledWith('s-right', expect.anything())
  })

  it('a right beat waits for the picture word to be spoken before moving on', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    let finishWord = () => {}
    vi.mocked(speak).mockImplementation((_text, opts) => {
      finishWord = () => opts.onEnd?.()
      return true
    })
    await tap('s-right')
    await wait(2000) // well past the 1.4 s beat: the word is still being spoken
    expect(screen.getByLabelText('letter s')).toBeInTheDocument()
    await act(async () => finishWord())
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
  })

  it('a right beat moves on at the cap if the speech never reports its end', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    vi.mocked(speak).mockImplementation(() => true) // queued, but `end` never comes (iOS can drop it)
    await tap('s-right')
    await wait(MAX_FEEDBACK_MS - 100)
    expect(screen.getByLabelText('letter s')).toBeInTheDocument()
    await wait(100)
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
  })

  it('a wrong tap replays the sound and greys the picture out', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    vi.mocked(playClip).mockClear()
    await tap('s-wrong1')
    expect(playClip).toHaveBeenCalledWith('s')
    await finishBeat()
    expect(screen.getByRole('button', { name: 's-wrong1' })).toBeDisabled()
  })

  it('after two wrong taps only the right picture can be tapped', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1')
    await finishBeat()
    await tap('s-wrong2')
    await finishBeat()
    expect(screen.getByRole('button', { name: 's-wrong1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 's-wrong2' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 's-right' })).toBeEnabled()
  })

  it(`a finished round pays ★${WIN_STARS} once per child per day`, async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent(`YUM! ★ +${WIN_STARS}`)
    expect(bonusFor('kidA')).toBe(WIN_STARS)
    expect(JSON.parse(localStorage.getItem('st_read_wins')!)).toEqual({ [TODAY]: ['kidA'] })

    await tap('▶ PLAY AGAIN') // same child, same day: no more stars
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent('YUM! NICE READING!')
    expect(bonusFor('kidA')).toBe(WIN_STARS)

    await tap('Play as Bo') // another child is paid
    await tap('▶ PLAY')
    await answerAllRight()
    expect(bonusFor('kidB')).toBe(WIN_STARS)
  })

  it('every finished round gets confetti; only a paying one says ★', async () => {
    seed()
    const { container } = renderPage()
    await tap('▶ PLAY')
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent(`YUM! ★ +${WIN_STARS}`)
    expect(confettiIsShowing(container)).toBe(true)

    await tap('▶ PLAY AGAIN') // same child, same day: no stars this time
    expect(confettiIsShowing(container)).toBe(false)
    await answerAllRight()
    expect(screen.getByRole('status')).toHaveTextContent('YUM! NICE READING!')
    expect(confettiIsShowing(container)).toBe(true)
  })

  it('records first-try results when the round ends', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1') // s is no longer first-try
    await finishBeat()
    await tap('s-right')
    await finishBeat()
    for (const letter of LETTERS.slice(1)) {
      await tap(`${letter}-right`)
      await finishBeat()
    }
    const progress = JSON.parse(localStorage.getItem('st_read_progress')!).kidA
    expect(progress.firstTry['letter-s']).toBeUndefined()
    expect(progress.firstTry['letter-a']).toHaveLength(1)
  })

  it('switching child mid-round abandons it without recording anything', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-right')
    await finishBeat()
    await tap('Play as Bo')
    expect(screen.getByRole('button', { name: '▶ PLAY' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_read_progress')!)).toEqual({})
  })

  it('switching child stops clips and speech, and a stopped clip says nothing', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    const clip = deferred()
    vi.mocked(playClip).mockImplementationOnce(() => clip.promise)
    await tap('s-right') // the reinforcement clip is playing...
    vi.mocked(stopClips).mockImplementation(() => clip.resolve()) // ...and, stopped, resolves at once
    vi.mocked(stopSpeaking).mockClear()
    await tap('Play as Bo')
    expect(stopClips).toHaveBeenCalled()
    expect(stopSpeaking).toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalledWith('s-right', expect.anything())
  })

  it('leaving the page stops clips and speech, and a stopped clip says nothing', async () => {
    seed()
    const { unmount } = renderPage()
    await tap('▶ PLAY')
    const clip = deferred()
    vi.mocked(playClip).mockImplementationOnce(() => clip.promise)
    await tap('s-right') // the reinforcement clip is playing...
    vi.mocked(stopClips).mockImplementation(() => clip.resolve()) // ...and, stopped, resolves at once
    vi.mocked(stopSpeaking).mockClear()
    unmount()
    await act(async () => {}) // let anything the stopped clip set off run
    expect(stopClips).toHaveBeenCalled()
    expect(stopSpeaking).toHaveBeenCalled()
    expect(speak).not.toHaveBeenCalledWith('s-right', expect.anything())
  })

  it('muting while the letter clip plays means the picture word is not spoken', async () => {
    seed()
    render(
      <AppProviders>
        <MuteButton />
        <ReadPage makeRound={lettersRound} />
      </AppProviders>,
    )
    await tap('▶ PLAY')
    const clip = deferred()
    vi.mocked(playClip).mockImplementationOnce(() => clip.promise)
    await tap('s-right')
    await tap('mute')
    await act(async () => clip.resolve())
    expect(speak).not.toHaveBeenCalledWith('s-right', expect.objectContaining({ enabled: true }))
  })

  it("builds the round from the chosen child's level", async () => {
    seed()
    localStorage.setItem('st_read_progress', JSON.stringify({ kidB: { stage: 'words', unlocked: 2, firstTry: {} } }))
    const makeRound = vi.fn(wordsRound)
    renderPage(makeRound)
    await tap('Play as Bo')
    await tap('▶ PLAY')
    expect(makeRound).toHaveBeenCalledWith({ stage: 'words', unlocked: 2, firstTry: {} })
  })

  it('blending: touching a letter plays its sound; a wrong tap sounds the word out', async () => {
    seed()
    renderPage(wordsRound)
    await tap('▶ PLAY')
    act(() => {
      fireEvent.pointerDown(screen.getByRole('button', { name: 'letter i' }))
    })
    expect(playClip).toHaveBeenCalledWith('i')
    await tap('pin')
    expect(playSequence).toHaveBeenCalledWith(['p', 'i', 'g'], 250, expect.any(Function))
  })

  it('blending without audio (muted, no clips): every tile lights in turn, the last one too', async () => {
    const real = await vi.importActual<typeof import('../../lib/clips')>('../../lib/clips')
    vi.mocked(playSequence).mockImplementation(real.playSequence) // jsdom has no Web Audio: clips settle at once
    seed()
    renderPage(wordsRound)
    await tap('▶ PLAY')
    const lit = () => screen.getAllByRole('button', { name: /^letter / }).map((b) => b.hasAttribute('data-lit'))
    await tap('pin') // wrong: p-i-g is sounded out
    expect(lit()).toEqual([true, false, false])
    await wait(250)
    expect(lit()).toEqual([false, true, false])
    await wait(250)
    expect(lit()).toEqual([false, false, true]) // the last tile gets its gap too
    await wait(250)
    expect(lit()).toEqual([false, false, false])
  })

  it('blending: taps stay closed until the sound-out has finished', async () => {
    seed()
    renderPage(wordsRound)
    await tap('▶ PLAY')
    const soundOut = deferred()
    vi.mocked(playSequence).mockImplementationOnce(() => soundOut.promise)
    await tap('pin') // wrong: p-i-g is sounded out
    await wait(2000) // well past the 0.9 s beat: still sounding out
    await tap('dog')
    expect(playSequence).toHaveBeenCalledTimes(1) // no second sound-out over the first
    expect(screen.getByRole('button', { name: 'dog' })).toBeEnabled()
    await act(async () => soundOut.resolve())
    await tap('dog')
    expect(playSequence).toHaveBeenCalledTimes(2)
  })

  it('sentences: touching a word says it; a wrong position lights the position word', async () => {
    seed()
    renderPage(sentencesRound)
    await tap('▶ PLAY')
    act(() => {
      fireEvent.pointerDown(screen.getByRole('button', { name: 'word cat' }))
    })
    expect(speak).toHaveBeenCalledWith('cat', expect.objectContaining({ enabled: true }))
    await tap('cat on box')
    expect(speak).toHaveBeenCalledWith('in', expect.objectContaining({ enabled: true }))
    expect(screen.getByRole('button', { name: 'word in' })).toHaveAttribute('data-lit', 'true')
  })
})
