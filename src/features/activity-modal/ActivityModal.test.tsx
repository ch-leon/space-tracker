import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ActivityModal } from './ActivityModal'
import type { Activity, Child } from '../../types'

const CREW: Child[] = [
  { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' },
  { id: 'kidB', name: 'Ben', avatar: 'data:,', color: '#ff7eb0' },
]

function setup(props: Partial<React.ComponentProps<typeof ActivityModal>> = {}) {
  const onSave = vi.fn()
  const onClose = vi.fn()
  const onDelete = vi.fn()
  const utils = render(
    <ActivityModal open initial={undefined} crew={CREW} onSave={onSave} onClose={onClose} onDelete={onDelete} {...props} />,
  )
  return { ...utils, onSave, onClose, onDelete }
}

describe('ActivityModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<ActivityModal open={false} crew={CREW} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('blocks save with an empty name', async () => {
    const user = userEvent.setup()
    const { onSave } = setup()
    await user.click(screen.getByRole('button', { name: 'SAVE' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/name/i)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('requires at least one day', async () => {
    const user = userEvent.setup()
    const { onSave } = setup()
    await user.type(screen.getByLabelText('Name'), 'Brush Teeth')
    await user.click(screen.getByRole('button', { name: 'SAVE' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/day/i)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('creates a task with the selected fields, defaulting to the first child if none chosen', async () => {
    const user = userEvent.setup()
    const { onSave, onClose } = setup({ defaultDay: 'Mon' })
    await user.type(screen.getByLabelText('Name'), 'Brush Teeth')
    await user.click(screen.getByRole('button', { name: '★15' }))
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(onSave).toHaveBeenCalledTimes(1)
    const saved: Activity = onSave.mock.calls[0][0]
    expect(saved.title).toBe('Brush Teeth')
    expect(saved.type).toBe('TASK')
    expect(saved.stars).toBe(15)
    expect(saved.days).toEqual(['Mon'])
    expect(saved.assignees).toEqual(['kidA']) // defaulted to the first child
    expect(onClose).toHaveBeenCalled()
  })

  it('switches to EVENT fields (time, no stars) when EVENT is selected', async () => {
    const user = userEvent.setup()
    const { onSave } = setup({ defaultDay: 'Tue' })
    await user.click(screen.getByRole('radio', { name: /event/i }))
    await user.type(screen.getByLabelText('Name'), 'Soccer')
    await user.type(screen.getByLabelText('Time'), '16:30')
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    const saved: Activity = onSave.mock.calls[0][0]
    expect(saved.type).toBe('EVENT')
    expect(saved.time).toBe('16:30')
    expect(saved.stars).toBeUndefined()
  })

  it('pre-fills the form and deletes after confirmation when editing', async () => {
    const user = userEvent.setup()
    const initial: Activity = {
      id: 'a1',
      type: 'TASK',
      title: 'Tidy Room',
      icon: '🧹',
      timeBlock: 'AFTERNOON',
      days: ['Wed'],
      stars: 20,
      assignees: ['kidB'],
    }
    const { onDelete, onClose } = setup({ initial })
    expect(screen.getByDisplayValue('Tidy Room')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '★20' })).toHaveAttribute('aria-pressed', 'true')

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'DELETE' }))
    expect(confirmSpy).toHaveBeenCalled()
    expect(onDelete).toHaveBeenCalledWith('a1')
    expect(onClose).toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it('does not delete if the confirmation is declined', async () => {
    const user = userEvent.setup()
    const initial: Activity = {
      id: 'a1',
      type: 'TASK',
      title: 'Tidy Room',
      icon: '🧹',
      timeBlock: 'AFTERNOON',
      days: ['Wed'],
      stars: 20,
      assignees: ['kidB'],
    }
    const { onDelete, onClose } = setup({ initial })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: 'DELETE' }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    confirmSpy.mockRestore()
  })

  it('closes on Escape and restores focus to the trigger', async () => {
    const user = userEvent.setup()
    const trigger = document.createElement('button')
    trigger.textContent = 'open'
    document.body.appendChild(trigger)
    trigger.focus()

    const { onClose } = setup()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()
    expect(trigger).toHaveFocus()
    trigger.remove()
  })

  it('cancel closes without saving', async () => {
    const user = userEvent.setup()
    const { onSave, onClose } = setup()
    await user.type(screen.getByLabelText('Name'), 'Should not save')
    await user.click(screen.getByRole('button', { name: 'CANCEL' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
