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
    expect(container.querySelector('[data-testid="journey-victory"]')).not.toBeNull()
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

  it('starfield stays on-panel and actually disperses (both layers)', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    const stars = Array.from(container.querySelectorAll('[data-testid="journey-star"]')) as HTMLElement[]
    // Far (14) + near (8) layers are both tagged once per star.
    expect(stars).toHaveLength(22)
    const tops = stars.map((s) => parseFloat(s.style.top))
    const lefts = stars.map((s) => parseFloat(s.style.left))
    for (const t of tops) {
      expect(t).toBeGreaterThanOrEqual(0)
      expect(t).toBeLessThanOrEqual(88)
    }
    // Guard against the linear-hash clumping bug: positions must genuinely vary.
    expect(new Set(tops).size).toBeGreaterThanOrEqual(8)
    expect(new Set(lefts).size).toBeGreaterThanOrEqual(8)
    for (const s of stars) expect(parseFloat(s.style.width)).toBeGreaterThan(0)
  })

  it('centres the rocket group with the transform property (bob must not cancel it)', () => {
    const { container } = render(<CBRocketJourney pct={40} passengers={crew} />)
    const group = container.querySelector('[data-testid="journey-rocket-group"]') as HTMLElement
    expect(group.style.transform).toBe('translate(-50%, -50%)')
    // Tailwind translate utilities compile to the CSS `translate` property, which the
    // cb-rocket-bob keyframes animate — they must never share this element.
    expect(group.className).not.toMatch(/-translate-/)
    expect(group.style.animation).toBe('')
  })

  it('is decorative — hidden from the accessibility tree', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect((container.firstChild as HTMLElement).getAttribute('aria-hidden')).toBe('true')
  })

  it('grows the wake with scaleX (GPU fill, not width)', () => {
    const { container } = render(<CBRocketJourney pct={40} passengers={crew} />)
    const wake = container.querySelector('[data-testid="journey-wake"]') as HTMLElement
    expect(wake.style.transform).toBe('scaleX(0.4)')
    expect(wake.style.width).not.toMatch(/%/)
  })

  it('renders comic rocket art and 32px portholes', () => {
    const { container } = render(<CBRocketJourney pct={0} passengers={crew} />)
    expect(container.querySelector('[data-testid="journey-rocket-art"]')).not.toBeNull()
    const first = container.querySelector('[data-testid="journey-passenger"]') as HTMLElement
    expect(first.firstElementChild).toHaveStyle({ width: '32px' })
  })

  it('pops a milestone only when it is newly crossed', () => {
    const { container, rerender } = render(<CBRocketJourney pct={20} passengers={crew} />)
    expect((container.querySelector('[data-testid="journey-milestone"]') as HTMLElement).style.animation).toContain(
      'wink',
    )
    rerender(<CBRocketJourney pct={30} passengers={crew} />)
    const stones = Array.from(container.querySelectorAll('[data-testid="journey-milestone"]')) as HTMLElement[]
    expect(stones[0].style.animation).toContain('cb-planet-pop')
    expect(stones[1].style.animation).toContain('wink')
  })
})
