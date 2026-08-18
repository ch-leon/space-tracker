import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CBCrewDot } from './CBCrewDot'

const child = { id: 'leo', name: 'Leo', avatar: 'data:,a' }

describe('CBCrewDot face burst', () => {
  it('does not burst on mount even when already done', () => {
    const { container } = render(<CBCrewDot child={child} done celebrateSignal={0} />)
    expect(container.querySelector('[data-testid="crew-burst"]')).toBeNull()
    expect(container.querySelector('[data-testid="crew-shards"]')).toBeNull()
  })

  it('slams and throws shards when celebrateSignal bumps', () => {
    const { container, rerender } = render(<CBCrewDot child={child} done={false} celebrateSignal={0} />)
    rerender(<CBCrewDot child={child} done celebrateSignal={1} />)
    expect(container.querySelector('[data-testid="crew-burst"]')).not.toBeNull()
    const shards = container.querySelector('[data-testid="crew-shards"]')
    expect(shards).not.toBeNull()
    expect(shards?.querySelectorAll('span')).toHaveLength(6)
  })

  it('does not burst when celebrateSignal is omitted (portholes, filter chips)', () => {
    const { container, rerender } = render(<CBCrewDot child={child} done={false} />)
    rerender(<CBCrewDot child={child} done />)
    expect(container.querySelector('[data-testid="crew-burst"]')).toBeNull()
  })
})
