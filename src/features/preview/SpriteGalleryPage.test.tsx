import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SpriteGalleryPage } from './SpriteGalleryPage'
import { CLIP_NAMES, STARTER_SPECIES } from '../creature/species'

function mockMatchMedia() {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }))
}

describe('SpriteGalleryPage', () => {
  beforeEach(() => {
    mockMatchMedia()
  })

  it('renders a section per starter species with a sprite per clip', () => {
    render(<SpriteGalleryPage />)
    for (const species of STARTER_SPECIES) {
      expect(screen.getByRole('heading', { name: new RegExp(species.name, 'i') })).toBeInTheDocument()
      for (const clipName of CLIP_NAMES) {
        expect(screen.getByRole('img', { name: `${species.name} ${clipName}` })).toBeInTheDocument()
      }
    }
  })

  it('shows per-species loaded-sheet counters (0/7 before any art exists)', () => {
    render(<SpriteGalleryPage />)
    expect(screen.getAllByText(`0/${CLIP_NAMES.length} sheets loaded`)).toHaveLength(STARTER_SPECIES.length)
  })

  it('scale toggle changes rendered sprite dimensions', () => {
    render(<SpriteGalleryPage />)
    const species = STARTER_SPECIES[0]
    const sprite = () => screen.getByRole('img', { name: `${species.name} idle` }) as HTMLElement
    const clip = species.clips.idle
    expect(sprite().style.width).toBe(`${clip.frameWidth * 4}px`) // default 4×
    fireEvent.click(screen.getByRole('button', { name: '2×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 2}px`)
    fireEvent.click(screen.getByRole('button', { name: '6×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 6}px`)
  })
})
