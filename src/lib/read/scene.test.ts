// src/lib/read/scene.test.ts
import { describe, expect, it } from 'vitest'
import { layoutScene } from './scene'
import { RELATIONS } from './types'

describe('layoutScene', () => {
  it('in: the animal is behind the thing, peeking over its top', () => {
    const { animal, thing } = layoutScene('in')
    expect(animal.z).toBeLessThan(thing.z)
    expect(animal.top - animal.size / 2).toBeLessThan(thing.top - thing.size / 2) // its top edge clears the thing's
  })

  it('on: the animal sits on top, in front', () => {
    const { animal, thing } = layoutScene('on')
    const animalBottom = animal.top + animal.size / 2
    const thingTop = thing.top - thing.size / 2
    expect(animalBottom).toBeLessThanOrEqual(thingTop + 10) // a little overlap reads as sitting
    expect(animal.z).toBeGreaterThan(thing.z)
  })

  it('under: the animal is below the thing', () => {
    const { animal, thing } = layoutScene('under')
    expect(animal.top - animal.size / 2).toBeGreaterThanOrEqual(thing.top + thing.size / 2 - 10) // a little overlap reads as under
  })

  it('next to: side by side at the same height', () => {
    const { animal, thing } = layoutScene('next to')
    expect(animal.top).toBe(thing.top)
    expect(animal.left).toBeLessThan(thing.left)
  })

  it('places the animal differently for every position', () => {
    const placements = RELATIONS.map((r) => JSON.stringify(layoutScene(r).animal))
    expect(new Set(placements).size).toBe(RELATIONS.length)
  })
})
