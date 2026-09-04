import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { AuthProvider, useAuth } from '../../contexts/AuthContext'
import { LoginPage } from './LoginPage'
import { RequireAuth } from './RequireAuth'

vi.mock('../../lib/supabase', () => ({
  supabase: null,
  isSupabaseConfigured: () => false,
  requireSupabase: () => {
    throw new Error('not configured')
  },
}))

function Probe() {
  const { mode, family } = useAuth()
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="family">{family?.name ?? 'none'}</span>
    </div>
  )
}

describe('auth gate (local / CI mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('AuthProvider exposes SEED_FAMILY in local mode', () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    )
    expect(screen.getByTestId('mode')).toHaveTextContent('local')
    expect(screen.getByTestId('family')).toHaveTextContent('The Crew')
  })

  it('RequireAuth allows shell routes in local mode', () => {
    render(
      <MemoryRouter initialEntries={['/quests']}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/quests" element={<div>QUESTS OK</div>} />
            </Route>
            <Route path="/login" element={<div>LOGIN</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    expect(screen.getByText('QUESTS OK')).toBeInTheDocument()
  })

  it('LoginPage redirects to quests when already local-authenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/quests" element={<div>QUESTS</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
    await waitFor(() => expect(screen.getByText('QUESTS')).toBeInTheDocument())
  })
})
