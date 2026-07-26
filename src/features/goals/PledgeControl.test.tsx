import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PledgeControl } from './PledgeControl'
import type { Child } from '../../types'

const CREW: Child[] = [
  { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' },
  { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' },
]

describe('PledgeControl', () => {
  it('offers each distinct amount', () => {
    render(<PledgeControl options={[5, 10]} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByRole('button', { name: /pledge 5 stars/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
  })

  it('says so when there is nothing to pledge', () => {
    render(<PledgeControl options={[]} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByText(/no stars yet/i)).toBeInTheDocument()
  })

  it('asks who is pledging before committing anything', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl options={[10]} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))

    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
    expect(onPledge).not.toHaveBeenCalled()
  })

  it('commits with the tapped hero', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl options={[10]} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as mia/i }))

    expect(onPledge).toHaveBeenCalledWith('mia', 10)
  })

  it('returns to the amount buttons after committing', async () => {
    render(<PledgeControl options={[10]} crew={CREW} onPledge={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
  })

  it('disarms itself after 3 seconds', () => {
    // fireEvent + advanceTimersByTime, matching ShopPage.test.tsx's confirm-timeout test.
    // userEvent's async pointer sequence deadlocks against fake timers here.
    vi.useFakeTimers()
    try {
      render(<PledgeControl options={[10]} crew={CREW} onPledge={vi.fn()} />)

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
