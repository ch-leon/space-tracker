import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FocusPage } from './FocusPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { todayIso } from '../../lib/date'
import { MISSION_MODES } from './modes'
import { MC } from '../../design-system'
import type { Child } from '../../types'

/** jsdom normalizes hex colors assigned via inline style to rgb(); accept either. */
function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return `rgb(${r}, ${g}, ${b})`
}

/** Pulls the numeric factor out of an inline `transform: scaleX(x)` style. */
function scaleXOf(el: HTMLElement): number {
  const match = el.style.transform.match(/scaleX\(([\d.]+)\)/)
  expect(match).not.toBeNull()
  return Number(match![1])
}

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Ben', avatar: 'data:,', color: '#ff7eb0' }

function seed(children: Child[] = [CHILD_A]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function seedCreature(childId: string = CHILD_A.id, speciesKey = 'gearwolf', name = 'Bolt') {
  localStorage.setItem(
    'st_creatures',
    JSON.stringify([{ id: 'cr1', childId, speciesKey, name, createdAt: '2026-08-01T00:00:00.000Z' }]),
  )
}

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <FocusPage />
}

function renderPage() {
  return render(
    <AppProviders>
      <Harness />
    </AppProviders>,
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
    expect(within(screen.getByTestId('focus-complete-stamp')).getByText('★+2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /launch again/i })).toBeInTheDocument()

    // totalStarsEarned should be exactly 2 (MICRO's reward), not double-awarded by any
    // stray tick after completion.
    act(() => vi.advanceTimersByTime(5000))
    expect(within(screen.getByTestId('focus-complete-stamp')).getByText('★+2')).toBeInTheDocument() // still the same single award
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

  it('flies the golden rocket for the pilot who bought it', () => {
    seed()
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 's1', kind: 'PURCHASE', refId: 'goldship', cost: 120, date: '2026-01-01', childId: CHILD_A.id }]),
    )
    renderPage()
    expect(screen.getByRole('img', { name: 'Golden rocket' })).toBeInTheDocument()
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

    const stamp = screen.getByTestId('focus-complete-stamp')
    expect(within(stamp).getByText('★+4')).toBeInTheDocument() // QUICK's default reward
    expect(within(stamp).getByText('MISSION COMPLETE, AVA!')).toBeInTheDocument()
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

  describe('comic mode panels (picture-first MICRO/QUICK/DEEP/HERO)', () => {
    it('renders a distinct icon and a matching star stamp per mode', () => {
      seed()
      const { container } = renderPage()
      const icons = MISSION_MODES.map((m) => {
        const btn = container.querySelector(`[data-mode="${m.id}"]`) as HTMLElement
        expect(btn).not.toBeNull()
        expect(within(btn).getByText(m.icon)).toBeInTheDocument()
        expect(within(btn).getByText(`★${m.stars}`)).toBeInTheDocument()
        return m.icon
      })
      expect(new Set(icons).size).toBe(icons.length)
    })

    it('gives each mode button its own data-mode and inline background color token', () => {
      seed()
      const { container } = renderPage()
      for (const m of MISSION_MODES) {
        const btn = container.querySelector(`[data-mode="${m.id}"]`) as HTMLElement
        expect(btn).not.toBeNull()
        const bg = btn.style.background.toLowerCase()
        expect(bg === m.color.toLowerCase() || bg === hexToRgb(m.color)).toBe(true)
      }
    })

    it('marks only the selected mode pressed, with a visible selection ring (not the keyboard focus outline)', () => {
      seed()
      const { container } = renderPage()
      const quickBtn = container.querySelector('[data-mode="quick"]') as HTMLElement
      expect(quickBtn.getAttribute('aria-pressed')).toBe('true')
      const boxShadow = quickBtn.style.boxShadow.toLowerCase()
      expect(boxShadow).not.toBe('')
      expect(boxShadow.includes(MC.gold.toLowerCase()) || boxShadow.includes(hexToRgb(MC.gold))).toBe(true)
      expect(boxShadow).not.toContain('5px 5px')

      for (const id of ['micro', 'deep', 'hero']) {
        const btn = container.querySelector(`[data-mode="${id}"]`) as HTMLElement
        expect(btn.getAttribute('aria-pressed')).toBe('false')
      }
    })

    it('keeps minutes and stars in the accessible name for every mode', () => {
      seed()
      renderPage()
      expect(screen.getByRole('button', { name: /5 minutes, 2 stars/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /10 minutes, 4 stars/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /15 minutes, 6 stars/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /25 minutes, 10 stars/i })).toBeInTheDocument()
    })

    it('dims unselected modes only while idle, not once a mission is running', () => {
      seed()
      const { container } = renderPage()
      click(/launch/i)

      for (const m of MISSION_MODES) {
        const btn = container.querySelector(`[data-mode="${m.id}"]`) as HTMLElement
        // Once running, dimming comes only from the disabled: className — no inline
        // opacity should linger and out-dim the disabled state (previously the
        // selected mode ended up fainter than the unselected ones while running).
        expect(btn.style.opacity).toBe('')
      }
    })
  })

  describe('countdown wake fill (progress without digits)', () => {
    it('starts empty at idle: scaleX(0), 0% via ARIA', () => {
      seed()
      renderPage()
      const wake = screen.getByTestId('focus-wake')
      expect(scaleXOf(wake)).toBeCloseTo(0)

      const track = screen.getByRole('progressbar')
      expect(track.getAttribute('aria-label')).toBe('Mission progress')
      expect(track.getAttribute('aria-valuenow')).toBe('0')
      expect(track.getAttribute('aria-valuetext')).toBe('0 percent')
    })

    it('fills to half after half the QUICK duration elapses', () => {
      seed()
      renderPage()
      click(/launch/i) // QUICK is the default mode: 10 minutes

      act(() => vi.advanceTimersByTime(5 * 60_000))

      const wake = screen.getByTestId('focus-wake')
      expect(scaleXOf(wake)).toBeCloseTo(0.5, 5)

      const track = screen.getByRole('progressbar')
      expect(track.getAttribute('aria-valuenow')).toBe('50')
      expect(track.getAttribute('aria-valuetext')).toBe('50 percent')
    })

    it('fills completely on mission completion', () => {
      seed()
      renderPage()
      click(/launch/i)

      act(() => vi.advanceTimersByTime(10 * 60_000 + 500)) // past the end

      const wake = screen.getByTestId('focus-wake')
      expect(scaleXOf(wake)).toBeCloseTo(1)

      const track = screen.getByRole('progressbar')
      expect(track.getAttribute('aria-valuenow')).toBe('100')
      expect(track.getAttribute('aria-valuetext')).toBe('100 percent')
    })

    it('never animates width or left — transform/opacity only', () => {
      seed()
      renderPage()
      const wake = screen.getByTestId('focus-wake')
      expect(wake.style.width).toBe('')
      expect(wake.style.left).toBe('')
    })

    it('does not clip the rocket riding above the track (no overflow-hidden)', () => {
      seed()
      renderPage()
      const track = screen.getByRole('progressbar')
      expect(track.className).not.toContain('overflow-hidden')
    })
  })

  describe('mission-complete star stamp + pilot celebrate slap', () => {
    it('shows a star stamp and MISSION COMPLETE banner naming the pilot', () => {
      seed()
      renderPage()
      click(/launch/i) // QUICK: 10 minutes, 4 stars
      act(() => vi.advanceTimersByTime(10 * 60_000 + 500))

      const stamp = screen.getByTestId('focus-complete-stamp')
      expect(within(stamp).getByText('★+4')).toBeInTheDocument()
      expect(within(stamp).getByText('MISSION COMPLETE, AVA!')).toBeInTheDocument()
    })

    it('bursts the selected pilot’s crew dot only on completion, not before', () => {
      seed()
      renderPage()
      expect(screen.queryByTestId('crew-burst')).not.toBeInTheDocument()

      click(/launch/i)
      act(() => vi.advanceTimersByTime(10 * 60_000 + 500))

      expect(screen.getAllByTestId('crew-burst')).toHaveLength(1)
    })

    it('clears the stamp on launch again / reset', () => {
      seed()
      renderPage()
      click(/launch/i)
      act(() => vi.advanceTimersByTime(10 * 60_000 + 500))
      expect(screen.getByTestId('focus-complete-stamp')).toBeInTheDocument()

      click(/launch again/i)
      expect(screen.queryByTestId('focus-complete-stamp')).toBeNull()
    })

    it('tracks wins per child, so switching pilots after a win does not false-burst the new pilot', () => {
      seed([CHILD_A, CHILD_B])
      renderPage()
      enterParentMode()

      // Ava (default pilot) wins via SKIP.
      click(/launch/i)
      click(/skip/i)

      const avaButton = screen.getByRole('button', { name: /ava/i })
      expect(within(avaButton).getByTestId('crew-burst')).toBeInTheDocument()
      expect(screen.getAllByTestId('crew-burst')).toHaveLength(1) // Ava burst exactly once

      click(/launch again/i)
      click(/ben/i) // switch pilot to Ben, who has never completed a mission

      const benButton = screen.getByRole('button', { name: /ben/i })
      expect(within(benButton).queryByTestId('crew-burst')).toBeNull()
      // Still just Ava's earlier burst — the counter never moved to Ben's dot.
      expect(screen.getAllByTestId('crew-burst')).toHaveLength(1)
    })
  })

  describe('read-only companion buddy beside the timer', () => {
    it('shows the selected pilot’s active creature idle, with species/name in the accessible name', () => {
      seed()
      seedCreature()
      renderPage()

      const buddy = screen.getByTestId('focus-buddy')
      expect(buddy.getAttribute('data-species')).toBe('gearwolf')
      const label = buddy.getAttribute('aria-label') ?? ''
      expect(label).toMatch(/bolt/i)
      expect(label).toMatch(/gearwolf/i)
      // CBSprite renders its emoji fallback until the sheet loads, which never happens in jsdom.
      expect(within(buddy).getByText('🐺')).toBeInTheDocument()
    })

    it('renders nothing when the pilot has no creature', () => {
      seed()
      renderPage()
      expect(screen.queryByTestId('focus-buddy')).toBeNull()
    })

    it('switches buddy when a different pilot with a creature is selected', () => {
      seed([CHILD_A, CHILD_B])
      seedCreature(CHILD_B.id, 'sabertiger', 'Fang')
      renderPage()

      // Default pilot is Ava (crew[0]), who has no creature.
      expect(screen.queryByTestId('focus-buddy')).toBeNull()

      click(/ben/i)

      const buddy = screen.getByTestId('focus-buddy')
      expect(buddy.getAttribute('data-species')).toBe('sabertiger')
      expect(buddy.getAttribute('aria-label') ?? '').toMatch(/fang/i)
    })

    it('has no care, adventure, or roster side effects across a full mission', () => {
      seed()
      seedCreature()
      renderPage()
      click(/launch/i)
      act(() => vi.advanceTimersByTime(10 * 60_000 + 500))

      expect(JSON.parse(localStorage.getItem('st_creature_care') ?? '[]')).toEqual([])
      expect(JSON.parse(localStorage.getItem('st_creature_adventures') ?? '[]')).toEqual([])
      expect(JSON.parse(localStorage.getItem('st_creatures')!)).toEqual([
        { id: 'cr1', childId: CHILD_A.id, speciesKey: 'gearwolf', name: 'Bolt', createdAt: '2026-08-01T00:00:00.000Z' },
      ])
    })
  })
})
