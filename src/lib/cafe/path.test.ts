import { describe, expect, it } from 'vitest'
import { findPath, isOpen, nearestOpen, type Floor, type Point } from './path'
import { CHEF_HOME, FLOOR, PAD_IN, PAD_OUT, SEATS, stationSpot } from '../../features/cafe/world/layout'
import { FOODS } from './menu'

const floor: Floor = { minX: -3, maxX: 3, minZ: -3, maxZ: 3, obstacles: [{ x: 0, z: 0, hx: 1, hz: 1 }] }

/** Brushing a corner by a few centimetres is fine; walking through a table is not. */
const BRUSH = 0.08

function staysClear(on: Floor, from: Point, path: Point[]): boolean {
  const solid = { ...on, obstacles: on.obstacles.map((o) => ({ ...o, hx: o.hx - BRUSH, hz: o.hz - BRUSH })) }
  let here = from
  for (const next of path) {
    for (let t = 0.05; t < 1; t += 0.05) {
      if (!isOpen(solid, { x: here.x + (next.x - here.x) * t, z: here.z + (next.z - here.z) * t })) return false
    }
    here = next
  }
  return true
}

describe('findPath', () => {
  it('goes straight when nothing is in the way', () => {
    expect(findPath(floor, { x: -2, z: 2 }, { x: 2, z: 2 })).toEqual([{ x: 2, z: 2 }])
  })

  it('walks around a table', () => {
    const from = { x: -2, z: 0 }
    const to = { x: 2, z: 0 }
    const path = findPath(floor, from, to)
    expect(path.length).toBeGreaterThan(1)
    expect(path.at(-1)).toEqual(to)
    expect(staysClear(floor, from, path)).toBe(true)
  })

  it('nearestOpen steps out of an obstacle', () => {
    expect(isOpen(floor, nearestOpen(floor, { x: 0.9, z: 0 }))).toBe(true)
  })
})

describe('the cafe floor', () => {
  it('lets everyone reach every place they have to go without walking through a table', () => {
    const stops = [CHEF_HOME, PAD_IN, PAD_OUT, ...FOODS.map((f) => stationSpot(f.id)), ...SEATS.flatMap((s) => [s.step, s.serve])]
    for (const stop of stops) expect(isOpen(FLOOR, stop), JSON.stringify(stop)).toBe(true)
    for (const from of stops) {
      for (const to of stops) {
        const path = findPath(FLOOR, from, to)
        expect(path.at(-1)).toEqual(to)
        expect(staysClear(FLOOR, from, path), `${JSON.stringify(from)} to ${JSON.stringify(to)}`).toBe(true)
      }
    }
  })
})
