import { render, screen, act } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CBSprite, __clearSpriteLoadCache } from './CBSprite'

function mockMatchMedia(reduced: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? reduced : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    // legacy API some libs touch
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }))
}

const clip = { src: '/sprites/test/idle.png', frameWidth: 32, frameHeight: 32, frameCount: 4, fps: 8 }

describe('CBSprite', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockMatchMedia(false)
    __clearSpriteLoadCache()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the emoji fallback until the sheet image loads', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="Blaze the ember" />)
    expect(screen.getByText('🐣')).toBeInTheDocument()
  })

  it('exposes the alt text for screen readers', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="Blaze the ember" />)
    expect(screen.getByRole('img', { name: 'Blaze the ember' })).toBeInTheDocument()
  })

  it('steps background-position frames on a timer once loaded', () => {
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sprite = screen.getByRole('img', { name: 'sprite' })
    const sheet = sprite.querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    const frameDiv = sprite.querySelector('[data-frame]') as HTMLElement
    expect(frameDiv.dataset.frame).toBe('0')
    act(() => {
      vi.advanceTimersByTime(1000 / clip.fps + 1)
    })
    expect(frameDiv.dataset.frame).toBe('1')
  })

  it('holds frame 0 when prefers-reduced-motion is set', () => {
    mockMatchMedia(true)
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sprite = screen.getByRole('img', { name: 'sprite' })
    const sheet = sprite.querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    const frameDiv = sprite.querySelector('[data-frame]') as HTMLElement
    expect(frameDiv.dataset.frame).toBe('0')
  })

  it('renders the sheet immediately on remount once that src has loaded before', () => {
    const { unmount } = render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sheet = screen.getByRole('img', { name: 'sprite' }).querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('load'))
    })
    unmount()
    // Second mount, same src: no fallback flash — frame div present from first paint.
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite2" />)
    expect(screen.queryByText('🐣')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'sprite2' }).querySelector('[data-frame]')).toBeInTheDocument()
  })

  it('shows the fallback for a src that previously failed', () => {
    const { unmount } = render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    const sheet = screen.getByRole('img', { name: 'sprite' }).querySelector('img') as HTMLImageElement
    act(() => {
      sheet.dispatchEvent(new Event('error'))
    })
    unmount()
    render(<CBSprite clip={clip} fallback="🐣" alt="sprite2" />)
    expect(screen.getByText('🐣')).toBeInTheDocument()
  })

  it('reads the cache immediately on a clip-prop change to an already-loaded src (no remount)', () => {
    const clipB = { ...clip, src: '/sprites/test/eat.png' }
    const sprite = () => screen.getByRole('img', { name: 'sprite' })
    const sheet = () => sprite().querySelector('img') as HTMLImageElement

    const { rerender } = render(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    act(() => {
      sheet().dispatchEvent(new Event('load'))
    })

    // Switch to a different clip and cache it as loaded too.
    rerender(<CBSprite clip={clipB} fallback="🐣" alt="sprite" />)
    act(() => {
      sheet().dispatchEvent(new Event('load'))
    })

    // Switch back to clip A, still the same component instance (prop change, not remount).
    // clip A's src is already cached as 'loaded' — the change-effect must seed from the
    // cache synchronously so this render never shows the fallback.
    rerender(<CBSprite clip={clip} fallback="🐣" alt="sprite" />)
    expect(screen.queryByText('🐣')).not.toBeInTheDocument()
    expect(sprite().querySelector('[data-frame]')).toBeInTheDocument()
  })
})
