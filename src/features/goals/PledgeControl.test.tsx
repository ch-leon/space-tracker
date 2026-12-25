import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PledgeControl } from './PledgeControl'
import type { Child } from '../../types'

const CREW: Child[] = [
  { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' },
  { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' },
]

/** Leo has plenty, Mia has 8. */
const wallets = (leo: number, mia: number) => (id: string) => (id === 'leo' ? leo : mia)
const ROOMY = { walletOf: wallets(1000, 8), remaining: 1000 }

const tap = (name: RegExp) => userEvent.click(screen.getByRole('button', { name }))

describe('PledgeControl', () => {
  it('asks who is pledging before offering any amount', () => {
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge \d+ stars/i })).not.toBeInTheDocument()
  })

  it('offers each step to a hero who can afford them all', async () => {
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
    await tap(/^pledge as leo/i)
    for (const amount of [5, 10, 25, 50]) {
      expect(screen.getByRole('button', { name: `Pledge ${amount} stars as Leo` })).toBeInTheDocument()
    }
  })

  it("offers only what the picked hero's own stars cover, however rich a sibling is", async () => {
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
    await tap(/^pledge as mia/i)
    expect(screen.getAllByRole('button', { name: /stars as mia/i }).map((b) => b.textContent)).toEqual(['+★5', '+★8'])
  })

  it('collapses steps that clamp to what the goal still needs', async () => {
    render(<PledgeControl {...ROOMY} remaining={3} crew={CREW} onPledge={vi.fn()} />)
    await tap(/^pledge as leo/i)
    expect(screen.getAllByRole('button', { name: /stars as leo/i })).toHaveLength(1)
  })

  it('commits with the picked hero, then asks again', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl {...ROOMY} crew={CREW} onPledge={onPledge} />)
    await tap(/^pledge as leo/i)
    expect(onPledge).not.toHaveBeenCalled()
    await tap(/pledge 10 stars/i)
    expect(onPledge).toHaveBeenCalledWith('leo', 10)
    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
  })

  it('will not let a hero with no stars pledge', () => {
    render(<PledgeControl walletOf={wallets(20, 0)} remaining={100} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByRole('button', { name: /mia has no stars/i })).toBeDisabled()
  })

  it('says so when nobody has anything to pledge', () => {
    render(<PledgeControl walletOf={wallets(0, 0)} remaining={100} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByText(/no stars yet/i)).toBeInTheDocument()
  })

  it('shrinks the offer when the hero spends elsewhere while picked', async () => {
    const { rerender } = render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
    await tap(/^pledge as leo/i)
    rerender(<PledgeControl walletOf={wallets(3, 8)} remaining={1000} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getAllByRole('button', { name: /stars as leo/i }).map((b) => b.textContent)).toEqual(['+★3'])
  })

  it('goes back to the faces when the picked hero is tapped, or after 6 seconds', () => {
    // fireEvent, not userEvent: its async pointer sequence deadlocks against fake timers.
    vi.useFakeTimers()
    try {
      render(<PledgeControl {...ROOMY} crew={CREW} onPledge={vi.fn()} />)
      const pick = () => act(() => void fireEvent.click(screen.getByRole('button', { name: /^pledge as leo/i })))
      pick()
      act(() => void fireEvent.click(screen.getByRole('button', { name: /not leo/i })))
      expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
      pick()
      act(() => void vi.advanceTimersByTime(6000))
      expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
