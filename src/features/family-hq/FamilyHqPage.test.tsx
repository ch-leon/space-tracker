import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FamilyHqPage } from './FamilyHqPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import type { Activity, Child } from '../../types'

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Ben', avatar: 'data:,', color: '#ff7eb0' }
const TASK: Activity = {
  id: 't1',
  type: 'TASK',
  title: 'Brush Teeth',
  icon: '🪥',
  timeBlock: 'MORNING',
  days: ['Mon'],
  stars: 10,
  assignees: ['kidA'],
}

function seed(children: Child[] = [CHILD_A, CHILD_B], activities: Activity[] = [TASK]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify(activities))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <FamilyHqPage />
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

beforeEach(() => localStorage.clear())

describe('FamilyHqPage', () => {
  it('shows heroes with their quest/star stats by default', () => {
    seed()
    renderPage()
    expect(screen.getByText('Ava')).toBeInTheDocument()
    expect(screen.getByText('Ben')).toBeInTheDocument()
    expect(screen.getByText(/1 quests/)).toBeInTheDocument() // Ava is assigned 1 task
  })

  it('hides all mutating controls and shows a lock notice when not in parent mode', () => {
    seed()
    renderPage()
    expect(screen.getByText(/ask a parent/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /new hero/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /✎ edit/i })).not.toBeInTheDocument()
  })

  it('lets a parent add a new hero', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    await user.click(screen.getByRole('button', { name: /new hero/i }))
    await user.type(screen.getByLabelText('Name'), 'Kit')
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(screen.getByText('Kit')).toBeInTheDocument()
  })

  it('cannot remove the last hero', async () => {
    seed([CHILD_A]) // only one child
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    const removeButton = screen.getByRole('button', { name: /remove/i })
    expect(removeButton).toBeDisabled()
    await user.click(removeButton) // no-op, still disabled
    expect(screen.getByText('Ava')).toBeInTheDocument()
  })

  it('activities tab: only shows edit/delete columns in parent mode, and delete requires confirmation', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('tab', { name: 'ACTIVITIES' }))
    expect(screen.getByText(/brush teeth/i)).toBeInTheDocument()
    expect(screen.queryByTitle('Delete')).not.toBeInTheDocument()

    enterParentMode()
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByTitle('Delete'))
    expect(confirmSpy).toHaveBeenCalled()
    expect(screen.queryByText(/brush teeth/i)).not.toBeInTheDocument()
    confirmSpy.mockRestore()
  })

  it('activities tab: editing opens the activity modal pre-filled', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    await user.click(screen.getByRole('tab', { name: 'ACTIVITIES' }))
    await user.click(screen.getByTitle('Edit'))
    expect(screen.getByRole('dialog', { name: /edit activity/i })).toBeInTheDocument()
    expect(screen.getByDisplayValue('Brush Teeth')).toBeInTheDocument()
  })

  it('mini-apps tab: toggles are disabled without parent mode and cannot disable the last one', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('tab', { name: 'MINI-APPS' }))
    const questsToggle = screen.getByRole('button', { name: /quests/i })
    expect(questsToggle).toBeDisabled()

    enterParentMode()
    await user.click(screen.getByRole('button', { name: /focus/i }))
    await user.click(screen.getByRole('button', { name: /days/i }))
    await user.click(screen.getByRole('button', { name: /creature/i }))
    await user.click(screen.getByRole('button', { name: /cafe/i }))
    await user.click(screen.getByRole('button', { name: /📖 read/i }))
    await user.click(screen.getByRole('button', { name: /spell/i }))
    // Now only Quests remains enabled — its toggle must refuse to disable.
    expect(screen.getByRole('button', { name: /quests/i })).toBeDisabled()
  })

  it('days stickers: buttons are disabled without parent mode', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('tab', { name: 'MINI-APPS' }))
    const group = screen.getByRole('group', { name: 'Days stickers' })
    for (const button of within(group).getAllByRole('button')) {
      expect(button).toBeDisabled()
    }
  })

  it('days stickers: AUTO is pressed by default, and a parent can switch to SPACE (persisted)', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('tab', { name: 'MINI-APPS' }))
    const group = screen.getByRole('group', { name: 'Days stickers' })
    expect(within(group).getByRole('button', { name: /auto/i })).toHaveAttribute('aria-pressed', 'true')

    enterParentMode()
    const spaceButton = within(group).getByRole('button', { name: /^🪐 SPACE$/ })
    await user.click(spaceButton)

    expect(spaceButton).toHaveAttribute('aria-pressed', 'true')
    expect(within(group).getByRole('button', { name: /auto/i })).toHaveAttribute('aria-pressed', 'false')
    expect(JSON.parse(localStorage.getItem('st_sticker_season')!)).toBe('space')
  })

  it('mini-apps tab: a parent can turn Spell off', async () => {
    seed()
    const user = userEvent.setup()
    renderPage()
    enterParentMode()

    await user.click(screen.getByRole('tab', { name: 'MINI-APPS' }))
    const spell = screen.getByRole('button', { name: /spell/i })
    expect(spell).toHaveAttribute('aria-pressed', 'true')
    await user.click(spell)
    expect(spell).toHaveAttribute('aria-pressed', 'false')
    expect(JSON.parse(localStorage.getItem('st_mini_apps')!)).not.toContain('spell')
  })

  it('says when each activity happens, so two with the same name can be told apart', async () => {
    seed(undefined, [
      { ...TASK, id: 'am', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
      { ...TASK, id: 'pm', timeBlock: 'BEDTIME', days: ['Fri', 'Mon'] },
    ])
    renderPage()
    await userEvent.click(screen.getByRole('tab', { name: 'ACTIVITIES' }))
    const rows = screen.getAllByRole('row')
    expect(rows[1]).toHaveTextContent(/Morning.*Every day/)
    expect(rows[2]).toHaveTextContent(/Bedtime.*Mon, Fri/)
  })
})
