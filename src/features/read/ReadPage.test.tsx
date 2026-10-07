// src/features/read/ReadPage.test.tsx
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReadPage, WIN_STARS } from './ReadPage'
import { AppProviders } from '../../contexts/AppProviders'
import { primeSpeech, speak } from '../../lib/speech'
import { playClip, playSequence } from '../../lib/clips'
import { SENTENCES } from '../../lib/read/content/sentences'
import type { ReadRequest, SceneChoice } from '../../lib/read/pick'
import type { PhonemeId, ReadProgress } from '../../lib/read/types'
import type { Child } from '../../types'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(() => true),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
  primeSpeech: vi.fn(() => true),
}))

vi.mock('../../lib/clips', () => ({
  playClip: vi.fn(async () => {}),
  playSequence: vi.fn(async () => {}),
  preloadClips: vi.fn(),
  unlockAudio: vi.fn(),
}))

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

async function tap(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

/** Let the gobble / spit-out beat finish. */
function finishBeat() {
  act(() => {
    vi.advanceTimersByTime(2000)
  })
}

async function answerAllRight() {
  for (const letter of LETTERS) {
    await tap(`${letter}-right`)
    finishBeat()
  }
}

function bonusFor(childId: string): number | undefined {
  return JSON.parse(localStorage.getItem('st_star_stats') ?? '{}').bonusByDate?.[TODAY]?.[childId]
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0))
  vi.mocked(speak).mockClear()
  vi.mocked(primeSpeech).mockClear()
  vi.mocked(playClip).mockClear()
  vi.mocked(playSequence).mockClear()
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

  it('primes speech inside the PLAY tap', async () => {
    seed()
    renderPage()
    expect(primeSpeech).not.toHaveBeenCalled()
    await tap('▶ PLAY')
    expect(primeSpeech).toHaveBeenCalledTimes(1)
    expect(primeSpeech).toHaveBeenCalledWith({ enabled: true })
  })

  it('a right tap says the picture word after the sound, then moves on', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-right')
    expect(speak).toHaveBeenCalledWith('s-right', expect.objectContaining({ enabled: true }))
    finishBeat()
    expect(screen.getByLabelText('letter a')).toBeInTheDocument()
  })

  it('a wrong tap replays the sound and greys the picture out', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    vi.mocked(playClip).mockClear()
    await tap('s-wrong1')
    expect(playClip).toHaveBeenCalledWith('s')
    finishBeat()
    expect(screen.getByRole('button', { name: 's-wrong1' })).toBeDisabled()
  })

  it('after two wrong taps only the right picture can be tapped', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1')
    finishBeat()
    await tap('s-wrong2')
    finishBeat()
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

  it('records first-try results when the round ends', async () => {
    seed()
    renderPage()
    await tap('▶ PLAY')
    await tap('s-wrong1') // s is no longer first-try
    finishBeat()
    await tap('s-right')
    finishBeat()
    for (const letter of LETTERS.slice(1)) {
      await tap(`${letter}-right`)
      finishBeat()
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
    finishBeat()
    await tap('Play as Bo')
    expect(screen.getByRole('button', { name: '▶ PLAY' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_read_progress')!)).toEqual({})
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
