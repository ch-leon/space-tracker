import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HeroEditorModal } from './HeroEditorModal'
import { AVATAR_OPTIONS, COLOR_OPTIONS } from '../../data/avatars'
import type { Child } from '../../types'

describe('HeroEditorModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<HeroEditorModal open={false} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('blocks save with an empty name', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<HeroEditorModal open onSave={onSave} onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'SAVE' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/name/i)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('creates a hero with the chosen name, avatar, and colour', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onClose = vi.fn()
    render(<HeroEditorModal open onSave={onSave} onClose={onClose} />)

    await user.type(screen.getByLabelText('Name'), 'Kit')
    await user.click(screen.getByRole('button', { name: AVATAR_OPTIONS[2].id }))
    await user.click(screen.getByRole('button', { name: COLOR_OPTIONS[3] }))
    await user.click(screen.getByRole('button', { name: 'SAVE' }))

    expect(onSave).toHaveBeenCalledWith({ name: 'Kit', avatar: AVATAR_OPTIONS[2].src, color: COLOR_OPTIONS[3] })
    expect(onClose).toHaveBeenCalled()
  })

  it('pre-fills the form when editing', () => {
    const initial: Child = { id: 'c1', name: 'Mia', avatar: AVATAR_OPTIONS[1].src, color: COLOR_OPTIONS[1] }
    render(<HeroEditorModal open initial={initial} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByDisplayValue('Mia')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: AVATAR_OPTIONS[1].id })).toHaveAttribute('aria-pressed', 'true')
  })

  it('cancel closes without saving', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onClose = vi.fn()
    render(<HeroEditorModal open onSave={onSave} onClose={onClose} />)
    await user.type(screen.getByLabelText('Name'), 'Should not save')
    await user.click(screen.getByRole('button', { name: 'CANCEL' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
