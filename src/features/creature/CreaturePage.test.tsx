import { render, screen, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'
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

function seedStars(earned: number) {
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned: earned,
      totalStarsSpent: 0,
      completionHistory: [],
      streakAwardedDates: [],
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
}

function renderPage() {
  return render(
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>
          <CreaturePage />
        </AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>,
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
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsSpent).toBe(CARE_COSTS.feed)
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
    const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
    expect(stats.totalStarsSpent).toBe(0)
  })
})
