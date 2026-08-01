import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GoalEditorModal } from './GoalEditorModal'

describe('GoalEditorModal', () => {
  it('renders nothing when closed', () => {
    render(<GoalEditorModal open={false} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves a new goal', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '250')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Trampoline', cost: 250 }))
  })

  it('refuses an empty title', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/give the goal a name/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('refuses a cost of zero', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '0')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/cost at least 1 whole star/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('refuses a blank cost rather than saving NaN', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/cost at least 1 whole star/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('refuses a fractional cost', async () => {
    // Stars are integral everywhere else; a ★2.5 goal would write a fractional spend into
    // the ledger and offer a child "Pledge 2.5 stars".
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '2.5')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/cost at least 1 whole star/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('trims the title and drops an empty description', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), '  Zoo day  ')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Zoo day', description: undefined }))
  })

  it('pre-fills when editing an existing goal', () => {
    render(
      <GoalEditorModal
        open
        initial={{ id: 'g1', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-01T00:00:00.000Z' }}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByLabelText(/title/i)).toHaveValue('Zoo day')
    expect(screen.getByLabelText(/star cost/i)).toHaveValue(150)
  })
})
