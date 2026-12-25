import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PurchaseHistory } from './PurchaseHistory'
import type { StarSpend } from '../../types'

const purchase = (over: Partial<StarSpend> = {}): StarSpend => ({
  id: 's1',
  kind: 'PURCHASE',
  refId: 'movie',
  cost: 60,
  date: '2026-07-01',
  ...over,
})

describe('PurchaseHistory', () => {
  it('says nothing has been redeemed yet when empty', () => {
    render(<PurchaseHistory purchases={[]} crew={[]} />)
    expect(screen.getByText(/nothing redeemed yet/i)).toBeInTheDocument()
  })

  it('resolves the reward title from the catalog', () => {
    render(<PurchaseHistory purchases={[purchase({ refId: 'movie' })]} crew={[]} />)
    expect(screen.getByText('Movie night pick')).toBeInTheDocument()
  })

  it('lists newest first', () => {
    const rows = [
      purchase({ id: 'a', refId: 'screen15', cost: 25, date: '2026-07-01' }),
      purchase({ id: 'b', refId: 'toy', cost: 200, date: '2026-07-20' }),
    ]
    render(<PurchaseHistory purchases={rows} crew={[]} />)
    const items = screen.getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(items[0]).toContain('New toy')
    expect(items[1]).toContain('15 min screen time')
  })

  it('renders an unknown reward id as earlier spending', () => {
    render(<PurchaseHistory purchases={[purchase({ refId: 'legacy', cost: 15 })]} crew={[]} />)
    expect(screen.getByText(/earlier spending/i)).toBeInTheDocument()
  })

  it('totals what has been spent on rewards', () => {
    const rows = [purchase({ id: 'a', cost: 60 }), purchase({ id: 'b', refId: 'toy', cost: 200 })]
    render(<PurchaseHistory purchases={rows} crew={[]} />)
    expect(screen.getByText(/★260 spent on rewards/i)).toBeInTheDocument()
  })

  it('does not reorder the caller’s array', () => {
    const rows = [purchase({ id: 'a', date: '2026-07-01' }), purchase({ id: 'b', date: '2026-07-20' })]
    render(<PurchaseHistory purchases={rows} crew={[]} />)
    expect(rows.map((r) => r.id)).toEqual(['a', 'b'])
  })
})
