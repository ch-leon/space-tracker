// src/features/cafe/CafePage.test.tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CafePage } from './CafePage'
import { AppProviders } from '../../contexts/AppProviders'
import { useFamily } from '../../contexts/FamilyContext'
import type { Child } from '../../types'
import type { Ticket } from '../../lib/cafe/types'
import { CBSound } from '../../lib/audio'

vi.mock('../../lib/audio', () => ({ CBSound: { enabled: true, play: vi.fn() } }))
vi.mock('../../lib/cafe/rules', async () => {
  const actual = await vi.importActual<typeof import('../../lib/cafe/rules')>('../../lib/cafe/rules')
  return { ...actual, pickShift: (pool: readonly Ticket[], n: number) => pool.slice(0, n) }
})

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

function seed(children: Child[] = [CHILD_A, CHILD_B]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  return render(
    <AppProviders>
      <CafePage />
    </AppProviders>,
  )
}

function startMatch() {
  fireEvent.click(screen.getByRole('button', { name: /match mode/i }))
}
/** Adds an ingredient to the plate. Task 10 teaches this to cook first when needed. */
function addToPlate(name: string) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^add ${name}$`, 'i') }))
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0, 0))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('CafePage', () => {
  it('shows the crew picker with the first child selected', () => {
    seed()
    renderPage()
    expect(screen.getByRole('group', { name: /player/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('home shows three mode cards; only Match is open for a fresh child', () => {
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /match mode/i })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /checkout mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
  })

  it('unlocks are per child', () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidB: ['recipe'] }))
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: /recipe mode\./i })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('tapping a locked card does nothing', () => {
    seed()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /recipe mode, locked/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument() // still on home
  })

  it('falls back to the first child when the selected one is removed', () => {
    function RemoveBo() {
      const { removeChild } = useFamily()
      return (
        <button type="button" onClick={() => removeChild('kidB')}>
          remove Bo
        </button>
      )
    }
    seed()
    render(
      <AppProviders>
        <RemoveBo />
        <CafePage />
      </AppProviders>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'remove Bo' }))
    expect(screen.queryByRole('button', { name: 'Bo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('match shift: serve is disabled until the plate matches, then serve advances', () => {
    seed()
    renderPage()
    startMatch()
    expect(screen.getByRole('button', { name: /keep building/i })).toBeDisabled()
    // Pip (m1, 3 items) is first in the mocked deal.
    addToPlate('bottom bun')
    addToPlate('patty')
    addToPlate('top bun')
    expect(screen.getByRole('button', { name: /serve it/i })).toBeEnabled()
  })

  it('a wrong tap wobbles the tile and adds nothing', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /add onion/i }))
    expect(screen.queryByRole('button', { name: /take off the onion/i })).not.toBeInTheDocument()
    expect(CBSound.play).toHaveBeenCalledWith('unpop')
  })

  it('undo and tapping a layer both remove it', () => {
    seed()
    renderPage()
    startMatch()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /take off the patty/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
  })

  it('home button returns to the mode picker', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument()
  })
})
