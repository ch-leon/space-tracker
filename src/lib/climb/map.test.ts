import { describe, expect, it } from 'vitest'
import { FLOORS, LANES } from './config'
import { generateMap, nextChoices, reachableFrom } from './map'
import { mulberry32 } from './rng'

describe('Climb map', () => {
  it('generates the six-floor pre-reader shape and deterministic maps', () => {
    const first = generateMap(mulberry32(42))
    const second = generateMap(mulberry32(42))

    expect(first).toEqual(second)
    expect(first.floors).toHaveLength(FLOORS)
    expect(first.floors[0]).toHaveLength(1)
    expect(first.floors[5]).toHaveLength(1)
    expect(first.floors.slice(1, 5).every((floor) => floor.length === LANES)).toBe(true)
    expect(first.floors[0][0].kind).toBe('gate')
    expect(first.floors[3].every((node) => node.kind === 'camp')).toBe(true)
    expect(first.floors[4].every((node) => node.kind === 'elite')).toBe(true)
    expect(first.floors[5][0].kind).toBe('titan')
    expect(first.floors[1].every((node) => ['fight', 'crystal'].includes(node.kind))).toBe(true)
  })

  it('keeps every node connected through one-floor links across 200 seeds', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const map = generateMap(mulberry32(seed))
      const nodes = map.floors.flat()
      const gate = map.floors[0][0]
      const titan = map.floors[5][0]

      expect(new Set(reachableFrom(map, gate.id))).toEqual(new Set(nodes.map((node) => node.id)))
      for (const node of nodes) {
        expect(reachableFrom(map, node.id)).toContain(titan.id)
        for (const link of node.links) {
          const target = nodes.find((candidate) => candidate.id === link)
          expect(target).toBeDefined()
          expect(target!.floor).toBe(node.floor + 1)
          expect(target!.lane === node.lane || node.floor === 0 || target!.floor === 5).toBe(true)
        }
        expect(node.floor === 5 || node.links.length >= 1).toBe(true)
        expect(node.floor === 5 || node.links.length <= 2).toBe(true)
      }

      expect(nextChoices(map, { nodeId: gate.id })).toEqual(
        gate.links.map((id) => nodes.find((node) => node.id === id)),
      )
    }
  })
})
