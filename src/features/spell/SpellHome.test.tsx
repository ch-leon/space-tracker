import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppProviders } from '../../contexts/AppProviders'
import { SpellGameLayout, SpellHome } from './SpellHome'

describe('SpellHome', () => {
  it('opens a game and comes back to the picker', async () => {
    const user = userEvent.setup()
    render(
      <AppProviders>
        <MemoryRouter initialEntries={['/spell']}>
          <Routes>
            <Route path="/spell" element={<SpellHome />} />
            <Route path="/spell" element={<SpellGameLayout />}>
              <Route path="machine" element={<p>machine game</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AppProviders>,
    )
    expect(screen.getByRole('link', { name: /space spell/i })).toHaveAttribute('href', '/spell/rocket')
    await user.click(screen.getByRole('link', { name: /word machine/i }))
    expect(screen.getByText('machine game')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /games/i }))
    expect(screen.getByRole('link', { name: /word machine/i })).toBeInTheDocument()
  })
})
