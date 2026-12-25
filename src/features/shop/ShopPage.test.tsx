import { useEffect } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ShopPage } from './ShopPage'
import { AppProviders } from '../../contexts/AppProviders'
import { useAppSettings } from '../../contexts/AppSettingsContext'

const AVA = { id: 'ava', name: 'Ava', avatar: 'a', color: '#102030' }
const BEN = { id: 'ben', name: 'Ben', avatar: 'b', color: '#203040' }

/** Household `totalStarsEarned` is a decoy. Shop must read each child's bonus wallet. */
function seed(avaStars: number, benStars = 0) {
  localStorage.setItem('st_children', JSON.stringify([AVA, BEN]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  localStorage.setItem(
    'st_star_stats',
    JSON.stringify({
      totalStarsEarned: 5000,
      completionHistory: {},
      streakAwardedDates: {},
      currentStreak: 0,
      longestStreak: 0,
      bonusByDate: { '2026-07-06': { ava: avaStars, ben: benStars }, 'wallets-settled': {} },
    }),
  )
}

function SelectHero({ heroId }: { heroId: string | null }) {
  const { setFilterChild } = useAppSettings()
  useEffect(() => {
    setFilterChild(heroId)
  }, [heroId, setFilterChild])
  return null
}

function renderPage(heroId: string | null = 'ava') {
  return render(
    <AppProviders>
      <SelectHero heroId={heroId} />
      <ShopPage />
    </AppProviders>,
  )
}

/** The persisted spend ledger — PURCHASE rows only, which is all this page writes. */
function purchaseRows(): { refId: string; cost: number; childId?: string }[] {
  const spends = JSON.parse(localStorage.getItem('st_star_spends') ?? '[]')
  return spends.filter((s: { kind: string }) => s.kind === 'PURCHASE')
}

function wallet(id: string) {
  return screen.getByTestId(`wallet-${id}`)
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
    expect(button()).toHaveTextContent("YOU'LL SPEND AVA'S ★25")
    expect(purchaseRows()).toEqual([]) // not spent yet
    act(() => vi.advanceTimersByTime(3000))
    expect(button()).toHaveTextContent('REDEEM!') // disarmed, still nothing spent
    expect(purchaseRows()).toEqual([])
  })

  it('buying decrements the star bank and records a purchase', () => {
    seed(25)
    renderPage()
    buy('15 min screen time')
    expect(wallet('ava')).toHaveTextContent(/^0$/) // star bank now empty
    const purchases = purchaseRows()
    expect(purchases).toHaveLength(1)
    expect(purchases[0]).toMatchObject({ refId: 'screen15', cost: 25, childId: 'ava' })
  })

  it('cannot overspend: clicking an unaffordable reward records nothing and leaves the bank untouched', () => {
    seed(10)
    renderPage()
    buy('Choose dessert') // costs 30, only have 10
    expect(wallet('ava')).toHaveTextContent(/^10$/) // unchanged
    expect(purchaseRows()).toEqual([])
  })

  it('one-time unlocks stay unlocked and cannot be bought twice', () => {
    seed(200) // enough for two Hero Capes (★80 each) if it were repeatable
    renderPage()
    buy('Hero cape')
    expect(within(cardFor('Hero cape')).getByText(/unlocked/i)).toBeInTheDocument()
    expect(within(cardFor('Hero cape')).queryByRole('button')).not.toBeInTheDocument()
    expect(wallet('ava')).toHaveTextContent(/^120$/) // charged once (200 - 80)
    expect(purchaseRows().filter((p) => p.refId === 'cape')).toHaveLength(1)
  })

  it('an unlock belongs to the hero who bought it, so a sibling can still get their own', () => {
    seed(80, 80)
    renderPage('ava')
    buy('Hero cape')
    act(() => fireEvent.click(screen.getByRole('button', { name: /^Ben,/ })))
    buy('Hero cape')
    expect(purchaseRows().map((p) => p.childId)).toEqual(['ava', 'ben'])
  })

  it('an unlock bought before spends had an owner stays unlocked for everyone', () => {
    seed(80, 80)
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 'hist', kind: 'PURCHASE', refId: 'cape', cost: 80, date: '2026-01-01' }]),
    )
    renderPage('ben')
    expect(within(cardFor('Hero cape')).getByText(/unlocked/i)).toBeInTheDocument()
  })

  it('a bought cape shows on that hero and not on a sibling', () => {
    seed(80, 80)
    renderPage('ava')
    expect(screen.queryByTestId('crew-cape')).not.toBeInTheDocument()
    buy('Hero cape')
    expect(within(screen.getByRole('button', { name: /^Ava,/ })).getByTestId('crew-cape')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /^Ben,/ })).queryByTestId('crew-cape')).not.toBeInTheDocument()
  })

  it('repeatable rewards can be bought again and show a redeemed count', () => {
    seed(50)
    renderPage()
    buy('15 min screen time')
    buy('15 min screen time')
    expect(within(cardFor('15 min screen time')).getByText(/redeemed 2×/i)).toBeInTheDocument()
    expect(wallet('ava')).toHaveTextContent(/^0$/) // 50 - 25 - 25
  })

  it('shows a transient YES!! burst on purchase that clears after a moment', () => {
    seed(25)
    renderPage()
    buy('15 min screen time')
    expect(screen.getByText('YES!!')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryByText('YES!!')).not.toBeInTheDocument()
  })

  it('uses the acting child wallet, not the household sum', () => {
    seed(100, 5)
    const poor = renderPage('ben')
    expect(within(cardFor('15 min screen time')).getByRole('button', { name: /need ★20/i })).toBeInTheDocument()
    poor.unmount()
    renderPage('ava')
    expect(within(cardFor('15 min screen time')).getByRole('button', { name: /redeem!/i })).toBeInTheDocument()
    expect(wallet('ava')).toHaveTextContent(/^100$/)
  })

  it('confirm copy names the acting child as the payer', () => {
    seed(25)
    renderPage('ava')
    const button = () => within(cardFor('15 min screen time')).getByRole('button')
    act(() => fireEvent.click(button()))
    expect(button()).toHaveTextContent("YOU'LL SPEND AVA'S ★25")
    expect(button().textContent ?? '').not.toMatch(/family bank|star bank/i)
  })

  it('debits only the acting child and leaves the sibling wallet unchanged', () => {
    seed(40, 12)
    renderPage('ava')
    expect(wallet('ava')).toHaveTextContent(/^40$/)
    buy('15 min screen time')
    expect(wallet('ava')).toHaveTextContent(/^15$/)
    expect(purchaseRows()[0]).toMatchObject({ refId: 'screen15', cost: 25, childId: 'ava' })
    expect(wallet('ben')).toHaveTextContent(/^12$/)
  })

  it('does not spend the household bank when the crew filter has no acting child', () => {
    seed(100, 100)
    renderPage(null)
    expect(screen.queryByRole('button', { name: /redeem!/i })).not.toBeInTheDocument()
    expect(purchaseRows()).toEqual([])
  })

  it('keeps a historical purchase with no childId unattributed and off the wallet', () => {
    seed(30)
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 'hist', kind: 'PURCHASE', refId: 'movie', cost: 100, date: '2026-01-01' }]),
    )
    renderPage('ava')
    expect(wallet('ava')).toHaveTextContent(/^30$/)
    buy('15 min screen time')
    const spends = JSON.parse(localStorage.getItem('st_star_spends') ?? '[]') as {
      id: string
      childId?: string
      refId: string
      cost: number
      date: string
      kind: string
    }[]
    const historical = spends.find((s) => s.id === 'hist')
    expect(historical).toEqual({ id: 'hist', kind: 'PURCHASE', refId: 'movie', cost: 100, date: '2026-01-01' })
    expect(historical?.childId).toBeUndefined()
    expect(purchaseRows().find((p) => p.refId === 'screen15')).toMatchObject({ childId: 'ava', cost: 25 })
    expect(wallet('ava')).toHaveTextContent(/^5$/)
  })
})
