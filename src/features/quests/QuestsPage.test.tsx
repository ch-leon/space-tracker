import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QuestsPage } from './QuestsPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { CBSound } from '../../lib/audio'
import { dowOf, todayIso } from '../../lib/date'
import { LANDING_BEAT_MS } from '../../lib/journey'
import { isLuckyDay } from '../../lib/stars'
import type { Activity, Child, DayOfWeek } from '../../types'

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn(), enabled: true } }))

/** A stable, mid-day Date so day-of-week resolution never straddles a DST/midnight edge. */
function findDate(wantLucky: boolean): Date {
  for (let i = 0; i < 5000; i++) {
    const d = new Date(2020, 0, 1 + i, 12)
    if (isLuckyDay(todayIso(d)) === wantLucky) return d
  }
  throw new Error(`expected to find a ${wantLucky ? 'lucky' : 'non-lucky'} date in the sample`)
}

/**
 * A non-lucky "today" whose tomorrow (still within the same Mon–Sun picker week) is
 * lucky — lets a test view a lucky day that isn't today via the DayPicker tab.
 */
function findAdjacentLuckyDate(): { today: Date; luckyDow: DayOfWeek } {
  for (let i = 0; i < 5000; i++) {
    const d = new Date(2020, 0, 1 + i, 12)
    if (d.getDay() === 0) continue // Sunday — tomorrow starts a new picker week
    const tomorrow = new Date(d)
    tomorrow.setDate(d.getDate() + 1)
    if (!isLuckyDay(todayIso(d)) && isLuckyDay(todayIso(tomorrow))) {
      return { today: d, luckyDow: dowOf(tomorrow) }
    }
  }
  throw new Error('expected to find an adjacent lucky date in the sample')
}

/** CBBurst's root div carries the `animation` inline style (see CBBurst.tsx). */
function luckyStampAnimation(): string {
  const stamp = screen.getByTestId('lucky-stamp')
  return (stamp.firstElementChild as HTMLElement).style.animation
}

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Ben', avatar: 'data:,', color: '#ff7eb0' }

function seedFamily(activities: Activity[], children: Child[] = [CHILD_A, CHILD_B]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify(activities))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <QuestsPage />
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

const crewFilterGroup = () => screen.getByRole('group', { name: /crew filter/i })

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('QuestsPage', () => {
  it('shows the empty-day state when there are no activities for today', () => {
    seedFamily([])
    renderPage()
    expect(screen.getByText('A BLANK PAGE!')).toBeInTheDocument()
  })

  it('renders a task for today and a crew dot toggles it done', async () => {
    const today = dowOf()
    const task: Activity = {
      id: 'brush',
      type: 'TASK',
      title: 'Brush Teeth',
      icon: '🪥',
      timeBlock: 'MORNING',
      days: [today],
      stars: 10,
      assignees: ['kidA'],
    }
    seedFamily([task])
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByText('Brush Teeth')).toBeInTheDocument()
    const panelCrew = screen.getByRole('group', { name: /who did brush teeth/i })
    const toggle = within(panelCrew).getByRole('button', { name: /^ava /i })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('All done!')).toBeInTheDocument()
    expect(screen.getByTestId('quest-done-stamp')).toBeInTheDocument()
    expect(screen.getByTestId('companion-journey')).toBeInTheDocument()
  })

  it('shows an IN PROGRESS badge when some but not all assignees are done', async () => {
    const today = dowOf()
    const task: Activity = {
      id: 'shared',
      type: 'TASK',
      title: 'Shared Task',
      icon: '⭐',
      timeBlock: 'MORNING',
      days: [today],
      stars: 10,
      assignees: ['kidA', 'kidB'],
    }
    seedFamily([task])
    const user = userEvent.setup()
    renderPage()

    expect(screen.queryByText('IN PROGRESS')).not.toBeInTheDocument()
    const panelCrew = screen.getByRole('group', { name: /who did shared task/i })
    await user.click(within(panelCrew).getByRole('button', { name: /^ava /i }))

    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument()
    expect(screen.queryByTestId('quest-done-stamp')).not.toBeInTheDocument()

    await user.click(within(panelCrew).getByRole('button', { name: /^ben /i }))
    expect(screen.queryByText('IN PROGRESS')).not.toBeInTheDocument()
    expect(screen.getByTestId('quest-done-stamp')).toBeInTheDocument()
  })

  it('events show a time chip and no completion control', () => {
    const today = dowOf()
    const event: Activity = {
      id: 'soccer',
      type: 'EVENT',
      title: 'Soccer Practice',
      icon: '⚽',
      timeBlock: 'AFTERNOON',
      days: [today],
      time: '16:30',
      assignees: ['kidA'],
    }
    seedFamily([event])
    renderPage()
    expect(screen.getByText('Soccer Practice')).toBeInTheDocument()
    expect(screen.getByText('16:30')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /who did soccer practice/i })).not.toBeInTheDocument()
  })

  it('shows the full-day celebration after the landing beat, and dismisses on tap', () => {
    vi.useFakeTimers()
    const today = dowOf()
    const task: Activity = {
      id: 'only',
      type: 'TASK',
      title: 'Only Task',
      icon: '⭐',
      timeBlock: 'MORNING',
      days: [today],
      stars: 10,
      assignees: ['kidA'],
    }
    seedFamily([task])
    renderPage()

    const panelCrew = screen.getByRole('group', { name: /who did only task/i })
    fireEvent.click(within(panelCrew).getByRole('button', { name: /^ava /i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(LANDING_BEAT_MS)
    })
    const dialog = screen.getByRole('dialog', { name: /full star day/i })
    expect(dialog).toBeInTheDocument()
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('the mission strip victory idle persists after the celebration is dismissed (audit #77)', () => {
    vi.useFakeTimers()
    const today = dowOf()
    const task: Activity = {
      id: 'only',
      type: 'TASK',
      title: 'Only Task',
      icon: '⭐',
      timeBlock: 'MORNING',
      days: [today],
      stars: 10,
      assignees: ['kidA'],
    }
    seedFamily([task])
    renderPage()

    fireEvent.click(
      within(screen.getByRole('group', { name: /who did only task/i })).getByRole('button', { name: /^ava /i }),
    )
    act(() => {
      vi.advanceTimersByTime(LANDING_BEAT_MS)
    })
    const dialog = screen.getByRole('dialog', { name: /full star day/i })

    // Before dismiss: the strip is already won.
    const region = screen.getByRole('region', { name: /journey/i })
    expect(region).toHaveAttribute('data-victory')
    expect(screen.getByTestId('victory-sparkles')).toBeInTheDocument()

    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    // After dismiss: a kid who walks back later still sees the win — no text needed.
    expect(region).toHaveAttribute('data-victory')
    expect(screen.getByTestId('victory-sparkles')).toBeInTheDocument()
  })

  it('refires the celebration when switching crew filter after dismiss (BAK-142)', () => {
    vi.useFakeTimers()
    const today = dowOf()
    seedFamily([
      {
        id: 'only',
        type: 'TASK',
        title: 'Only Task',
        icon: '⭐',
        timeBlock: 'MORNING',
        days: [today],
        stars: 10,
        assignees: ['kidA'],
      },
    ])
    renderPage()

    fireEvent.click(within(screen.getByRole('group', { name: /who did only task/i })).getByRole('button', { name: /^ava /i }))
    act(() => {
      vi.advanceTimersByTime(LANDING_BEAT_MS)
    })
    fireEvent.click(screen.getByRole('dialog', { name: /full star day/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(within(crewFilterGroup()).getByRole('button', { name: /ava/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(LANDING_BEAT_MS)
    })
    expect(screen.getByRole('dialog', { name: /full star day/i })).toBeInTheDocument()
  })

  it('the crew filter narrows the board to one child’s assigned activities', async () => {
    const today = dowOf()
    const activities: Activity[] = [
      { id: 'a-only', type: 'TASK', title: 'A Only', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidA'] },
      { id: 'b-only', type: 'TASK', title: 'B Only', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidB'] },
    ]
    seedFamily(activities)
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByText('A Only')).toBeInTheDocument()
    expect(screen.getByText('B Only')).toBeInTheDocument()

    // The crew-filter button's accessible name also includes the star-count text, so
    // a substring match (not the exact 'Ava' used for the panel's plain crew-dot toggle).
    await user.click(within(crewFilterGroup()).getByRole('button', { name: /ava/i }))

    expect(screen.getByText('A Only')).toBeInTheDocument()
    expect(screen.queryByText('B Only')).not.toBeInTheDocument()
    expect(screen.getByText(/ava's journey/i)).toBeInTheDocument()
    // Solo filter shows one traveler on the companion rail.
    expect(screen.getAllByTestId('journey-traveler')).toHaveLength(1)

    await user.click(within(crewFilterGroup()).getByText('EVERYONE'))
    expect(screen.getByText('B Only')).toBeInTheDocument()
    expect(screen.getByText(/today's journey|journey/i)).toBeInTheDocument()
    expect(screen.getAllByTestId('journey-traveler').length).toBeGreaterThanOrEqual(2)
  })

  it('the day picker switches which day’s board is shown', async () => {
    const activities: Activity[] = [
      { id: 'mon-only', type: 'TASK', title: 'Monday Thing', icon: '⭐', timeBlock: 'MORNING', days: ['Mon'], stars: 5, assignees: ['kidA'] },
      { id: 'tue-only', type: 'TASK', title: 'Tuesday Thing', icon: '⭐', timeBlock: 'MORNING', days: ['Tue'], stars: 5, assignees: ['kidA'] },
    ]
    seedFamily(activities)
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('tab', { name: 'MON' }))
    expect(screen.getByText('Monday Thing')).toBeInTheDocument()
    expect(screen.queryByText('Tuesday Thing')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'TUE' }))
    expect(screen.getByText('Tuesday Thing')).toBeInTheDocument()
    expect(screen.queryByText('Monday Thing')).not.toBeInTheDocument()
  })

  it('shows a "N/M CLEARED" count per block', async () => {
    const today = dowOf()
    const activities: Activity[] = [
      { id: 't1', type: 'TASK', title: 'T1', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidA'] },
      { id: 't2', type: 'TASK', title: 'T2', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidA'] },
    ]
    seedFamily(activities)
    const user = userEvent.setup()
    renderPage()

    expect(screen.getByText('0/2 CLEARED')).toBeInTheDocument()
    const panelCrew = screen.getByRole('group', { name: /who did t1/i })
    await user.click(within(panelCrew).getByRole('button', { name: /^ava /i }))
    expect(screen.getByText('1/2 CLEARED')).toBeInTheDocument()
  })

  it('hides add/edit-panel affordances without parent mode, shows them with it', async () => {
    const today = dowOf()
    seedFamily([
      { id: 't1', type: 'TASK', title: 'T1', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidA'] },
    ])
    renderPage()

    expect(screen.queryByText(/add a panel/i)).not.toBeInTheDocument()
    expect(screen.queryByTitle('Edit T1')).not.toBeInTheDocument()

    enterParentMode()
    expect(screen.getByText(/add a panel/i)).toBeInTheDocument()
    expect(screen.getByTitle('Edit T1')).toBeInTheDocument()
  })

  it('a parent can add a new activity from the empty-day state', async () => {
    seedFamily([])
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    await user.click(screen.getByRole('button', { name: /write panel one/i }))
    await user.type(screen.getByLabelText('Name'), 'New Quest')
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(screen.getByText('New Quest')).toBeInTheDocument()
  })

  it('a parent can edit an existing panel via its pencil icon', async () => {
    const today = dowOf()
    seedFamily([
      { id: 't1', type: 'TASK', title: 'Old Name', icon: '⭐', timeBlock: 'MORNING', days: [today], stars: 5, assignees: ['kidA'] },
    ])
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    await user.click(screen.getByTitle('Edit Old Name'))
    const nameInput = screen.getByDisplayValue('Old Name')
    await user.clear(nameInput)
    await user.type(nameInput, 'New Name')
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(screen.getByText('New Name')).toBeInTheDocument()
    expect(screen.queryByText('Old Name')).not.toBeInTheDocument()
  })
})

describe('Quests for a child who cannot read yet', () => {
  const quest = (over: Partial<Activity> = {}): Activity => ({
    id: 'q', type: 'TASK', title: 'Brush Teeth', icon: '🪥', timeBlock: 'MORNING',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], stars: 10, assignees: ['kidA', 'kidB'], ...over,
  })
  const at = (hour: number) => {
    const d = findDate(false)
    while (d.getDay() !== 3 || isLuckyDay(todayIso(d))) d.setDate(d.getDate() + 1) // a Wednesday
    d.setHours(hour)
    vi.useFakeTimers()
    vi.setSystemTime(d)
  }
  const tick = (name: RegExp) => within(screen.getByRole('group', { name: /who did/i })).getByRole('button', { name })

  it("shows what a quest is worth and raises only that child's stars when ticked", () => {
    at(9)
    seedFamily([quest()])
    renderPage()
    expect(screen.getByText('★10')).toBeInTheDocument()
    fireEvent.click(tick(/^ava /i))
    expect(within(crewFilterGroup()).getByRole('button', { name: 'Filter to Ava, 10 stars' })).toBeInTheDocument()
    expect(within(crewFilterGroup()).getByRole('button', { name: 'Filter to Ben, 0 stars' })).toBeInTheDocument()
  })

  it('locks days that have not come yet, except for a parent', () => {
    at(9)
    seedFamily([quest()])
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: 'THU' }))
    expect(tick(/^ava /i)).toBeDisabled()
    fireEvent.click(screen.getByRole('tab', { name: 'TUE' }))
    expect(tick(/^ava /i)).toBeEnabled()
    fireEvent.click(screen.getByRole('tab', { name: 'THU' }))
    enterParentMode()
    expect(tick(/^ava /i)).toBeEnabled()
  })

  it('reads as finished for the picked child even when a sibling still has it to do', () => {
    at(9)
    seedFamily([quest()])
    renderPage()
    fireEvent.click(tick(/^ava /i))
    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument()
    fireEvent.click(within(crewFilterGroup()).getByRole('button', { name: /ava/i }))
    expect(screen.queryByText('IN PROGRESS')).not.toBeInTheDocument()
    expect(screen.getByTestId('quest-done-stamp')).toBeInTheDocument()
  })

  it.each([
    [9, 'MORNING'],
    [14, 'AFTERNOON'],
    [19, 'BEDTIME'],
  ])('at %i:00 marks %s as now, and only today', (hour, label) => {
    at(hour)
    seedFamily([quest()])
    renderPage()
    expect(screen.getByText('NOW').closest('section')).toHaveTextContent(label)
    fireEvent.click(screen.getByRole('tab', { name: 'TUE' }))
    expect(screen.queryByText('NOW')).not.toBeInTheDocument()
  })
})

describe('lucky-day reveal (#78)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.mocked(CBSound.play).mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('shows the lucky stamp with its slap animation, and plays coin exactly once, on first view of a lucky TODAY', () => {
    const luckyDate = findDate(true)
    vi.useFakeTimers()
    vi.setSystemTime(luckyDate)
    seedFamily([])
    renderPage()

    expect(screen.getByTestId('lucky-stamp')).toBeInTheDocument()
    expect(luckyStampAnimation()).toContain('cb-slap')
    expect(CBSound.play).toHaveBeenCalledWith('coin')
    expect(CBSound.play).toHaveBeenCalledTimes(1)

    const seen = JSON.parse(localStorage.getItem('st_lucky_seen') ?? '[]')
    expect(seen).toContain(todayIso(luckyDate))
  })

  it('shows the static stamp again on a later visit to the same date, without replaying the slap or coin', () => {
    const luckyDate = findDate(true)
    vi.useFakeTimers()
    vi.setSystemTime(luckyDate)
    seedFamily([])

    const { unmount } = renderPage()
    expect(CBSound.play).toHaveBeenCalledTimes(1)
    unmount()
    vi.mocked(CBSound.play).mockClear()

    renderPage()
    expect(screen.getByTestId('lucky-stamp')).toBeInTheDocument()
    expect(luckyStampAnimation()).not.toContain('cb-slap')
    expect(CBSound.play).not.toHaveBeenCalledWith('coin')
  })

  it('shows no lucky stamp and plays no coin on a non-lucky date', () => {
    const normalDate = findDate(false)
    vi.useFakeTimers()
    vi.setSystemTime(normalDate)
    seedFamily([])

    renderPage()
    expect(screen.queryByTestId('lucky-stamp')).toBeNull()
    expect(CBSound.play).not.toHaveBeenCalledWith('coin')
  })

  it('a lucky date that is not today (viewed via the day picker) shows the static stamp only — no coin, no slap, st_lucky_seen stays empty', () => {
    const { today, luckyDow } = findAdjacentLuckyDate()
    vi.useFakeTimers()
    vi.setSystemTime(today)
    seedFamily([])
    renderPage()

    fireEvent.click(screen.getByRole('tab', { name: luckyDow.toUpperCase() }))

    expect(screen.getByTestId('lucky-stamp')).toBeInTheDocument()
    expect(luckyStampAnimation()).not.toContain('cb-slap')
    expect(CBSound.play).not.toHaveBeenCalledWith('coin')
    expect(JSON.parse(localStorage.getItem('st_lucky_seen') ?? '[]')).toEqual([])
  })
})
