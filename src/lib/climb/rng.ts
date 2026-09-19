export type Rng = () => number

export interface RngState {
  value: number
  state: number
}

/** Return the next value and uint32 state for a persisted mulberry32 stream. */
export function advance(state: number): RngState {
  const nextState = (state + 0x6d2b79f5) >>> 0
  let t = nextState
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296
  return { value, state: nextState }
}

export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    const next = advance(state)
    state = next.state
    return next.value
  }
}

export function pick<T>(rng: Rng, values: readonly T[]): T {
  if (values.length === 0) {
    throw new Error('Cannot pick from an empty collection')
  }
  return values[Math.floor(rng() * values.length)]!
}

export function pickN<T>(rng: Rng, values: readonly T[], count: number): T[] {
  return shuffle(rng, values).slice(0, Math.max(0, count))
}

export function shuffle<T>(rng: Rng, values: readonly T[]): T[] {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!]
  }
  return result
}

export function range(rng: Rng, min: number, max: number): number {
  if (max < min) {
    throw new Error('Range maximum must be at least its minimum')
  }
  return Math.floor(rng() * (max - min + 1)) + min
}

export function iid(rng: Rng, probability: number): boolean {
  if (probability <= 0) return false
  if (probability >= 1) return true
  return rng() < probability
}
