import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Celebration } from './Celebration'
import { CBSound } from '../../lib/audio'

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn() } }))

const crew = [
  { id: 'kidA', name: 'Ava', avatar: 'data:,a' },
  { id: 'kidB', name: 'Ben', avatar: 'data:,b' },
]

describe('Celebration', () => {
  beforeEach(() => vi.mocked(CBSound.play).mockClear())

  it('plays fanfare and shows crew faces plus a star close button', () => {
    render(<Celebration crew={crew} onDismiss={() => {}} />)
    expect(CBSound.play).toHaveBeenCalledWith('fanfare')
    expect(screen.getByTestId('celebration-crew').querySelectorAll('[title]')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Close' })).toHaveTextContent('★')
    expect(screen.getByText('KA-POW!')).toBeInTheDocument()
  })

  it('dismisses on Escape and on the close button', async () => {
    const onDismiss = vi.fn()
    const user = userEvent.setup()
    render(<Celebration crew={crew} onDismiss={onDismiss} />)
    await user.keyboard('{Escape}')
    expect(onDismiss).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(onDismiss).toHaveBeenCalledTimes(2)
  })
})
