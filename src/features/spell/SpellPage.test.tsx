import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import * as starsHook from '../../hooks/useStars'
import { speak } from '../../lib/speech'
import type { SpellPrompt } from '../../lib/spell/round'
import { SpellPage } from './SpellPage'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(() => true),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
  primeSpeech: vi.fn(() => false),
}))

function prompt(word: string, emoji: string, distractor: string): SpellPrompt {
  return {
    word: { word, emoji },
    tiles: [
      ...word.split('').map((letter, index) => ({ id: `${word}-${letter}-${index}`, letter })),
      { id: `${word}-no-${distractor}`, letter: distractor },
    ],
  }
}

const CHALLENGES: SpellPrompt[] = [
  prompt('cat', '🐱', 'x'),
  prompt('dog', '🐶', 'q'),
  prompt('sun', '☀️', 'm'),
  prompt('bus', '🚌', 'k'),
  prompt('hat', '🎩', 'p'),
]

function renderGame() {
  return render(
    <AppProviders>
      <SpellPage challenges={CHALLENGES} />
    </AppProviders>,
  )
}

async function spell(word: string) {
  const user = userEvent.setup()
  for (const letter of word) {
    await user.click(screen.getByRole('button', { name: letter.toUpperCase() }))
  }
  return user
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(speak).mockClear()
  vi.mocked(speak).mockReturnValue(true)
})

describe('SpellPage', () => {
  it('shows the picture, reads the word, and offers big letter tiles', () => {
    renderGame()
    expect(screen.getByTestId('spell-picture')).toHaveTextContent('🐱')
    expect(speak).toHaveBeenCalledWith('cat', expect.objectContaining({ enabled: true }))
    for (const name of ['C', 'A', 'T', 'X']) {
      const tile = screen.getByRole('button', { name })
      expect(tile.className).toContain('min-h-20')
      expect(tile.className).toContain('min-w-20')
    }
    expect(screen.getByRole('button', { name: /hear the word again/i }).className).toContain('min-h-20')
    expect(screen.getByRole('img', { name: 'Rocket fuel, 0 of 5' })).toBeInTheDocument()
  })

  it('reads the word again when the replay button is tapped', async () => {
    const user = userEvent.setup()
    renderGame()
    vi.mocked(speak).mockClear()
    await user.click(screen.getByRole('button', { name: /hear the word again/i }))
    expect(speak).toHaveBeenCalledWith('cat', expect.objectContaining({ enabled: true }))
  })

  it('stays playable when speech is unavailable', async () => {
    vi.mocked(speak).mockImplementation(() => {
      throw new Error('speechSynthesis missing')
    })
    renderGame()
    await spell('cat')
    expect(screen.getByTestId('spell-picture')).toHaveTextContent('🐶')
  })

  it('does not read the word aloud when sound is off', () => {
    localStorage.setItem('st_sound', 'false')
    renderGame()
    expect(speak).toHaveBeenCalledWith('cat', expect.objectContaining({ enabled: false }))
  })

  it('wobbles a wrong tile back and keeps the word empty', async () => {
    const user = userEvent.setup()
    renderGame()
    await user.click(screen.getByRole('button', { name: 'X' }))
    expect(screen.getByRole('button', { name: 'X' })).toHaveAttribute('data-wobble', 'true')
    expect(screen.getByTestId('spell-built')).toHaveTextContent('')
    expect(screen.getByRole('img', { name: 'Rocket fuel, 0 of 5' })).toBeInTheDocument()
    expect(screen.queryByText(/wrong|fail|try again/i)).not.toBeInTheDocument()
  })

  it('builds the word from taps and fuels the rocket, one word at a time', async () => {
    renderGame()
    await spell('cat')
    expect(screen.getByTestId('spell-picture')).toHaveTextContent('🐶')
    expect(screen.getByRole('img', { name: 'Rocket fuel, 1 of 5' })).toBeInTheDocument()
    expect(speak).toHaveBeenCalledWith('dog', expect.objectContaining({ enabled: true }))
  })

  it('launches after five words and can play again, awarding no stars', async () => {
    const useStars = vi.spyOn(starsHook, 'useStars')
    const user = userEvent.setup()
    renderGame()
    await spell('cat')
    await spell('dog')
    await spell('sun')
    await spell('bus')
    await spell('hat')

    expect(screen.getByRole('heading', { name: /blast off/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Rocket fuel, 5 of 5' })).toBeInTheDocument()
    expect(screen.queryByText(/star/i)).not.toBeInTheDocument()
    expect(useStars).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByTestId('spell-picture')).toHaveTextContent('🐱')
    expect(screen.getByRole('img', { name: 'Rocket fuel, 0 of 5' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /blast off/i })).not.toBeInTheDocument()
    useStars.mockRestore()
  })
})
