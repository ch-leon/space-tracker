import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CBConfetti } from './CBConfetti'

describe('CBConfetti', () => {
  it('renders the requested number of particles', () => {
    const { container } = render(<CBConfetti count={12} />)
    expect(container.querySelectorAll('span')).toHaveLength(12)
  })

  it('is purely decorative — hidden from the accessibility tree and non-interactive', () => {
    const { container } = render(<CBConfetti />)
    const root = container.firstElementChild
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root?.className).toContain('pointer-events-none')
  })

  it('defaults to a reasonable particle count', () => {
    const { container } = render(<CBConfetti />)
    expect(container.querySelectorAll('span').length).toBeGreaterThan(0)
  })
})
