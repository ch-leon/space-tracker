import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { GoalsPage } from './GoalsPage'
import { AppProviders } from '../../contexts/AppProviders'
import type { Child, FamilyGoal } from '../../types'

const CHILD: Child = { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' }

function seed(goals: FamilyGoal[] = []) {
  localStorage.setItem('st_children', JSON.stringify([CHILD]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  localStorage.setItem('st_family_goals', JSON.stringify(goals))
  localStorage.setItem('st_star_spends', JSON.stringify([]))
}

/** Gives the family a spendable balance without replaying task completion. */
function seedEarned(totalStarsEarned: number) {
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned,
      completionHistory: {},
      streakAwardedDates: {},
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
}

const TRAMPOLINE: FamilyGoal = {
  id: 'g1',
  title: 'Trampoline',
  icon: '🤸',
  cost: 100,
  createdAt: '2026-07-01T00:00:00.000Z',
}

const renderPage = () =>
  render(
    <AppProviders>
      <GoalsPage />
    </AppProviders>,
  )

beforeEach(() => localStorage.clear())

describe('GoalsPage', () => {
  it('invites a grown-up to set a goal when there are none', () => {
    seed()
    renderPage()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('shows the star bank', () => {
    seed()
    renderPage()
    expect(screen.getByText(/star bank/i)).toBeInTheDocument()
  })

  it('lists every open goal', () => {
    seed([
      { id: 'g1', title: 'Trampoline', icon: '🤸', cost: 100, createdAt: '2026-07-01T00:00:00.000Z' },
      { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' },
    ])
    renderPage()
    expect(screen.getByText('Trampoline')).toBeInTheDocument()
    expect(screen.getByText('Zoo day')).toBeInTheDocument()
  })

  it('shows redeemed goals on the trophy shelf, not among open goals', () => {
    seed([
      {
        id: 'g1',
        title: 'Old trampoline',
        icon: '🤸',
        cost: 100,
        createdAt: '2026-07-01T00:00:00.000Z',
        redeemedAt: '2026-07-10T00:00:00.000Z',
      },
    ])
    renderPage()
    expect(screen.getByText(/trophy shelf/i)).toBeInTheDocument()
    expect(screen.getByText('Old trampoline')).toBeInTheDocument()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('pledging moves stars from the bank into the goal', async () => {
    seed([TRAMPOLINE])
    seedEarned(60)
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /pledge 25 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByText('★25 / ★100')).toBeInTheDocument()
    expect(screen.getByText('35')).toBeInTheDocument() // 60 earned − 25 pledged
  })

  it('offers only what the bank can cover', () => {
    seed([TRAMPOLINE])
    seedEarned(7)
    renderPage()

    expect(screen.getByRole('button', { name: /pledge 5 stars/i })).toBeInTheDocument()
    // 10/25/50 all clamp to the 7 available, collapsing to a single +★7.
    expect(screen.getByRole('button', { name: /pledge 7 stars/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge 10 stars/i })).not.toBeInTheDocument()
  })

  it('shows REACHED once the target is met', () => {
    seed([{ ...TRAMPOLINE, cost: 20 }])
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 20, date: '2026-07-02' }]),
    )
    renderPage()

    expect(screen.getByText(/reached!/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge/i })).not.toBeInTheDocument()
  })

  it('shows each hero’s contribution separately', async () => {
    localStorage.setItem(
      'st_children',
      JSON.stringify([CHILD, { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' }]),
    )
    localStorage.setItem('st_activities', JSON.stringify([]))
    localStorage.setItem('st_completions', JSON.stringify([]))
    localStorage.setItem('st_family_goals', JSON.stringify([TRAMPOLINE]))
    localStorage.setItem('st_star_spends', JSON.stringify([]))
    seedEarned(60)
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /pledge 25 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))
    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as mia/i }))

    expect(screen.getByText('★35 / ★100')).toBeInTheDocument()
    expect(screen.getByText('★25')).toBeInTheDocument() // Leo's share
    expect(screen.getByText('★10')).toBeInTheDocument() // Mia's share
  })

  it('pledging to one goal reduces what the other can take', async () => {
    seed([TRAMPOLINE, { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' }])
    seedEarned(30)
    renderPage()

    // Both start offering ★25; spending 25 on the first leaves only 5 for the second.
    expect(screen.getAllByRole('button', { name: /pledge 25 stars/i })).toHaveLength(2)
    await userEvent.click(screen.getAllByRole('button', { name: /pledge 25 stars/i })[0])
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    // 5 stars left, so BOTH goals now offer only +★5 — the shared bank constrains every
    // goal at once, which is the intended tension.
    expect(screen.queryByRole('button', { name: /pledge 25 stars/i })).not.toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /pledge 5 stars/i })).toHaveLength(2)
  })
})
