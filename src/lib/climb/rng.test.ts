import { describe, expect, it } from 'vitest'
import { advance, iid, mulberry32, pick, pickN, range, shuffle } from './rng'

describe('Climb RNG', () => {
  it('keeps the helper sequence deterministic for the same seed', () => {
    const left = mulberry32(0xdecafbad)
    const right = mulberry32(0xdecafbad)
    const values = (rng: typeof left) => [
      rng(),
      pick(rng, ['a', 'b', 'c']),
      ...pickN(rng, [1, 2, 3, 4], 2),
      ...shuffle(rng, ['north', 'south', 'east']),
      range(rng, 4, 9),
      iid(rng, 0.5),
    ]

    expect(values(left)).toEqual(values(right))
  })

  it('advances and persists one mulberry32 state at a time', () => {
    const state = 123
    const first = advance(state)
    const second = advance(first.state)

    expect(first.value).toBeGreaterThanOrEqual(0)
    expect(first.value).toBeLessThan(1)
    expect(second.state).not.toBe(first.state)
    expect(advance(123)).toEqual(first)
    expect(advance(first.state)).toEqual(second)
  })

  it('keeps helper bounds and samples without replacement', () => {
    const rng = mulberry32(7)

    expect(range(rng, 3, 3)).toBe(3)
    expect(pickN(rng, ['a', 'b'], 4)).toHaveLength(2)
    expect(new Set(pickN(rng, ['a', 'b', 'c'], 3)).size).toBe(3)
    expect(iid(rng, 0)).toBe(false)
    expect(iid(rng, 1)).toBe(true)
  })
})
