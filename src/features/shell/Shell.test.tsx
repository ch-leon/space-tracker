import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { act, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { AppProviders } from '../../contexts/AppProviders'

function renderShell(initialPath = '/quests') {
  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[initialPath]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<Shell />}>
            <Route path="quests" element={<div>Quests content</div>} />
            <Route path="focus" element={<div>Focus content</div>} />
            <Route path="days" element={<div>Days content</div>} />
            <Route path="goals" element={<div>Goals content</div>} />
            <Route path="shop" element={<div>Shop content</div>} />
            <Route path="family" element={<div>Family content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  )
}

function setWidth(width: number) {
  act(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width })
    window.dispatchEvent(new Event('resize'))
  })
}

beforeEach(() => {
  localStorage.clear()
  setWidth(1200) // default to desktop/rail layout
})

describe('Shell', () => {
  it('renders every nav item when all mini-apps are enabled, plus Shop and Family', () => {
    renderShell()
    const nav = screen.getByRole('navigation', { name: /main/i })
    for (const label of ['Quests', 'Focus', 'Days', 'Creature', 'Cafe', 'Read', 'Spell', 'Goals', 'Shop', 'Family']) {
      expect(within(nav).getByText(label)).toBeInTheDocument()
    }
  })

  it('shows Spell in the nav on a fresh install and hides it when a saved list omits it', () => {
    const first = renderShell()
    const nav = screen.getByRole('navigation', { name: /main/i })
    expect(within(nav).getByRole('link', { name: 'Spell' })).toHaveAttribute('href', '/spell')
    first.unmount()

    localStorage.setItem('st_cafe_defaulted', '1')
    localStorage.setItem('st_mini_apps', JSON.stringify(['quests', 'focus', 'days', 'creature', 'cafe', 'read']))
    renderShell()
    const saved = screen.getByRole('navigation', { name: /main/i })
    expect(within(saved).queryByRole('link', { name: 'Spell' })).not.toBeInTheDocument()
    expect(within(saved).getByRole('link', { name: 'Read' })).toHaveAttribute('href', '/read')
  })

  it('shows Read in the nav on a fresh install', () => {
    renderShell()
    const nav = screen.getByRole('navigation', { name: /main/i })
    expect(within(nav).getByRole('link', { name: 'Read' })).toHaveAttribute('href', '/read')
  })

  it('keeps Read out of the nav where the mini-apps were saved before Read existed', () => {
    localStorage.setItem('st_mini_apps', JSON.stringify(['quests', 'focus', 'days', 'creature']))
    renderShell()
    const nav = screen.getByRole('navigation', { name: /main/i })
    expect(within(nav).queryByRole('link', { name: 'Read' })).not.toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: 'Cafe' })).toHaveAttribute('href', '/cafe')
    expect(within(nav).getByRole('link', { name: 'Creature' })).toBeInTheDocument() // the saved list applies
  })

  it('marks the active route current and renders its content', () => {
    renderShell('/focus')
    expect(screen.getByText('Focus content')).toBeInTheDocument()
    const activeLink = screen.getByRole('link', { name: /focus/i })
    expect(activeLink).toHaveAttribute('aria-current', 'page')
    const questsLink = screen.getByRole('link', { name: /quests/i })
    expect(questsLink).not.toHaveAttribute('aria-current')
  })

  it('renders the desktop sidebar at wide viewports and no bottom bar', () => {
    setWidth(1200)
    renderShell()
    expect(screen.getByText(/THE CREW/i)).toBeInTheDocument()
    expect(screen.getAllByText(/SPACE TRACKER/i).length).toBeGreaterThanOrEqual(1)
    // Only one nav landmark (sidebar) — no duplicate bottom-bar nav.
    expect(screen.getAllByRole('navigation', { name: /main/i })).toHaveLength(1)
  })

  it('renders the bottom tab bar (not the sidebar) at phone widths', () => {
    setWidth(375)
    renderShell()
    // Header brand shows; sidebar "THE CREW" does not at phone widths.
    expect(screen.queryByText(/^THE CREW$/i)).not.toBeInTheDocument()
    expect(screen.getAllByText(/SPACE TRACKER/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByRole('navigation', { name: /main/i })).toHaveLength(1)
  })

  it('toggles sound via the header control', async () => {
    const user = userEvent.setup()
    renderShell()
    const toggle = screen.getByTitle(/mute sound/i)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await user.click(toggle)
    expect(screen.getByTitle(/unmute sound/i)).toHaveAttribute('aria-pressed', 'false')
  })
})
