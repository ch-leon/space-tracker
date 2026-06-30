import { describe, expect, it } from 'vitest'
import { hashStr, rotationFor } from './hash'

describe('hashStr', () => {
  it('is deterministic for the same input', () => {
    expect(hashStr('activity-42')).toBe(hashStr('activity-42'))
  })

  it('returns a non-negative 32-bit integer', () => {
    const h = hashStr('some-id')
    expect(Number.isInteger(h)).toBe(true)
    expect(h).toBeGreaterThanOrEqual(0)
    expect(h).toBeLessThanOrEqual(0xffffffff)
  })

  it('differs for different inputs', () => {
    expect(hashStr('a')).not.toBe(hashStr('b'))
  })
})

describe('rotationFor', () => {
  it('is deterministic (no re-render jitter)', () => {
    expect(rotationFor('child-1')).toBe(rotationFor('child-1'))
  })

  it('stays within ±maxDeg', () => {
    for (const id of ['a', 'b', 'c', 'panel-9', 'x'.repeat(40)]) {
      const r = rotationFor(id, 3)
      expect(r).toBeGreaterThanOrEqual(-3)
      expect(r).toBeLessThanOrEqual(3)
    }
  })

  it('scales with the chaos multiplier', () => {
    expect(rotationFor('z', 3, 0)).toBe(0)
  })
})
