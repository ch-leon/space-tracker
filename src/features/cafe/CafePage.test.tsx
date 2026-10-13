// src/features/cafe/CafePage.test.tsx
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CafePage } from './CafePage'
import { AppProviders } from '../../contexts/AppProviders'
import { useFamily } from '../../contexts/FamilyContext'
import type { Child } from '../../types'
import type { Ticket } from '../../lib/cafe/types'
import { CBSound } from '../../lib/audio'
import { MATCH_TICKETS, RECIPE_TICKETS } from '../../lib/cafe/tickets'
import { getIngredient } from '../../lib/cafe/ingredients'

vi.mock('../../lib/audio', () => ({ CBSound: { enabled: true, play: vi.fn() } }))
vi.mock('../../lib/cafe/rules', async () => {
  const actual = await vi.importActual<typeof import('../../lib/cafe/rules')>('../../lib/cafe/rules')
  return { ...actual, pickShift: (pool: readonly Ticket[], n: number) => pool.slice(0, n) }
})

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

function seed(children: Child[] = [CHILD_A, CHILD_B]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  return render(
    <AppProviders>
      <CafePage />
    </AppProviders>,
  )
}

function startMatch() {
  fireEvent.click(screen.getByRole('button', { name: /match mode/i }))
}

const COOK_MS: Record<string, number> = { patty: 3000, 'bottom bun': 2000, 'top bun': 2000, chips: 4000 }

/** Adds an ingredient to the plate, cooking it at its station first when it needs it. */
function addToPlate(name: string) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^add ${name}$`, 'i') }))
  const cook = COOK_MS[name]
  if (cook === undefined) return
  act(() => {
    vi.advanceTimersByTime(cook + 100)
  })
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${name} ready`, 'i') }))
}

/** The plate order for a ticket, as the tray/station button names. */
function orderFor(ticket: Ticket): string[] {
  return ticket.items.map((id) => getIngredient(id).name.toLowerCase())
}

/** Serve the first five tickets of a pool (the mocked deal). Cooks what needs cooking, then serves. */
function serveShift(pool: readonly Ticket[], afterServe?: (ticket: Ticket) => void) {
  for (const ticket of pool.slice(0, 5)) {
    for (const name of orderFor(ticket)) addToPlate(name)
    fireEvent.click(screen.getByRole('button', { name: /serve it/i }))
    act(() => {
      vi.advanceTimersByTime(1700)
    })
    afterServe?.(ticket)
  }
}

function serveWholeMatchShift() {
  serveShift(MATCH_TICKETS)
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0, 0))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('CafePage', { timeout: 20_000 }, () => {
  it('shows the crew picker with the first child selected', () => {
    seed()
    renderPage()
    expect(screen.getByRole('group', { name: /player/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('home shows three mode cards; only Match is open for a fresh child', () => {
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /match mode/i })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /checkout mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
  })

  it('unlocks are per child', () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidB: ['recipe'] }))
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: /recipe mode\./i })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('tapping a locked card does nothing', () => {
    seed()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /recipe mode, locked/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument() // still on home
  })

  it('falls back to the first child when the selected one is removed', () => {
    function RemoveBo() {
      const { removeChild } = useFamily()
      return (
        <button type="button" onClick={() => removeChild('kidB')}>
          remove Bo
        </button>
      )
    }
    seed()
    render(
      <AppProviders>
        <RemoveBo />
        <CafePage />
      </AppProviders>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
    expect(screen.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'remove Bo' }))
    expect(screen.queryByRole('button', { name: 'Bo' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ava' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('match shift: serve is disabled until the plate matches, then serve advances', () => {
    seed()
    renderPage()
    startMatch()
    expect(screen.getByRole('button', { name: /keep building/i })).toBeDisabled()
    // Pip (m1, 3 items) is first in the mocked deal.
    addToPlate('bottom bun')
    addToPlate('patty')
    addToPlate('top bun')
    expect(screen.getByRole('button', { name: /serve it/i })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /serve it/i }))
    act(() => {
      vi.advanceTimersByTime(1700)
    })
    expect(screen.getByText(/customer 2 of 5/i)).toBeInTheDocument()
  })

  it('crew picker is locked during a shift', () => {
    seed()
    renderPage()
    startMatch()
    expect(screen.getByRole('button', { name: 'Bo' })).toBeDisabled()
  })

  it('a wrong tap wobbles the tile and adds nothing', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /add onion/i }))
    expect(screen.queryByRole('button', { name: /take off the onion/i })).not.toBeInTheDocument()
    expect(CBSound.play).toHaveBeenCalledWith('unpop')
  })

  it('undo and tapping a layer both remove it', () => {
    seed()
    renderPage()
    startMatch()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /take off the patty/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
  })

  it('home button returns to the mode picker', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument()
  })

  describe('stations', () => {
    it('tapping a cookable tile puts it on its station, not the plate', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, cooking patty/i })).toBeInTheDocument()
    })

    it('a cooking slot becomes ready after its cook time and tapping it plates the item', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      act(() => {
        vi.advanceTimersByTime(3100)
      })
      expect(CBSound.play).toHaveBeenCalledWith('tick')
      const ready = screen.getByRole('button', { name: /grill slot 1, patty ready/i })
      fireEvent.click(ready)
      expect(screen.getByRole('button', { name: /take off the patty/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, empty/i })).toBeInTheDocument()
    })

    it('a full station nudges instead of accepting a third patty', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      vi.mocked(CBSound.play).mockClear()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      expect(CBSound.play).toHaveBeenCalledWith('unpop')
      expect(screen.getAllByRole('button', { name: /grill slot \d, cooking patty/i })).toHaveLength(2)
    })

    it('a ready item the plate does not want yet returns to the tray (recipe)', () => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /recipe mode\./i }))
      // r1 = bun-bottom, patty, bun-top. Cook a patty first; the recipe wants the bun first.
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      act(() => {
        vi.advanceTimersByTime(3100)
      })
      vi.mocked(CBSound.play).mockClear()
      fireEvent.click(screen.getByRole('button', { name: /grill slot 1, patty ready/i }))
      expect(CBSound.play).toHaveBeenCalledWith('unpop')
      expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, empty/i })).toBeInTheDocument()
    })

    it('a refused ready top bun never soft-locks the one-slot toaster (recipe)', () => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /recipe mode\./i }))
      // r1 = bottom bun, patty, top bun. Toast the top bun first: the plate refuses it.
      fireEvent.click(screen.getByRole('button', { name: /^add top bun$/i }))
      act(() => {
        vi.advanceTimersByTime(2100)
      })
      vi.mocked(CBSound.play).mockClear()
      fireEvent.click(screen.getByRole('button', { name: /toaster slot 1, top bun ready/i }))
      expect(CBSound.play).toHaveBeenCalledWith('unpop')
      expect(screen.getByRole('button', { name: /toaster slot 1, empty/i })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /take off the top bun/i })).not.toBeInTheDocument()
      // The toaster is free again, so the bottom bun can go on.
      fireEvent.click(screen.getByRole('button', { name: /^add bottom bun$/i }))
      expect(screen.getByRole('button', { name: /toaster slot 1, cooking bottom bun/i })).toBeInTheDocument()
    })

    it('leaving the shift clears the stations', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add chips/i }))
      fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
      startMatch()
      expect(screen.getByRole('button', { name: /fryer slot 1, empty/i })).toBeInTheDocument()
    })
  })

  describe('end of shift', () => {
    it('finishing a match shift shows the summary, awards 5 stars once, unlocks recipe', () => {
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/you served 5/i)).toBeInTheDocument()
      expect(screen.getByText(/★ \+5/)).toBeInTheDocument()
      expect(screen.getByText(/recipe mode is open/i)).toBeInTheDocument()
      const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
      expect(stats.totalStarsEarned).toBe(5)
      expect(JSON.parse(localStorage.getItem('st_cafe_wins')!)['2026-10-07']).toEqual(['kidA'])
      expect(JSON.parse(localStorage.getItem('st_cafe_unlocks')!)).toEqual({ kidA: ['recipe'] })
    })

    it('finishing a recipe shift unlocks checkout', () => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /recipe mode\./i }))
      serveShift(RECIPE_TICKETS)
      expect(screen.getByText(/checkout mode is open/i)).toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_cafe_unlocks')!)).toEqual({ kidA: ['recipe', 'checkout'] })
    })

    it('a second shift the same day is free play: no new stars, replay message', () => {
      localStorage.setItem('st_cafe_wins', JSON.stringify({ '2026-10-07': ['kidA'] }))
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/already earned today's cafe stars/i)).toBeInTheDocument()
      expect(screen.queryByText(/★ \+5/)).not.toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(0)
    })

    it('a real second shift the same day earns no new stars and shows the replay message', () => {
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(5)
      fireEvent.click(screen.getByRole('button', { name: /another shift/i }))
      serveWholeMatchShift()
      expect(screen.getByText(/already earned today's cafe stars/i)).toBeInTheDocument()
      expect(screen.queryByText(/★ \+5/)).not.toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(5)
    })

    it('another child can still earn stars the same day', () => {
      localStorage.setItem('st_cafe_wins', JSON.stringify({ '2026-10-07': ['kidA'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: 'Bo' }))
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/★ \+5/)).toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_cafe_wins')!)['2026-10-07']).toEqual(['kidA', 'kidB'])
    })

    it('summary buttons: another shift re-deals, back home returns to cards', () => {
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      fireEvent.click(screen.getByRole('button', { name: /another shift/i }))
      expect(screen.getByRole('button', { name: /keep building/i })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
      expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument()
    })
  })

  describe('checkout mode', () => {
    beforeEach(() => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe', 'checkout'] }))
    })

    function buildAndServePip() {
      for (const name of ['bottom bun', 'patty', 'top bun']) addToPlate(name)
      fireEvent.click(screen.getByRole('button', { name: /serve it/i }))
      act(() => {
        vi.advanceTimersByTime(1700)
      })
    }

    it('after a correct serve the money round appears with the price; pay enables on exact', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip() // m1, $3
      expect(screen.getByText(/is paying/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /undo/i }).closest('[inert]')).not.toBeNull() // covered shift is unreachable
      expect(screen.getByRole('button', { name: /keep counting/i })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /add a \$1 coin/i }))
      expect(screen.getByRole('button', { name: /pay \$3/i })).toBeEnabled()
    })

    it('going over sweeps the pile and offers a hint', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$5 note/i }))
      expect(CBSound.play).toHaveBeenCalledWith('whoosh')
      act(() => {
        vi.advanceTimersByTime(800)
      })
      expect(screen.queryByRole('button', { name: /take back the \$5/i })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /show me a way/i }))
      const pile = screen.getByTestId('cafe-hint-pile')
      expect(within(pile).getAllByText(/^\$\d+$/).map((el) => el.textContent)).toEqual(['$1', '$2'])
    })

    it('taking a piece back removes it from the total', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      expect(screen.getByText(/you have \$2/i)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /take back the \$2/i }))
      expect(screen.getByText(/you have \$0/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /take back the \$2/i })).not.toBeInTheDocument()
    })

    it('double-tapping Pay banks the price once', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /add a \$1 coin/i }))
      const pay = screen.getByRole('button', { name: /pay \$3/i })
      fireEvent.click(pay)
      fireEvent.click(pay)
      act(() => {
        vi.advanceTimersByTime(1700)
      })
      expect(screen.getByLabelText(/tip jar: \$3/i)).toBeInTheDocument()
    })

    it('a full checkout shift ends with the till total and no new unlock', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      serveShift(MATCH_TICKETS, (ticket) => {
        for (let left = ticket.price; left > 0; left -= left >= 2 ? 2 : 1) {
          fireEvent.click(screen.getByRole('button', { name: left >= 2 ? /add a \$2 coin/i : /add a \$1 coin/i }))
        }
        fireEvent.click(screen.getByRole('button', { name: new RegExp(`pay \\$${ticket.price}`, 'i') }))
        act(() => {
          vi.advanceTimersByTime(1700)
        })
      })
      const total = MATCH_TICKETS.slice(0, 5).reduce((sum, t) => sum + t.price, 0)
      expect(screen.getByText(new RegExp(`\\$${total} in the till`, 'i'))).toBeInTheDocument()
      expect(screen.queryByText(/mode is open/i)).not.toBeInTheDocument()
    })

    it('paying banks the price and moves to the next customer', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /add a \$1 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /pay \$3/i }))
      act(() => {
        vi.advanceTimersByTime(1700)
      })
      expect(screen.getByText(/customer 2 of 5/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/tip jar: \$3/i)).toBeInTheDocument()
    })
  })
})
