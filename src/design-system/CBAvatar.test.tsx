import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, act } from '@testing-library/react'
import { CBAvatar, avatarClip } from './CBAvatar'
import { __clearSpriteLoadCache } from './CBSprite'

const child = { childId: 'leo', name: 'Leo', staticSrc: 'data:image/svg+xml;utf8,x' }

function probe(container: HTMLElement): HTMLImageElement {
  // The off-screen sheet probe is the only <img> with an empty alt.
  const img = container.querySelector('img[alt=""]')
  if (!img) throw new Error('probe img not rendered')
  return img as HTMLImageElement
}

describe('CBAvatar', () => {
  it('builds sheet clips from the childId convention', () => {
    expect(avatarClip('leo', 'idle')).toEqual({
      src: '/sprites/avatars/leo/idle.png',
      frameWidth: 32,
      frameHeight: 32,
      frameCount: 4,
      fps: 4,
    })
    expect(avatarClip('leo', 'celebrate').frameCount).toBe(6)
  })

  it('renders the static avatar image while no sheet has loaded', () => {
    __clearSpriteLoadCache()
    render(<CBAvatar {...child} />)
    const img = screen.getByAltText('Leo') as HTMLImageElement
    expect(img.src).toContain('data:image/svg+xml')
  })

  it('keeps the static image when the sheet probe errors', () => {
    __clearSpriteLoadCache()
    const { container } = render(<CBAvatar {...child} />)
    fireEvent.error(probe(container))
    expect(screen.getByAltText('Leo').tagName).toBe('IMG')
  })

  it('switches to the sprite player once the idle sheet loads', () => {
    __clearSpriteLoadCache()
    const { container } = render(<CBAvatar {...child} />)
    fireEvent.load(probe(container))
    // CBSprite renders role="img" with the accessible name.
    expect(screen.getByRole('img', { name: 'Leo' })).toBeInTheDocument()
    expect(screen.queryByAltText('Leo')).toBeNull()
  })

  it('plays celebrate once on signal, then returns to idle', () => {
    __clearSpriteLoadCache()
    vi.useFakeTimers()
    const { container, rerender } = render(<CBAvatar {...child} celebrateSignal={0} />)
    fireEvent.load(probe(container))
    rerender(<CBAvatar {...child} celebrateSignal={1} />)
    expect(container.innerHTML).toContain('celebrate.png')
    act(() => {
      vi.advanceTimersByTime(6 / 8 * 1000 + 50)
    })
    expect(container.innerHTML).toContain('idle.png')
    expect(container.innerHTML).not.toContain('celebrate.png')
    vi.useRealTimers()
  })
})
