import type { ReactNode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ParentModeControl } from './ParentModeControl'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'
import { AuthContext, type AuthValue } from '../../contexts/AuthContext'

const pinControl = vi.hoisted(() => ({ rejectHash: false }))

vi.mock('../../lib/pin', async () => {
  const actual = await vi.importActual<typeof import('../../lib/pin')>('../../lib/pin')
  return {
    ...actual,
    hashPin: async (pin: string, salt?: string) => {
      if (pinControl.rejectHash) throw new Error('crypto failed')
      return actual.hashPin(pin, salt)
    },
  }
})

const supabaseDouble = vi.hoisted(() => {
  const tables = new Map<string, { data: unknown; error: { message: string } | null }>()
  let holdReads = false
  const pendingReads: Array<() => void> = []
  const channel = vi.fn(() => channelApi)
  const channelApi = {
    on() {
      return channelApi
    },
    subscribe() {
      return channelApi
    },
  }
  function from(table: string) {
    const result = () => tables.get(table) ?? { data: null, error: null }
    const builder = {
      select() {
        return builder
      },
      eq() {
        return builder
      },
      insert() {
        return builder
      },
      upsert() {
        return builder
      },
      maybeSingle() {
        if (holdReads) {
          return new Promise((resolve) => pendingReads.push(() => resolve(result())))
        }
        return Promise.resolve(result())
      },
      then(onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown) {
        return Promise.resolve(result()).then(onFulfilled, onRejected)
      },
    }
    return builder
  }
  return {
    tables,
    from: vi.fn(from),
    channel,
    removeChannel: vi.fn(),
    holdReads() {
      holdReads = true
    },
    reset() {
      tables.clear()
      holdReads = false
      pendingReads.length = 0
      this.from.mockClear()
    },
  }
})

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: () => false,
  supabase: null,
  requireSupabase: () => supabaseDouble,
}))

const signedInAuth: AuthValue = {
  mode: 'supabase',
  status: 'ready',
  family: { id: 'fam-session', name: 'Signed-in Crew' },
  session: { user: { id: 'user-session' } } as AuthValue['session'],
  signInWithMagicLink: async () => ({ error: null }),
  signOut: async () => {},
}

const wrapper = ({ children }: { children: ReactNode }) => <AppSettingsProvider>{children}</AppSettingsProvider>
const setup = () => render(<ParentModeControl />, { wrapper })

beforeEach(() => {
  localStorage.clear()
  pinControl.rejectHash = false
  supabaseDouble.reset()
})

describe('ParentModeControl', () => {
  it('opens a PIN prompt, adopts the first PIN entered, and unlocks', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByTitle(/enter parent mode/i))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/set a pin/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/choose a pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /set pin/i }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTitle(/exit parent mode/i)).toHaveAttribute('aria-pressed', 'true')
  })

  it('rejects the wrong PIN on a subsequent attempt and keeps the prompt open', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByTitle(/enter parent mode/i))
    await user.type(screen.getByLabelText(/choose a pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /set pin/i }))
    await user.click(screen.getByTitle(/exit parent mode/i))

    await user.click(screen.getByTitle(/enter parent mode/i))
    expect(screen.getByText(/parent pin/i)).toBeInTheDocument() // hasPin=true now → different copy
    await user.type(screen.getByLabelText(/enter your pin/i), '0000')
    await user.click(screen.getByRole('button', { name: /unlock/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/wrong pin/i)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('exits parent mode immediately with no prompt', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByTitle(/enter parent mode/i))
    await user.type(screen.getByLabelText(/choose a pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /set pin/i }))

    await user.click(screen.getByTitle(/exit parent mode/i))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTitle(/enter parent mode/i)).toHaveAttribute('aria-pressed', 'false')
  })

  it('cancel closes the prompt without changing parent mode', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByTitle(/enter parent mode/i))
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTitle(/enter parent mode/i)).toHaveAttribute('aria-pressed', 'false')
  })

  it('rejects an empty PIN instead of silently adopting it', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByTitle(/enter parent mode/i))
    await user.click(screen.getByRole('button', { name: /set pin/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/enter a pin/i)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByTitle(/enter parent mode/i)).toHaveAttribute('aria-pressed', 'false')
  })

  it('closes on Escape and returns focus to the trigger button', async () => {
    const user = userEvent.setup()
    setup()
    const trigger = screen.getByTitle(/enter parent mode/i)
    await user.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('cancel also returns focus to the trigger button', async () => {
    const user = userEvent.setup()
    setup()
    const trigger = screen.getByTitle(/enter parent mode/i)
    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: /cancel/i }))
    expect(trigger).toHaveFocus()
  })

  it('shows a loading state instead of adopting a PIN while Supabase settings are still loading', async () => {
    const user = userEvent.setup()
    supabaseDouble.holdReads()
    render(
      <AuthContext.Provider value={signedInAuth}>
        <AppSettingsProvider>
          <ParentModeControl />
        </AppSettingsProvider>
      </AuthContext.Provider>,
    )
    await user.click(screen.getByTitle(/enter parent mode/i))
    expect(screen.getByText(/^loading$/i)).toBeInTheDocument()
    expect(screen.queryByText(/set a pin/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /please wait/i })).toBeDisabled()
  })

  it('shows an inline error when PIN hashing rejects, without an unhandled rejection', async () => {
    const user = userEvent.setup()
    const reasons: unknown[] = []
    const onUnhandled = (event: PromiseRejectionEvent) => {
      reasons.push(event.reason)
      event.preventDefault()
    }
    window.addEventListener('unhandledrejection', onUnhandled)
    pinControl.rejectHash = true
    supabaseDouble.tables.set('app_settings', {
      data: {
        family_id: 'fam-session',
        sound_enabled: true,
        enabled_mini_apps: ['quests'],
        parent_pin_hash: null,
        parent_pin_salt: null,
      },
      error: null,
    })
    render(
      <AuthContext.Provider value={signedInAuth}>
        <AppSettingsProvider>
          <ParentModeControl />
        </AppSettingsProvider>
      </AuthContext.Provider>,
    )
    await user.click(screen.getByTitle(/enter parent mode/i))
    await waitFor(() => expect(screen.getByRole('button', { name: /set pin/i })).toBeEnabled())
    await user.type(screen.getByLabelText(/choose a pin/i), '1234')
    await user.click(screen.getByRole('button', { name: /set pin/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not check the pin/i)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(reasons).toEqual([])
    window.removeEventListener('unhandledrejection', onUnhandled)
  })
})
