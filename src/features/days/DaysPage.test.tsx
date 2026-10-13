import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DaysPage, DAYS_TUTORIAL_TEXT } from './DaysPage'
import { AppProviders } from '../../contexts/AppProviders'
import { speak, stopSpeaking } from '../../lib/speech'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { resolveStickerSet, STICKER_SETS } from './dayStickers'
import type { Child } from '../../types'

vi.mock('../../lib/speech', () => ({
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
  speechAvailable: vi.fn(() => false),
}))

// Default fake: behaves like a browser that really speaks — queues (true) and starts (onStart).
const speakAndStart = (_text: string, opts: { onStart?: () => void }) => {
  opts.onStart?.()
  return true
}
// A muted/blocked browser: nothing queued, nothing started.
const speakDropped = () => false

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

// 2026-06-17 is a confirmed Wednesday (see date.test.ts) -> Tue/Wed/Thu is the answer.
const FIXED_TODAY = new Date(2026, 5, 17)

function seed(children: Child[] = [CHILD_A]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  return render(
    <AppProviders>
      <DaysPage />
    </AppProviders>,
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
  vi.mocked(speak).mockReset()
  vi.mocked(speak).mockImplementation(speakAndStart)
  vi.useFakeTimers()
  vi.setSystemTime(FIXED_TODAY)
  vi.mocked(stopSpeaking).mockClear()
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

  it('lifting a placed sticker back out speaks its name (it is a pick too)', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    vi.mocked(speak).mockClear()
    tapSlot(/yesterday slot, Tue/i) // nothing held → lifts Tue back out
    expect(speak).toHaveBeenCalledWith('Tuesday', expect.objectContaining({ enabled: true }))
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

  it('first win renders the Time Explorer postcard with the day stamp', () => {
    seed()
    const { container } = renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)

    const postcard = screen.getByTestId('days-postcard')
    expect(postcard).toHaveTextContent('TIME EXPLORER!')
    const text = postcard.textContent ?? ''
    const positions = ['TUESDAY', 'WEDNESDAY', 'THURSDAY'].map((d) => text.indexOf(d))
    expect(positions.every((p) => p !== -1)).toBe(true) // all three day names present
    expect(positions[0]).toBeLessThan(positions[1]) // ...in yesterday -> today -> tomorrow order
    expect(positions[1]).toBeLessThan(positions[2])
    expect(postcard).toHaveTextContent('WED')
    expect(postcard).toHaveTextContent('17')
    expect(confettiIsShowing(container)).toBe(true)
  })

  it('replay win shows a quieter burst without the postcard or confetti', () => {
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
    fireEvent.click(screen.getByRole('button', { name: /reset/i }))
    win() // second win, same child, same day -> replay

    expect(screen.queryByTestId('days-postcard')).not.toBeInTheDocument()
    expect(confettiIsShowing(container)).toBe(false)
    expect(screen.getByText(/NICE/)).toBeInTheDocument()
    expect(screen.getByText(/REPLAY!/)).toBeInTheDocument()
    expect(screen.getByText(/already earned today's stars/i)).toBeInTheDocument()
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsEarned).toBe(5) // still just the one award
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

  it('does not re-award stars for a second win the same day, but still celebrates quietly', () => {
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
    expect(screen.getByText(/NICE/)).toBeInTheDocument() // still celebrates, just quieter
    expect(screen.getByText(/REPLAY!/)).toBeInTheDocument()
    expect(screen.getByText(/already earned today's stars/i)).toBeInTheDocument()
    // Regression: a replay win must NOT re-fire the big first-win beat — no confetti,
    // no postcard — only the star award was ever idempotent, but now so is the big beat.
    expect(confettiIsShowing(container)).toBe(false)
    expect(screen.queryByTestId('days-postcard')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(5) // not 10
  })

  it('speaks the full day name when a tray sticker is picked (sound on by default)', () => {
    seed()
    renderPage()
    tapTray('Tue')
    expect(speak).toHaveBeenCalledWith('Tuesday', expect.objectContaining({ enabled: true }))
  })

  it('tapping the held sticker again (cancel) does not speak a second time', () => {
    seed()
    renderPage()
    // First render also speaks the first-run tutorial once — filter that out so this
    // assertion stays about the tray-pick speech specifically.
    const daySpeakCalls = () => vi.mocked(speak).mock.calls.filter(([text]) => text !== DAYS_TUTORIAL_TEXT)
    tapTray('Tue')
    expect(daySpeakCalls()).toHaveLength(1)
    tapTray('Tue') // cancels the hold
    expect(daySpeakCalls()).toHaveLength(1)
  })

  it('speaks the day name when placing a sticker into a slot', () => {
    seed()
    renderPage()
    vi.mocked(speak).mockClear()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(speak).toHaveBeenCalledWith('Tuesday', expect.objectContaining({ enabled: true }))
  })

  it('speaks the ordered days as one utterance on a correct win', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)
    expect(speak).toHaveBeenCalledWith('Tuesday, Wednesday, Thursday!', expect.objectContaining({ enabled: true }))
  })

  it('speaks every call with enabled:false when sound is off', () => {
    localStorage.setItem('st_sound', 'false')
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(speak).toHaveBeenCalled()
    for (const call of vi.mocked(speak).mock.calls) {
      expect(call[1]).toEqual(expect.objectContaining({ enabled: false }))
    }
  })

  it('does not speak a win sentence on a wrong board', () => {
    seed()
    renderPage()
    tapTray('Mon') // wrong — should be Tue
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)
    expect(screen.getByText(/not in order yet/i)).toBeInTheDocument()
    // The first-run tutorial text itself contains "!", so filter it out before checking
    // that no "win" utterance (which always ends with "!") was spoken.
    const nonTutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text !== DAYS_TUTORIAL_TEXT)
    expect(nonTutorialCalls.some(([text]) => text.includes('!'))).toBe(false)
  })

  it('defaults to the auto-resolved sticker set and shows its caption chip', () => {
    seed()
    renderPage()
    const autoSet = resolveStickerSet('auto', FIXED_TODAY)
    for (const s of autoSet.stickers) {
      expect(screen.getByTitle(s.day)).toBeInTheDocument()
    }
    expect(screen.getByText(new RegExp(`${autoSet.label} STICKERS`, 'i'))).toBeInTheDocument()
  })

  it('an explicit sticker season overrides auto and is reflected in the tray', () => {
    localStorage.setItem('st_sticker_season', JSON.stringify('space'))
    seed()
    const { container } = renderPage()
    const spaceSet = STICKER_SETS.find((s) => s.id === 'space')!
    for (const s of spaceSet.stickers) {
      expect(screen.getByTitle(s.day)).toBeInTheDocument()
    }
    expect(container.querySelector('[data-sticker-set="space"]')).toBeInTheDocument()
    expect(screen.getByText(/SPACE STICKERS/i)).toBeInTheDocument()
  })

  it('with a non-classic sticker set active, a correct win still awards +5 exactly once', () => {
    localStorage.setItem('st_sticker_season', JSON.stringify('space'))
    seed()
    const { container } = renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    tapTray('Wed')
    tapSlot(/today slot/i)
    tapTray('Thu')
    tapSlot(/tomorrow slot/i)

    expect(screen.getByText(/AMAZING! ★ \+5/i)).toBeInTheDocument()
    expect(confettiIsShowing(container)).toBe(true)
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsEarned).toBe(5)
    const wins = JSON.parse(localStorage.getItem('st_days_wins')!)
    expect(wins['2026-06-17']).toEqual(['kidA'])
  })
})

describe('DaysPage — first-run spoken tutorial', () => {
  it('speaks the tutorial once on first render and persists the child as spoken', () => {
    seed()
    renderPage()
    const tutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)
    expect(tutorialCalls).toHaveLength(1)
    expect(tutorialCalls[0][1]).toEqual(expect.objectContaining({ enabled: true }))
    const stored = JSON.parse(localStorage.getItem('st_days_tutorial_spoken')!)
    expect(stored).toEqual({ kidA: true })
  })

  it('does not speak the tutorial again on a later render once the child is marked as spoken', () => {
    seed()
    const { unmount } = renderPage() // first render speaks + persists the flag for kidA
    unmount()
    vi.mocked(speak).mockClear()
    renderPage() // second mount
    const tutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)
    expect(tutorialCalls).toHaveLength(0)
  })

  it('with sound off, speaks with enabled:false and does not persist the flag', () => {
    localStorage.setItem('st_sound', 'false')
    seed()
    vi.mocked(speak).mockImplementation(speakDropped) // real contract: nothing queued, onStart never fires
    renderPage()
    const tutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)
    expect(tutorialCalls).toHaveLength(1)
    expect(tutorialCalls[0][1]).toEqual(expect.objectContaining({ enabled: false }))
    const stored = JSON.parse(localStorage.getItem('st_days_tutorial_spoken') ?? '{}')
    expect(stored.kidA).toBeUndefined()
  })

  it('speaks the tutorial once per child when switching player', () => {
    seed([CHILD_A, CHILD_B])
    renderPage() // speaks + persists for kidA (default player)
    // CBCrewDot also sets a `title` on an inner wrapper div, so scope to the outer button.
    const playerButtonB = screen.getAllByTitle(CHILD_B.name).find((el) => el.tagName === 'BUTTON')!
    fireEvent.click(playerButtonB)
    const tutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)
    expect(tutorialCalls).toHaveLength(2) // kidA on mount, kidB on switch
    const stored = JSON.parse(localStorage.getItem('st_days_tutorial_spoken')!)
    expect(stored).toEqual({ kidA: true, kidB: true })
  })

  it('does not block placing a sticker right after the tutorial fires', () => {
    seed()
    renderPage()
    tapTray('Tue')
    tapSlot(/yesterday slot/i)
    expect(screen.getByRole('button', { name: /yesterday slot, Tue/i })).toBeInTheDocument()
    expect(screen.queryByTitle('Tue')).not.toBeInTheDocument()
  })

  it('does not burn the flag when the browser queues but never starts the utterance (iOS/no-gesture)', () => {
    seed()
    vi.mocked(speak).mockImplementation(() => true) // queued, but onStart never fires
    renderPage()
    expect(vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)).toHaveLength(1)
    expect(localStorage.getItem('st_days_tutorial_spoken') ?? '{}').not.toContain('kidA')
  })

  it('mute → unmute retries the tutorial once and then persists it', () => {
    localStorage.setItem('st_sound', 'false')
    seed()
    vi.mocked(speak).mockImplementation(speakDropped)
    let settings: ReturnType<typeof useAppSettings> | null = null
    function Harness() {
      settings = useAppSettings()
      return <DaysPage />
    }
    render(
      <AppProviders>
        <Harness />
      </AppProviders>,
    )
    expect(localStorage.getItem('st_days_tutorial_spoken') ?? '{}').not.toContain('kidA')
    vi.mocked(speak).mockImplementation(speakAndStart)
    act(() => settings!.setSoundEnabled(true))
    const tutorialCalls = vi.mocked(speak).mock.calls.filter(([text]) => text === DAYS_TUTORIAL_TEXT)
    expect(tutorialCalls).toHaveLength(2) // one muted attempt, one real
    expect(tutorialCalls[1][1]).toEqual(expect.objectContaining({ enabled: true }))
    expect(JSON.parse(localStorage.getItem('st_days_tutorial_spoken')!)).toEqual({ kidA: true })
  })

  it('muting while the tutorial is queued (not yet started) cuts the voice and keeps the retry', () => {
    seed()
    vi.mocked(speak).mockImplementation(() => true) // speaking has been queued, not yet started
    let settings: ReturnType<typeof useAppSettings> | null = null
    function Harness() {
      settings = useAppSettings()
      return <DaysPage />
    }
    render(
      <AppProviders>
        <Harness />
      </AppProviders>,
    )
    vi.mocked(stopSpeaking).mockClear()
    act(() => settings!.setSoundEnabled(false))
    expect(stopSpeaking).toHaveBeenCalled()
    expect(localStorage.getItem('st_days_tutorial_spoken') ?? '{}').not.toContain('kidA')
  })

  it('calls stopSpeaking on unmount so leaving the page cuts the voice', () => {
    seed()
    const { unmount } = renderPage()
    unmount()
    expect(stopSpeaking).toHaveBeenCalled()
  })
})
