import type { ReactNode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DaysPage } from './DaysPage'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'
import type { Child } from '../../types'

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }

// 2026-06-17 is a confirmed Wednesday (see date.test.ts) -> Tue/Wed/Thu is the answer.
const FIXED_TODAY = new Date(2026, 5, 17)

function seed(children: Child[] = [CHILD_A]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  const Providers = ({ children }: { children: ReactNode }) => (
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>
  )
  return render(
    <Providers>
      <DaysPage />
    </Providers>,
  )
}

function tapTray(day: string) {
  act(() => fireEvent.click(screen.getByTitle(day)))
}

function tapSlot(label: RegExp) {
  act(() => fireEvent.click(screen.getByRole('button', { name: label })))
}

function confettiIsShowing(container: HTMLElement) {
  return container.querySelector('[aria-hidden].fixed') !== null
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(FIXED_TODAY)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('DaysPage', () => {
  it('renders all 7 day stickers in the tray and empty slots', () => {
    seed()
    renderPage()
    for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
      expect(screen.getByTitle(day)).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: /yesterday slot, empty/i })).toBeInTheDocument()
  })

  it('tap-to-place: tapping a tray day then a slot places it, removing it from the tray', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(screen.getByRole('button', { name: /yesterday slot, Tue/i })).toBeInTheDocument()
    expect(screen.queryByTitle('Tue')).not.toBeInTheDocument() // no longer in the tray
  })

  it('tapping the held tray day again cancels the hold', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(screen.getByRole('button', { name: /yesterday slot, empty/i })).toBeInTheDocument() // nothing was placed
  })

  it('tapping a filled slot with nothing held lifts it back to the tray', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    tapSlot(/yesterday slot/i) // nothing held now -> lifts it back out
    expect(screen.getByRole('button', { name: /yesterday slot, empty/i })).toBeInTheDocument()
    expect(screen.getByTitle('Tue')).toBeInTheDocument() // back in the tray
  })

  it('tapping an occupied slot while holding a different day swaps them', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i) // Tue -> yesterday
    tapTray('Wed')
    tapSlot(/yesterday slot/i) // holding Wed, yesterday already has Tue -> swap
    expect(screen.getByRole('button', { name: /yesterday slot, Wed/i })).toBeInTheDocument()
    expect(screen.getByTitle('Tue')).toHaveAttribute('aria-pressed', 'true') // Tue is now held
  })

  it('all three correct awards stars once and shows the win state', () => {
    seed()
    const { container } = renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)

    expect(screen.getByText(/AMAZING! ★ \+5/i)).toBeInTheDocument()
    // Regression: the "already earned today" message must NOT appear on a genuine
    // first win — it previously did, because the check re-derived its answer from
    // state that had already been updated by this same win.
    expect(screen.queryByText(/already earned today's stars/i)).not.toBeInTheDocument()
    expect(confettiIsShowing(container)).toBe(true)
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsEarned).toBe(5)
    const wins = JSON.parse(localStorage.getItem('st_days_wins')!)
    expect(wins['2026-06-17']).toEqual(['kidA'])
  })

  it('an incorrect full board shakes, shows the prompt, and stays editable', () => {
    seed()
    renderPage()
    tapTray('Mon') // wrong — should be Tue
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)

    expect(screen.getByText(/not in order yet/i)).toBeInTheDocument()
    // Still editable: fix the wrong slot.
    tapSlot(/yesterday slot/i) // lift Mon back out
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(screen.getByText(/AMAZING! ★ \+5/i)).toBeInTheDocument()
  })

  it('reset clears the board back to empty', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    fireEvent.click(screen.getByRole('button', { name: /reset/i }))
    expect(screen.getByRole('button', { name: /yesterday slot, empty/i })).toBeInTheDocument()
    expect(screen.getByTitle('Tue')).toBeInTheDocument()
  })

  it('does not re-award stars for a second win the same day, but still celebrates', () => {
    seed()
    const { container } = renderPage()
    const win = () => {
      tapTray('Tue')
      tapSlot(/yesterday slot/i)
      tapTray('Wed')
      tapSlot(/today slot/i)
      tapTray('Thu')
      tapSlot(/tomorrow slot/i)
    }
    win()
    expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(5)

    fireEvent.click(screen.getByRole('button', { name: /reset/i }))
    win()
    expect(screen.getByText(/AMAZING! ★ \+5/i)).toBeInTheDocument() // still celebrates
    expect(screen.getByText(/already earned today's stars/i)).toBeInTheDocument()
    // Regression: confetti must still fire on a replay win — only the star award is
    // idempotent, the celebration itself is not.
    expect(confettiIsShowing(container)).toBe(true)
    expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(5) // not 10
  })
})
