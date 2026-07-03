import type { ReactNode } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FocusPage } from './FocusPage'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider, useAppSettings } from '../../contexts/AppSettingsContext'
import { todayIso } from '../../lib/date'
import type { Child } from '../../types'

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }

function seed(children: Child[] = [CHILD_A]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <FocusPage />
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
      <Harness />
    </Providers>,
  )
}

function enterParentMode() {
  act(() => {
    settingsApi.enterParentMode('0000')
  })
}

function click(name: RegExp) {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name }))
  })
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('FocusPage', () => {
  it('defaults to the first child as pilot and QUICK mode', () => {
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /ava/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('10:00')).toBeInTheDocument() // QUICK = 10 minutes
  })

  it('cannot launch without a pilot', () => {
    seed([])
    renderPage()
    expect(screen.getByRole('button', { name: /launch/i })).toBeDisabled()
  })

  it('mode buttons are disabled once a mission is running', () => {
    seed()
    renderPage()
    click(/launch/i)
    expect(screen.getByRole('button', { name: /micro/i })).toBeDisabled()
  })

  it('counts down accurately and completes exactly once', () => {
    seed()
    renderPage()
    // Switch to MICRO (5 min) for a faster test.
    click(/micro/i)
    click(/launch/i)

    act(() => vi.advanceTimersByTime(2 * 60_000))
    expect(screen.getByText('03:00')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(3 * 60_000 + 500)) // past the end
    expect(screen.getByText(/★\+2 for Ava/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /launch again/i })).toBeInTheDocument()

    // totalStarsEarned should be exactly 2 (MICRO's reward), not double-awarded by any
    // stray tick after completion.
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.getByText(/★\+2 for Ava/i)).toBeInTheDocument() // still the same single award
  })

  it('pause freezes the countdown and resume continues accurately from where it left off', () => {
    seed()
    renderPage()
    click(/micro/i)
    click(/launch/i)

    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByText('04:00')).toBeInTheDocument()

    click(/pause/i)
    act(() => vi.advanceTimersByTime(2 * 60_000)) // time passes while paused — must not count
    expect(screen.getByText('04:00')).toBeInTheDocument()

    click(/resume/i)
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByText('03:00')).toBeInTheDocument()
  })

  it('reset returns to idle at the selected mode’s full duration', () => {
    seed()
    renderPage()
    click(/micro/i)
    click(/launch/i)
    act(() => vi.advanceTimersByTime(60_000))

    click(/reset/i)
    expect(screen.getByText('05:00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /launch/i })).toBeInTheDocument()
  })

  it('awards the mode’s stars into the daily jar and adds a mission-log entry', () => {
    seed()
    renderPage()
    click(/micro/i)
    click(/launch/i)
    act(() => vi.advanceTimersByTime(5 * 60_000 + 500))

    expect(screen.getByText('MISSION LOG')).toBeInTheDocument()
    expect(screen.getByText(/Ava · 5m · ★2/)).toBeInTheDocument()
  })

  it('SKIP is hidden without parent mode and available with it', () => {
    seed()
    renderPage()
    click(/launch/i)
    expect(screen.queryByRole('button', { name: /skip/i })).not.toBeInTheDocument()

    click(/reset/i)
    enterParentMode()
    click(/launch/i)
    expect(screen.getByRole('button', { name: /skip/i })).toBeInTheDocument()
  })

  it('SKIP completes the mission immediately, same as the timer running out', () => {
    seed()
    renderPage()
    enterParentMode()
    click(/launch/i)
    click(/skip/i)

    expect(screen.getByText(/★\+4 for Ava/i)).toBeInTheDocument() // QUICK's default reward
  })

  it('records the bonus in the real star ledger for today', () => {
    seed()
    renderPage()
    click(/micro/i)
    click(/launch/i)
    act(() => vi.advanceTimersByTime(5 * 60_000 + 500))

    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsEarned).toBe(2)
    expect(stats.bonusByDate[todayIso()][CHILD_A.id]).toBe(2)
  })
})
