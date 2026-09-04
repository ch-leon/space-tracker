import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SpriteGalleryPage } from './SpriteGalleryPage'
import { AppProviders } from '../../contexts/AppProviders'
import { CLIP_NAMES, COLLECTION_SPECIES, LOCO_CLIP_NAMES, STARTER_SPECIES } from '../creature/species'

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

function renderGallery() {
  return render(
    <AppProviders>
      <SpriteGalleryPage />
    </AppProviders>,
  )
}

describe('SpriteGalleryPage', () => {
  beforeEach(() => {
    localStorage.clear()
    mockMatchMedia()
  })

  it('renders a section per starter and collection species with a sprite per clip', () => {
    renderGallery()
    for (const species of [...STARTER_SPECIES, ...COLLECTION_SPECIES]) {
      expect(screen.getByRole('heading', { name: new RegExp(species.name, 'i') })).toBeInTheDocument()
      for (const clipName of CLIP_NAMES) {
        expect(screen.getByRole('img', { name: `${species.name} ${clipName}` })).toBeInTheDocument()
      }
    }
    for (const species of COLLECTION_SPECIES) {
      for (const clipName of LOCO_CLIP_NAMES) {
        expect(screen.getByRole('img', { name: `${species.name} ${clipName}` })).toBeInTheDocument()
      }
    }
  })

  it('shows per-species loaded-sheet counters (0/N before any art exists)', () => {
    renderGallery()
    const expected = new Map<number, number>()
    for (const species of [...STARTER_SPECIES, ...COLLECTION_SPECIES]) {
      const locoCount = species.loco ? Object.keys(species.loco).length : 0
      const total = CLIP_NAMES.length + locoCount
      expected.set(total, (expected.get(total) ?? 0) + 1)
    }
    for (const [total, count] of expected) {
      expect(screen.getAllByText(`0/${total} sheets loaded`)).toHaveLength(count)
    }
  })

  it('scale toggle changes rendered sprite dimensions', () => {
    renderGallery()
    const species = STARTER_SPECIES[0]
    const sprite = () => screen.getByRole('img', { name: `${species.name} idle` }) as HTMLElement
    const clip = species.clips.idle
    expect(sprite().style.width).toBe(`${clip.frameWidth * 1}px`) // default 1× for 128 frames
    fireEvent.click(screen.getByRole('button', { name: '2×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 2}px`)
    fireEvent.click(screen.getByRole('button', { name: '3×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 3}px`)
  })

  it('shows an avatar preview per crew member', () => {
    renderGallery()
    expect(screen.getByText('AVATARS')).toBeInTheDocument()
    expect(screen.getAllByTestId('gallery-avatar')).toHaveLength(3)
  })
})
