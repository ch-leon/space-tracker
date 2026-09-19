import { describe, expect, it } from 'vitest'
import {
  CLIMB_WIN_STARS,
  CORES,
  DRAW,
  FLOORS,
  HAND_CAP,
  HERO_HP_BONUS,
  HOPE_HEARTS,
  HOPES,
  LANES,
  REST_HEAL_PCT,
  REWARD_CHOICES,
  WILD_DMG_SCALE,
  WILD_HP_SCALE,
  WILD_MIN_HIT,
  WILD_MIN_HP,
} from './config'
import { generateMap, nextChoices, reachableFrom } from './map'
import { mulberry32 } from './rng'

describe('Climb C1 constants', () => {
  it('matches GitHub issue 30 exactly', () => {
    expect({
      FLOORS,
      LANES,
      CORES,
      DRAW,
      HAND_CAP,
      HOPES,
      HOPE_HEARTS,
      HERO_HP_BONUS,
      WILD_HP_SCALE,
      WILD_DMG_SCALE,
      WILD_MIN_HP,
      WILD_MIN_HIT,
      REST_HEAL_PCT,
      REWARD_CHOICES,
      CLIMB_WIN_STARS,
    }).toEqual({
      FLOORS: 6,
      LANES: 2,
      CORES: 3,
      DRAW: 5,
      HAND_CAP: 10,
      HOPES: 2,
      HOPE_HEARTS: 14,
      HERO_HP_BONUS: 10,
      WILD_HP_SCALE: 0.6,
      WILD_DMG_SCALE: 0.52,
      WILD_MIN_HP: 8,
      WILD_MIN_HIT: 2,
      REST_HEAL_PCT: 0.4,
      REWARD_CHOICES: 1,
      CLIMB_WIN_STARS: 5,
    })
  })
})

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
