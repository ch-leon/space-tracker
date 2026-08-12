import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { CBRocketJourney } from './CBRocketJourney'

const crew = [
  { id: 'leo', name: 'Leo', avatar: 'data:,a' },
  { id: 'mia', name: 'Mia', avatar: 'data:,b' },
]

describe('CBRocketJourney', () => {
  it('positions the rocket wrapper by pct via the translateX trick', () => {
    const { container } = render(<CBRocketJourney pct={40} passengers={crew} />)
    const rocket = container.querySelector('[data-testid="journey-rocket"]') as HTMLElement
    expect(rocket.style.transform).toBe('translateX(40%)')
  })

  it('clamps and lands at 100', () => {
    const { container } = render(<CBRocketJourney pct={130} passengers={crew} />)
    const rocket = container.querySelector('[data-testid="journey-rocket"]') as HTMLElement
    expect(rocket.style.transform).toBe('translateX(100%)')
    expect(container.querySelector('[data-landed="true"]')).not.toBeNull()
  })

  it('renders three milestones with passed state', () => {
    const { container } = render(<CBRocketJourney pct={50} passengers={crew} />)
    const stones = container.querySelectorAll('[data-testid="journey-milestone"]')
    expect(stones).toHaveLength(3)
    expect(Array.from(stones).map((s) => s.getAttribute('data-passed'))).toEqual(['true', 'true', 'false'])
  })

  it('renders a porthole per passenger', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect(container.querySelectorAll('[data-testid="journey-passenger"]')).toHaveLength(2)
  })

  it('starfield is deterministic across renders', () => {
    const a = render(<CBRocketJourney pct={0} passengers={crew} />)
    const b = render(<CBRocketJourney pct={0} passengers={crew} />)
    const styles = (r: ReturnType<typeof render>) =>
      Array.from(r.container.querySelectorAll('[data-testid="journey-star"]')).map((s) => (s as HTMLElement).style.cssText)
    expect(styles(a)).toEqual(styles(b))
    expect(styles(a).length).toBeGreaterThan(0)
  })

  it('is decorative — hidden from the accessibility tree', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect((container.firstChild as HTMLElement).getAttribute('aria-hidden')).toBe('true')
  })
})
