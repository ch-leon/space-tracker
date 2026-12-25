import { render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import { CreaturePage } from './CreaturePage'
import { CARE_COSTS } from '../../lib/creature'
import type { Child } from '../../types'

function seedChild(): Child {
  const child: Child = { id: 'c1', name: 'Milo', avatar: '🦊', color: '#ffcf2e' }
  // Seed all three FamilyContext keys or it falls back to SEED_CHILDREN demo data
  // (same setup as src/features/focus/FocusPage.test.tsx lines 14-16).
  localStorage.setItem('st_children', JSON.stringify([child]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  return child
}

/** CARE rows in the one spend ledger, reduced to what these tests assert on. */
function careSpends(): { refId: string; cost: number; childId?: string }[] {
  const spends = JSON.parse(localStorage.getItem('st_star_spends') ?? '[]')
  return spends
    .filter((s: { kind: string }) => s.kind === 'CARE')
    .map((s: { refId: string; cost: number; childId?: string }) => ({ refId: s.refId, cost: s.cost, childId: s.childId }))
}

function seedStars(earned: number) {
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned: earned,
      completionHistory: [],
      streakAwardedDates: [],
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
}

function seedMorningBlockDone() {
  // One MORNING task for c1, completed today (2026-07-15 is a Wednesday in the mocked clock).
  const activity = {
    id: 'act1',
    type: 'TASK',
    title: 'Brush teeth',
    timeBlock: 'MORNING',
    days: ['Wed'],
    icon: '🪥',
    stars: 5,
    assignees: ['c1'],
  }
  localStorage.setItem('st_activities', JSON.stringify([activity]))
  localStorage.setItem('st_completions', JSON.stringify([{ activityId: 'act1', childId: 'c1', date: '2026-07-15' }]))
}

function seedCreature() {
  localStorage.setItem(
    'st_creatures',
    JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
  )
}

function renderPage() {
  return render(
    <AppProviders>
      <CreaturePage />
    </AppProviders>,
  )
}

describe('CreaturePage', () => {
  beforeEach(() => {
    localStorage.clear()
    seedChild()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-15T08:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the starter picker when the child has no creature', () => {
    seedStars(20)
    renderPage()
    expect(screen.getByText(/PICK YOUR/i)).toBeInTheDocument()
  })

  it('adopting a starter creates the creature and shows the care screen', () => {
    seedStars(20)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Ember/i }))
    fireEvent.change(screen.getByLabelText(/name your creature/i), { target: { value: 'Blaze' } })
    fireEvent.click(screen.getByRole('button', { name: /ADOPT!/i }))
    expect(screen.getByRole('heading', { name: /Blaze/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: new RegExp(`FEED.*${CARE_COSTS.feed}`) })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('a care action spends stars and logs a care event', () => {
    seedStars(20)
    localStorage.setItem(
      'st_creatures',
      JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /FEED/i }))
    expect(JSON.parse(localStorage.getItem('st_creature_care')!)).toHaveLength(1)
    // Care is a CARE-kind row in the one spend ledger — not a separate counter.
    expect(careSpends()).toEqual([{ refId: 'feed', cost: CARE_COSTS.feed, childId: 'c1' }])
  })

  it('a care tap is refused and spends nothing when the balance cannot cover the cost', () => {
    seedStars(1) // less than any action cost
    localStorage.setItem(
      'st_creatures',
      JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
    )
    renderPage()
    // Unaffordable at 1 star: the button label swaps to "NEED ★N", so locate it by its
    // icon (stable across affordability) rather than the FEED text.
    const feed = screen.getByRole('button', { name: /🍎/ })
    expect(feed).toHaveTextContent('NEED ★1')
    fireEvent.click(feed)
    expect(localStorage.getItem('st_creature_care') ?? '[]').toBe('[]')
    expect(careSpends()).toEqual([])
  })

  it("cannot care for a creature with a sibling's stars", () => {
    localStorage.setItem(
      'st_children',
      JSON.stringify([
        { id: 'c1', name: 'Milo', avatar: '🦊', color: '#ffcf2e' },
        { id: 'c2', name: 'Zed', avatar: '🐻', color: '#ffcf2e' },
      ]),
    )
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({ totalStarsEarned: 50, bonusByDate: { '2026-07-14': { c2: 50 } }, completionHistory: {}, streakAwardedDates: {} }),
    )
    seedCreature()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /🍎/ }))
    expect(careSpends()).toEqual([])
  })

  it('shows a charged adventure meter when a block is fully complete', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeEnabled()
    expect(screen.getByText(/1 adventure ready/i)).toBeInTheDocument()
  })

  it('adventure meter is disabled with no completed block', () => {
    seedStars(20)
    seedCreature()
    renderPage()
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeDisabled()
  })

  it('sending the creature departs it: away state, care hidden, adventure logged', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /SEND OFF/i }))
    fireEvent.click(screen.getByRole('button', { name: /Crystal Caves/i }))
    expect(JSON.parse(localStorage.getItem('st_creature_adventures')!)).toHaveLength(1)
    expect(screen.getByText(/ON AN ADVENTURE/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /FEED/i })).not.toBeInTheDocument()
    // Meter spent: no second send available.
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeDisabled()
  })

  it('when the trip ends, the postcard shows and a souvenir lands on the shelf', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /SEND OFF/i }))
    fireEvent.click(screen.getByRole('button', { name: /Crystal Caves/i }))
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000 + 60_000) // 2h trip + one tick
    })
    expect(screen.getByText(/POSTCARD FROM CRYSTAL CAVES/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /WELCOME HOME/i }))
    expect(screen.queryByText(/POSTCARD FROM/i)).not.toBeInTheDocument()
    expect(screen.getByText(/KEEPSAKE SHELF/i)).toBeInTheDocument()
    // Care actions are back.
    expect(screen.getByRole('button', { name: /FEED/i })).toBeInTheDocument()
  })
})
