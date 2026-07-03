import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CBDialog } from './CBDialog'

describe('CBDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <CBDialog open={false} label="Test" onClose={vi.fn()}>
        content
      </CBDialog>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the dialog role + label when open', () => {
    render(
      <CBDialog open label="Test dialog" onClose={vi.fn()}>
        content
      </CBDialog>,
    )
    expect(screen.getByRole('dialog', { name: 'Test dialog' })).toBeInTheDocument()
  })

  it('closes on Escape and restores focus to the trigger', async () => {
    const user = userEvent.setup()
    const trigger = document.createElement('button')
    trigger.textContent = 'open'
    document.body.appendChild(trigger)
    trigger.focus()

    const onClose = vi.fn()
    render(
      <CBDialog open label="Test" onClose={onClose}>
        <input placeholder="field" />
      </CBDialog>,
    )
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
    expect(trigger).toHaveFocus()
    trigger.remove()
  })

  it('exposes close() to render-prop children, with the same focus-restore as Escape', async () => {
    const user = userEvent.setup()
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()

    const onClose = vi.fn()
    render(
      <CBDialog open label="Test" onClose={onClose}>
        {(close) => (
          <button type="button" onClick={close}>
            Done
          </button>
        )}
      </CBDialog>,
    )
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
    expect(trigger).toHaveFocus()
    trigger.remove()
  })

  it('traps Tab within the dialog, wrapping both directions', async () => {
    const user = userEvent.setup()
    render(
      <CBDialog open label="Test" onClose={vi.fn()}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </CBDialog>,
    )
    const first = screen.getByRole('button', { name: 'First' })
    const last = screen.getByRole('button', { name: 'Last' })
    first.focus()
    await user.tab()
    expect(last).toHaveFocus()
    await user.tab()
    expect(first).toHaveFocus() // wraps forward past the last element
    await user.tab({ shift: true })
    expect(last).toHaveFocus() // wraps backward past the first element
  })

  it('captures the trigger only on the closed->open transition, not on every re-render', async () => {
    const user = userEvent.setup()
    const trigger = document.createElement('button')
    trigger.textContent = 'open'
    document.body.appendChild(trigger)
    trigger.focus()

    const onClose = vi.fn()
    const { rerender } = render(
      <CBDialog open label="Test" onClose={onClose}>
        <input placeholder="field" />
      </CBDialog>,
    )
    // Move focus inside the dialog, then force a re-render while still open — a
    // re-capture bug would silently make this the new "trigger" to restore.
    screen.getByPlaceholderText('field').focus()
    rerender(
      <CBDialog open label="Test" onClose={onClose}>
        <input placeholder="field" />
      </CBDialog>,
    )

    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus() // restores the ORIGINAL trigger, not the field
    trigger.remove()
  })
})
