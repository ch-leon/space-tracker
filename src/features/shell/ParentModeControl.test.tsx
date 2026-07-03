import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { ParentModeControl } from './ParentModeControl'
import { AppSettingsProvider } from '../../contexts/AppSettingsContext'

const wrapper = ({ children }: { children: ReactNode }) => <AppSettingsProvider>{children}</AppSettingsProvider>
const setup = () => render(<ParentModeControl />, { wrapper })

beforeEach(() => localStorage.clear())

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
})
