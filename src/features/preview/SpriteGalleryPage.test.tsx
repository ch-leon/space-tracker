import { render, screen, fireEvent } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SpriteGalleryPage } from './SpriteGalleryPage'
import { AppProviders } from '../../contexts/AppProviders'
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

  it('renders a section per starter species with a sprite per clip', () => {
    renderGallery()
    for (const species of STARTER_SPECIES) {
      expect(screen.getByRole('heading', { name: new RegExp(species.name, 'i') })).toBeInTheDocument()
      for (const clipName of CLIP_NAMES) {
        expect(screen.getByRole('img', { name: `${species.name} ${clipName}` })).toBeInTheDocument()
      }
    }
  })

  it('shows per-species loaded-sheet counters (0/7 before any art exists)', () => {
    renderGallery()
    expect(screen.getAllByText(`0/${CLIP_NAMES.length} sheets loaded`)).toHaveLength(STARTER_SPECIES.length)
  })

  it('scale toggle changes rendered sprite dimensions', () => {
    renderGallery()
    const species = STARTER_SPECIES[0]
    const sprite = () => screen.getByRole('img', { name: `${species.name} idle` }) as HTMLElement
    const clip = species.clips.idle
    expect(sprite().style.width).toBe(`${clip.frameWidth * 4}px`) // default 4×
    fireEvent.click(screen.getByRole('button', { name: '2×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 2}px`)
    fireEvent.click(screen.getByRole('button', { name: '6×' }))
    expect(sprite().style.width).toBe(`${clip.frameWidth * 6}px`)
  })

  it('shows an avatar preview per crew member', () => {
    renderGallery()
    // Exact match — the surrounding "public/sprites/avatars/…" hint text also matches /AVATARS/i.
    expect(screen.getByText('AVATARS')).toBeInTheDocument()
    // Seed family has 3 children; each gets a CBAvatar preview (static fallback in jsdom).
    expect(screen.getAllByTestId('gallery-avatar')).toHaveLength(3)
  })
})
