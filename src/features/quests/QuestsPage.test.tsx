import type { ReactNode } from 'react'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { QuestsPage } from './QuestsPage'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider, useAppSettings } from '../../contexts/AppSettingsContext'
import { dateForDayInWeek, dowOf } from '../../lib/date'
import { starGoalForDay } from '../../lib/stars'
import type { Activity, Child } from '../../types'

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

const crewFilterGroup = () => screen.getByRole('group', { name: /crew filter/i })

beforeEach(() => localStorage.clear())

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
    const toggle = within(panelCrew).getByRole('button', { name: 'Ava' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('DONE!')).toBeInTheDocument()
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
    await user.click(within(panelCrew).getByRole('button', { name: 'Ava' }))

    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument()
    expect(screen.queryByText('DONE!')).not.toBeInTheDocument()

    await user.click(within(panelCrew).getByRole('button', { name: 'Ben' }))
    expect(screen.queryByText('IN PROGRESS')).not.toBeInTheDocument()
    expect(screen.getByText('DONE!')).toBeInTheDocument()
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

  it('shows the full-day celebration once all tasks are complete, and dismisses on tap', async () => {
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
    const user = userEvent.setup()
    renderPage()

    const panelCrew = screen.getByRole('group', { name: /who did only task/i })
    await user.click(within(panelCrew).getByRole('button', { name: 'Ava' }))

    const dialog = screen.getByRole('dialog', { name: /full star day/i })
    expect(dialog).toBeInTheDocument()
    await user.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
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
    expect(screen.getByText(/ava's jar/i)).toBeInTheDocument()
    // The tally scopes to Ava's own possible stars (5), not the family total (10) —
    // her sibling's task doesn't inflate her jar's goal.
    const expectedGoal = starGoalForDay(5, dateForDayInWeek(today))
    expect(screen.getByText(new RegExp(`/ ${expectedGoal} stars`))).toBeInTheDocument()

    await user.click(within(crewFilterGroup()).getByText('EVERYONE'))
    expect(screen.getByText('B Only')).toBeInTheDocument()
    const expectedFamilyGoal = starGoalForDay(10, dateForDayInWeek(today))
    expect(screen.getByText(new RegExp(`/ ${expectedFamilyGoal} stars`))).toBeInTheDocument()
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
    await user.click(within(panelCrew).getByRole('button', { name: 'Ava' }))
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
