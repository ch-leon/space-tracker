import { render, screen } from '@testing-library/react'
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
})
