import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoryPanel } from './StoryPanel'
import { CBSound } from '../../lib/audio'
import { speak } from '../../lib/speech'
import type { Activity, Child } from '../../types'

vi.mock('../../lib/audio', () => ({ CBSound: { play: vi.fn(), enabled: true } }))
vi.mock('../../lib/speech', () => ({ speak: vi.fn() }))

const crew: Child[] = [
  { id: 'kidA', name: 'Ava', avatar: 'data:,a', color: '#2b6fd6' },
  { id: 'kidB', name: 'Ben', avatar: 'data:,b', color: '#ff7eb0' },
]

const task: Activity = {
  id: 'brush',
  type: 'TASK',
  title: 'Brush Teeth',
  icon: '🪥',
  timeBlock: 'MORNING',
  days: ['Mon'],
  stars: 10,
  assignees: ['kidA'],
}

describe('StoryPanel tap juice', () => {
  beforeEach(() => vi.mocked(CBSound.play).mockClear())

  it('plays pop on complete and unpop on undo', async () => {
    const done = new Set<string>()
    const onToggle = vi.fn((id: string) => {
      if (done.has(id)) done.delete(id)
      else done.add(id)
    })
    const user = userEvent.setup()
    const { rerender } = render(
      <StoryPanel activity={task} crew={crew} isComplete={(id) => done.has(id)} onToggle={onToggle} />,
    )

    await user.click(screen.getByRole('button', { name: /^ava /i }))
    expect(CBSound.play).toHaveBeenCalledWith('pop')
    expect(onToggle).toHaveBeenCalledWith('kidA')

    rerender(<StoryPanel activity={task} crew={crew} isComplete={(id) => done.has(id)} onToggle={onToggle} />)
    vi.mocked(CBSound.play).mockClear()
    await user.click(screen.getByRole('button', { name: /^ava /i }))
    expect(CBSound.play).toHaveBeenCalledWith('unpop')
  })

  it('washes the card soft green and stamps a star (not the word DONE) when all assignees are done', () => {
    const { container } = render(
      <StoryPanel activity={task} crew={crew} isComplete={() => true} onToggle={() => {}} />,
    )
    const card = container.querySelector('[data-complete="true"]') as HTMLElement
    expect(card).not.toBeNull()
    expect(card.style.background.toLowerCase()).toMatch(/d8f0e0|rgb\(216,\s*240,\s*224\)/i)
    expect(screen.getByTestId('quest-done-stamp')).toHaveTextContent('★')
    expect(screen.queryByText('DONE!')).toBeNull()
    expect(screen.getByText('All done!')).toBeInTheDocument()
  })

  it('fires onCompleteJuice with the face rect only on a completion tap', async () => {
    const done = new Set<string>()
    const onToggle = vi.fn((id: string) => {
      done.add(id)
    })
    const onCompleteJuice = vi.fn()
    const user = userEvent.setup()
    render(
      <StoryPanel
        activity={task}
        crew={crew}
        isComplete={(id) => done.has(id)}
        onToggle={onToggle}
        onCompleteJuice={onCompleteJuice}
      />,
    )

    await user.click(screen.getByRole('button', { name: /^ava /i }))
    expect(onCompleteJuice).toHaveBeenCalledTimes(1)
    const origin = onCompleteJuice.mock.calls[0][0] as DOMRect
    expect(origin).toEqual(expect.objectContaining({ left: expect.any(Number), top: expect.any(Number) }))
  })

  it('says the quest name when the picture is tapped, without ticking it', async () => {
    const onToggle = vi.fn()
    render(<StoryPanel activity={task} crew={crew} isComplete={() => false} onToggle={onToggle} />)
    await userEvent.click(screen.getByRole('button', { name: 'Hear Brush Teeth' }))
    expect(speak).toHaveBeenCalledWith('Brush Teeth', { enabled: true })
    expect(onToggle).not.toHaveBeenCalled()
  })
})
