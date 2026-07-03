import type { ReactNode } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { act, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'
import { AuthProvider } from '../../contexts/AuthContext'
import { FamilyProvider } from '../../contexts/FamilyContext'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'

function renderShell(initialPath = '/quests') {
  const Providers = ({ children }: { children: ReactNode }) => (
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>
  )
  return render(
    <Providers>
      <MemoryRouter initialEntries={[initialPath]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<Shell />}>
            <Route path="quests" element={<div>Quests content</div>} />
            <Route path="focus" element={<div>Focus content</div>} />
            <Route path="days" element={<div>Days content</div>} />
            <Route path="shop" element={<div>Shop content</div>} />
            <Route path="family" element={<div>Family content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Providers>,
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
    for (const label of ['Quests', 'Focus', 'Days', 'Shop', 'Family']) {
      expect(within(nav).getByText(label)).toBeInTheDocument()
    }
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
    expect(screen.getByText('SPACE TRACKER')).toBeInTheDocument()
    // Only one nav landmark (sidebar) — no duplicate bottom-bar nav.
    expect(screen.getAllByRole('navigation', { name: /main/i })).toHaveLength(1)
  })

  it('renders the bottom tab bar (not the sidebar) at phone widths', () => {
    setWidth(375)
    renderShell()
    expect(screen.queryByText('SPACE TRACKER')).not.toBeInTheDocument()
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
