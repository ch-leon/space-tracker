import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PreviewGallery } from './PreviewGallery'

describe('PreviewGallery', () => {
  it('renders the brand heading', () => {
    render(<PreviewGallery />)
    expect(screen.getByRole('heading', { name: /space tracker/i })).toBeInTheDocument()
  })

  it('renders a section caption for every primitive', () => {
    render(<PreviewGallery />)
    for (const name of ['CBBurst', 'CBCaption', 'CBBubble', 'CBCrewDot', 'mcPanel']) {
      expect(screen.getByText(name, { exact: false })).toBeInTheDocument()
    }
  })

  it('renders crew portraits with accessible alt text', () => {
    render(<PreviewGallery />)
    expect(screen.getAllByAltText('Leo').length).toBeGreaterThan(0)
  })
})
