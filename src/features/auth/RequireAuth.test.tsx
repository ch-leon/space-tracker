import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const signInWithOtp = vi.fn()
const signOut = vi.fn()
const getSession = vi.fn()
const onAuthStateChange = vi.fn()

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => getSession(...args),
      onAuthStateChange: (...args: unknown[]) => onAuthStateChange(...args),
      signInWithOtp: (...args: unknown[]) => signInWithOtp(...args),
      signOut: (...args: unknown[]) => signOut(...args),
    },
    from: vi.fn(),
  },
  requireSupabase: () => {
    throw new Error('unused')
  },
}))

vi.mock('../../lib/familyAuth', () => ({
  loadOrCreateFamily: vi.fn(async () => ({ id: 'fam-live', name: 'Live Crew' })),
}))

describe('RequireAuth (supabase mode)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSession.mockResolvedValue({ data: { session: null } })
    onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    })
  })

  it('redirects unauthenticated users to /login', async () => {
    const { RequireAuth } = await import('./RequireAuth')
    const { AuthProvider } = await import('../../contexts/AuthContext')

    render(
      <MemoryRouter initialEntries={['/quests']}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/quests" element={<div>QUESTS SECRET</div>} />
            </Route>
            <Route path="/login" element={<div>LOGIN PLEASE</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText('LOGIN PLEASE')).toBeInTheDocument())
    expect(screen.queryByText('QUESTS SECRET')).not.toBeInTheDocument()
  })

  it('allows quests when a session + family resolve', async () => {
    getSession.mockResolvedValue({
      data: {
        session: {
          user: { id: 'user-1', email: 'a@b.com' },
          access_token: 'x',
        },
      },
    })

    const { RequireAuth } = await import('./RequireAuth')
    const { AuthProvider } = await import('../../contexts/AuthContext')

    render(
      <MemoryRouter initialEntries={['/quests']}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/quests" element={<div>QUESTS SECRET</div>} />
            </Route>
            <Route path="/login" element={<div>LOGIN PLEASE</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText('QUESTS SECRET')).toBeInTheDocument())
  })
})
