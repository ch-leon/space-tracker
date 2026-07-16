import type { ReactNode } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ShopPage } from './ShopPage'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'

function seed(totalStarsEarned: number) {
  localStorage.setItem('st_children', JSON.stringify([]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned,
      totalStarsSpent: 0,
      completionHistory: {},
      streakAwardedDates: {},
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: {},
    }),
  )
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
      <ShopPage />
    </Providers>,
  )
}

function cardFor(title: string) {
  // getByText(title) hits the <h3>; its closest ancestor div is the card's content
  // wrapper, and that wrapper's parent is the card root (which also carries the
  // "YES!!" burst and the price-tag burst as siblings of the content wrapper).
  return screen.getByText(title).closest('div')!.parentElement!
}

/** Redeeming is deliberately two-tap: first tap arms ("SURE? ★N"), second tap spends. */
function buy(title: string) {
  act(() => fireEvent.click(within(cardFor(title)).getByRole('button')))
  act(() => fireEvent.click(within(cardFor(title)).getByRole('button')))
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('ShopPage', () => {
  it('shows REDEEM! for affordable rewards and NEED ★N for unaffordable ones', () => {
    seed(25) // exactly enough for "15 min screen time" (★25), not enough for "Choose dessert" (★30)
    renderPage()
    expect(within(cardFor('15 min screen time')).getByRole('button', { name: /redeem!/i })).toBeInTheDocument()
    expect(within(cardFor('Choose dessert')).getByRole('button', { name: /need ★5/i })).toBeInTheDocument()
  })

  it('first tap arms a SURE? confirm instead of spending; it disarms after 3s', () => {
    seed(25)
    renderPage()
    const button = () => within(cardFor('15 min screen time')).getByRole('button')
    act(() => fireEvent.click(button()))
    expect(button()).toHaveTextContent('SURE? ★25')
    expect(JSON.parse(localStorage.getItem('st_purchases') ?? '[]')).toEqual([]) // not spent yet
    act(() => vi.advanceTimersByTime(3000))
    expect(button()).toHaveTextContent('REDEEM!') // disarmed, still nothing spent
    expect(JSON.parse(localStorage.getItem('st_purchases') ?? '[]')).toEqual([])
  })

  it('buying decrements the star bank and records a purchase', () => {
    seed(25)
    renderPage()
    buy('15 min screen time')
    expect(screen.getByText('0')).toBeInTheDocument() // star bank now empty
    const purchases = JSON.parse(localStorage.getItem('st_purchases')!)
    expect(purchases).toHaveLength(1)
    expect(purchases[0].rewardId).toBe('screen15')
    expect(purchases[0].cost).toBe(25)
  })

  it('cannot overspend: clicking an unaffordable reward records nothing and leaves the bank untouched', () => {
    seed(10)
    renderPage()
    buy('Choose dessert') // costs 30, only have 10
    expect(screen.getByText('10')).toBeInTheDocument() // unchanged
    expect(JSON.parse(localStorage.getItem('st_purchases')!)).toEqual([])
  })

  it('one-time unlocks stay unlocked and cannot be bought twice', () => {
    seed(200) // enough for two Hero Capes (★80 each) if it were repeatable
    renderPage()
    buy('Hero cape')
    expect(within(cardFor('Hero cape')).getByText(/unlocked/i)).toBeInTheDocument()
    expect(within(cardFor('Hero cape')).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('120')).toBeInTheDocument() // charged once (200 - 80)
    const purchases = JSON.parse(localStorage.getItem('st_purchases')!)
    expect(purchases.filter((p: { rewardId: string }) => p.rewardId === 'cape')).toHaveLength(1)
  })

  it('repeatable rewards can be bought again and show a redeemed count', () => {
    seed(50)
    renderPage()
    buy('15 min screen time')
    buy('15 min screen time')
    expect(within(cardFor('15 min screen time')).getByText(/redeemed 2×/i)).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument() // 50 - 25 - 25
  })

  it('shows a transient YES!! burst on purchase that clears after a moment', () => {
    seed(25)
    renderPage()
    buy('15 min screen time')
    expect(screen.getByText('YES!!')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryByText('YES!!')).not.toBeInTheDocument()
  })
})
