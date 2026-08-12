import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, act } from '@testing-library/react'
import { CBAvatar, avatarClip, __clearAvatarProbeCache } from './CBAvatar'
import { __clearSpriteLoadCache } from './CBSprite'

const child = { childId: 'leo', name: 'Leo', staticSrc: 'data:image/svg+xml;utf8,x' }

function probe(container: HTMLElement, sheet: 'idle' | 'celebrate'): HTMLImageElement {
  // Off-screen sheet probes are the only <img>s with an empty alt, one per sheet.
  const img = container.querySelector(`img[alt=""][src$="${sheet}.png"]`)
  if (!img) throw new Error(`${sheet} probe img not rendered`)
  return img as HTMLImageElement
}

describe('CBAvatar', () => {
  beforeEach(() => {
    __clearSpriteLoadCache()
    __clearAvatarProbeCache()
  })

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
    render(<CBAvatar {...child} />)
    const img = screen.getByAltText('Leo') as HTMLImageElement
    expect(img.src).toContain('data:image/svg+xml')
  })

  it('keeps the static image when the sheet probe errors, and never re-probes', () => {
    const { container, unmount } = render(<CBAvatar {...child} />)
    fireEvent.error(probe(container, 'idle'))
    expect(screen.getByAltText('Leo').tagName).toBe('IMG')
    unmount()
    // A remount must not issue a fresh probe for a known-missing sheet.
    const second = render(<CBAvatar {...child} />)
    expect(second.container.querySelector('img[alt=""]')).toBeNull()
    expect(screen.getByAltText('Leo').tagName).toBe('IMG')
  })

  it('switches to the sprite player once the idle sheet loads', () => {
    const { container } = render(<CBAvatar {...child} />)
    fireEvent.load(probe(container, 'idle'))
    // CBSprite renders role="img" with the accessible name.
    expect(screen.getByRole('img', { name: 'Leo' })).toBeInTheDocument()
    expect(screen.queryByAltText('Leo')).toBeNull()
  })

  it('plays celebrate once on signal, then returns to idle', () => {
    vi.useFakeTimers()
    const { container, rerender } = render(<CBAvatar {...child} celebrateSignal={0} />)
    fireEvent.load(probe(container, 'idle'))
    fireEvent.load(probe(container, 'celebrate'))
    rerender(<CBAvatar {...child} celebrateSignal={1} />)
    expect(container.innerHTML).toContain('celebrate.png')
    act(() => {
      vi.advanceTimersByTime((6 / 8) * 1000 + 50)
    })
    expect(container.innerHTML).toContain('idle.png')
    // The sprite player is back on the idle clip (the celebrate probe img remains cached).
    expect(container.querySelector('div[role="img"]')?.innerHTML ?? '').not.toContain('celebrate.png')
    vi.useRealTimers()
  })

  it('stays on idle when the celebrate sheet is missing (no fallback-emoji flash)', () => {
    const { container, rerender } = render(<CBAvatar {...child} celebrateSignal={0} />)
    fireEvent.load(probe(container, 'idle'))
    fireEvent.error(probe(container, 'celebrate'))
    rerender(<CBAvatar {...child} celebrateSignal={1} />)
    expect(container.innerHTML).not.toContain('celebrate.png')
    expect(screen.getByRole('img', { name: 'Leo' })).toBeInTheDocument()
  })
})
