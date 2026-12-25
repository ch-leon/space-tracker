import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import * as starsHook from '../../hooks/useStars'
import { speak } from '../../lib/speech'
import type { Swap } from '../../lib/spell/machine'
import { MADE_MS, WordMachinePage } from './WordMachinePage'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(() => true),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
  primeSpeech: vi.fn(() => false),
}))

const CAT = { word: 'cat', emoji: '🐱' }
const HAT = { word: 'hat', emoji: '🎩' }
const HOT = { word: 'hot', emoji: '🥵' }
const SWAPS: Swap[] = [
  { from: CAT, to: HAT, slot: 0, choices: ['m', 'h', 's'] },
  { from: HAT, to: HOT, slot: 1, choices: ['o', 'e', 'i'] },
]

const makeRound = vi.fn(() => SWAPS)

function start(level: RegExp) {
  render(
    <AppProviders>
      <WordMachinePage makeRound={makeRound} />
    </AppProviders>,
  )
  tap(level)
}

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const settle = () => act(() => vi.advanceTimersByTime(MADE_MS))
const word = () => screen.getByTestId('machine-word')

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  vi.mocked(speak).mockClear()
  makeRound.mockClear()
})
afterEach(() => vi.useRealTimers())

describe('WordMachinePage', () => {
  it('reads a level out without starting it', () => {
    render(
      <AppProviders>
        <WordMachinePage makeRound={makeRound} />
      </AppProviders>,
    )
    tap(/hear about rhymes/i)
    expect(speak).toHaveBeenLastCalledWith('Change the first letter', expect.objectContaining({ enabled: true }))
    expect(makeRound).not.toHaveBeenCalled()
  })

  it('starts the level that was tapped and says what to make', () => {
    start(/^rhymes/i)
    expect(makeRound).toHaveBeenCalledWith(1)
    expect(word()).toHaveTextContent('cat')
    expect(speak).toHaveBeenLastCalledWith('Turn cat into hat', expect.objectContaining({ enabled: true }))
  })

  it('swaps the letter, shows the new picture, then moves on', () => {
    start(/^rhymes/i)
    tap('h')
    expect(word()).toHaveTextContent('hat')
    expect(screen.getByTestId('machine-now')).toHaveTextContent('🎩')
    expect(speak).toHaveBeenLastCalledWith('hat', expect.anything())
    settle()
    expect(screen.getByRole('img', { name: 'Words made, 1 of 2' })).toBeInTheDocument()
    expect(speak).toHaveBeenLastCalledWith('Turn hat into hot', expect.anything())
  })

  it('a wrong letter is put aside and the word stays as it was', () => {
    start(/^rhymes/i)
    tap('m')
    expect(screen.getByRole('button', { name: 'm' })).toBeDisabled()
    expect(word()).toHaveTextContent('cat')
    expect(speak).toHaveBeenLastCalledWith('hat', expect.anything())
    expect(screen.queryByText(/wrong|fail/i)).not.toBeInTheDocument()
    tap('h')
    expect(word()).toHaveTextContent('hat')
  })

  it('level 3 asks for the changing letter before offering letters', () => {
    start(/^find it/i)
    const letters = screen.getByRole('group', { name: 'Letters' })
    expect(within(letters).queryAllByRole('button')).toHaveLength(0)
    tap(/change t/i)
    expect(screen.getByRole('button', { name: /change t/i })).toBeDisabled()
    expect(within(letters).queryAllByRole('button')).toHaveLength(0)
    tap(/change c/i)
    expect(within(letters).getAllByRole('button')).toHaveLength(3)
  })

  it('stays quiet when sound is off', () => {
    localStorage.setItem('st_sound', 'false')
    start(/^rhymes/i)
    expect(speak).toHaveBeenLastCalledWith('Turn cat into hat', expect.objectContaining({ enabled: false }))
  })

  it('ends by showing the words made, awards no stars, and can go again or change level', () => {
    const useStars = vi.spyOn(starsHook, 'useStars')
    start(/^mix up/i)
    tap('h')
    settle()
    tap('o')
    settle()
    expect(screen.getByRole('heading', { name: /you made them all/i })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['🎩hat', '🥵hot'])
    expect(useStars).not.toHaveBeenCalled()
    useStars.mockRestore()

    tap(/play again/i)
    expect(makeRound).toHaveBeenLastCalledWith(2)
    expect(word()).toHaveTextContent('cat')
    tap('h')
    settle()
    tap('o')
    settle()
    tap(/change level/i)
    expect(screen.getByRole('button', { name: /^find it/i })).toBeInTheDocument()
  })
})
