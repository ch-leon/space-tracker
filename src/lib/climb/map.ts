import { CLIMB_CONFIG, type ClimbConfig } from './config'
import type { ClimbMap, ClimbNode, RunState } from './types'
import { iid, type Rng } from './rng'

function nodeKind(floor: number, rng: Rng): ClimbNode['kind'] {
  if (floor === 0) return 'gate'
  if (floor === 5) return 'titan'
  if (floor === 3) return 'camp'
  if (floor === 4) return 'elite'
  if (floor === 1) return iid(rng, 0.2) ? 'crystal' : 'fight'
  const roll = rng()
  if (roll < 0.45) return 'crystal'
  if (roll < 0.72) return 'treasure'
  return 'fight'
}

export function generateMap(rng: Rng, config: ClimbConfig = CLIMB_CONFIG): ClimbMap {
  const floors: ClimbNode[][] = []

  for (let floor = 0; floor < config.FLOORS; floor += 1) {
    const laneCount = floor === 0 || floor === config.FLOORS - 1 ? 1 : config.LANES
    floors.push(
      Array.from({ length: laneCount }, (_, lane) => ({
        id: `floor-${floor}-lane-${lane}`,
        floor,
        lane,
        kind: nodeKind(floor, rng),
        links: [],
      })),
    )
  }

  for (let floor = 0; floor < floors.length - 1; floor += 1) {
    const current = floors[floor]!
    const next = floors[floor + 1]!
    for (const node of current) {
      node.links = floor === 0 ? next.map((candidate) => candidate.id) : [next[Math.min(node.lane, next.length - 1)]!.id]
    }
  }

  return { floors }
}

function allNodes(map: ClimbMap): ClimbNode[] {
  return map.floors.flat()
}

export function reachableFrom(map: ClimbMap, nodeId: string): string[] {
  const byId = new Map(allNodes(map).map((node) => [node.id, node]))
  const visited = new Set<string>()
  const pending = [nodeId]

  while (pending.length > 0) {
    const currentId = pending.pop()!
    if (visited.has(currentId)) continue
    const current = byId.get(currentId)
    if (!current) continue
    visited.add(currentId)
    pending.push(...current.links)
  }

  return [...visited]
}

export function nextChoices(
  map: ClimbMap,
  run: Pick<RunState, 'nodeId'> | { currentNodeId: string } | string,
): ClimbNode[] {
  const nodeId = typeof run === 'string' ? run : 'currentNodeId' in run ? run.currentNodeId : run.nodeId
  const byId = new Map(allNodes(map).map((node) => [node.id, node]))
  return (byId.get(nodeId)?.links ?? []).flatMap((id) => {
    const node = byId.get(id)
    return node ? [node] : []
  })
}
