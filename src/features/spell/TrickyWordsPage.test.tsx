import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import * as starsHook from '../../hooks/useStars'
import { speak } from '../../lib/speech'
import type { TrickyWord } from '../../lib/spell/trickyWords'
import { SPELT_MS, TrickyWordsPage } from './TrickyWordsPage'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(() => true),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
  primeSpeech: vi.fn(() => false),
}))

const WORDS: TrickyWord[] = [
  { word: 'said', tricky: [1, 2], sentence: 'Dad said yes.' },
  { word: 'was', tricky: [1], sentence: 'It was a big dog.' },
]
const makeRound = vi.fn(() => WORDS)

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const settle = () => act(() => vi.advanceTimersByTime(SPELT_MS))
const word = () => screen.getByTestId('tricky-word')
const spell = (letters: string) => [...letters].forEach((letter) => tap(letter))

function start() {
  render(
    <AppProviders>
      <TrickyWordsPage makeRound={makeRound} />
    </AppProviders>,
  )
  tap(/^level 2/i)
}

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.mocked(speak).mockClear()
  makeRound.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('TrickyWordsPage', () => {
  it('shows the word with its tricky letters marked and reads it in a sentence', () => {
    start()
    expect(makeRound).toHaveBeenCalledWith(2)
    expect(word()).toHaveTextContent('said')
    expect([...word().querySelectorAll('[data-tricky="true"]')].map((el) => el.textContent)).toEqual(['a', 'i'])
    expect(speak).toHaveBeenLastCalledWith('said. Dad said yes.', expect.objectContaining({ enabled: true }))
    expect(screen.queryByRole('group', { name: 'Letters' })).not.toBeInTheDocument()
  })

  it('hiding takes the word off the screen, including from the sentence', () => {
    start()
    tap(/hide it/i)
    expect(word()).toHaveTextContent('')
    expect(word().querySelectorAll('[data-tricky="true"]')).toHaveLength(0)
    expect(screen.getByTestId('tricky-sentence')).toHaveTextContent('Dad ____ yes.')
    expect(screen.getByRole('group', { name: 'Letters' })).toBeInTheDocument()
  })

  it('a wrong letter wobbles and changes nothing', () => {
    start()
    tap(/hide it/i)
    tap('d')
    expect(screen.getByRole('button', { name: 'd' })).toHaveAttribute('data-wobble', 'true')
    expect(word()).toHaveTextContent('')
  })

  it('peeking shows the word again and keeps the letters already placed', () => {
    start()
    tap(/hide it/i)
    spell('sa')
    tap(/peek/i)
    expect(word()).toHaveTextContent('said')
    tap(/hide it/i)
    expect(word().textContent).toBe('sa')
  })

  it('finishes a round, awards no stars, and can go again or change level', () => {
    const useStars = vi.spyOn(starsHook, 'useStars')
    start()
    tap(/hide it/i)
    spell('said')
    expect(speak).toHaveBeenLastCalledWith('said', expect.anything())
    settle()
    expect(screen.getByRole('img', { name: 'Words made, 1 of 2' })).toBeInTheDocument()
    tap(/hide it/i)
    spell('was')
    settle()
    expect(screen.getByRole('heading', { name: /you spelt them all/i })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['said', 'was'])
    expect(useStars).not.toHaveBeenCalled()
    useStars.mockRestore()
    tap(/play again/i)
    expect(word()).toHaveTextContent('said')
  })
})
