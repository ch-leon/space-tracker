import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PledgeControl } from './PledgeControl'
import type { Child } from '../../types'

const CREW: Child[] = [
  { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' },
  { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' },
]

/** Plenty of bank and a large goal, so every step is offered unclamped. */
const ROOMY = { available: 1000, remaining: 1000 }

describe('PledgeControl', () => {
  it('offers each step when nothing constrains them', () => {
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
    for (const amount of [5, 10, 25, 50]) {
      expect(screen.getByRole('button', { name: new RegExp(`pledge ${amount} stars`, 'i') })).toBeInTheDocument()
    }
  })

  it('collapses steps that clamp to the same amount', () => {
    render(<PledgeControl available={500} remaining={3} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByRole('button', { name: /pledge 3 stars/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge 5 stars/i })).not.toBeInTheDocument()
  })

  it('says so when there is nothing to pledge', () => {
    render(<PledgeControl available={0} remaining={100} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByText(/no stars yet/i)).toBeInTheDocument()
  })

  it('asks who is pledging before committing anything', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))

    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
    expect(onPledge).not.toHaveBeenCalled()
  })

  it('commits with the tapped hero', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as mia/i }))

    expect(onPledge).toHaveBeenCalledWith('mia', 10)
  })

  it('returns to the amount buttons after committing', async () => {
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
  })

  it('re-clamps an armed amount when the bank shrinks before the hero is tapped', async () => {
    // A sibling goal panel drained the bank while this one sat armed. Committing the
    // stale 50 would overdraw; only what is still available may be pledged.
    const onPledge = vi.fn()
    const { rerender } = render(<PledgeControl available={60} remaining={500} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 50 stars/i }))
    rerender(<PledgeControl available={8} remaining={500} crew={CREW} onPledge={onPledge} />)
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(onPledge).toHaveBeenCalledWith('leo', 8)
  })

  it('withdraws the hero prompt entirely if the bank empties while armed', async () => {
    // Nothing is committable, so there is nothing left to tap — the armed prompt is
    // replaced rather than left offering a pledge that would overdraw.
    const onPledge = vi.fn()
    const { rerender } = render(<PledgeControl available={60} remaining={500} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 50 stars/i }))
    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()

    rerender(<PledgeControl available={0} remaining={500} crew={CREW} onPledge={onPledge} />)

    expect(screen.queryByRole('button', { name: /as leo/i })).not.toBeInTheDocument()
    expect(screen.getByText(/no stars yet/i)).toBeInTheDocument()
    expect(onPledge).not.toHaveBeenCalled()
  })

  it('disarms itself after 3 seconds', () => {
    // fireEvent + advanceTimersByTime, matching ShopPage.test.tsx's confirm-timeout test.
    // userEvent's async pointer sequence deadlocks against fake timers here.
    vi.useFakeTimers()
    try {
      render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)

      act(() => fireEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i })))
      expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()

      act(() => vi.advanceTimersByTime(3000))
      expect(screen.queryByText(/who's pledging/i)).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
