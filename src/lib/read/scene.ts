// src/lib/read/scene.ts
import type { Relation } from './types'

/** Centre position and size as % of the card; higher z draws in front. */
export interface Placement {
  left: number
  top: number
  size: number
  z: number
}

export interface SceneLayout {
  animal: Placement
  thing: Placement
}

const LAYOUTS: Record<Relation, SceneLayout> = {
  // The animal sits behind the thing, its top 60% showing over the thing's top edge: enough to tell which animal it is.
  in: { thing: { left: 50, top: 68, size: 56, z: 2 }, animal: { left: 50, top: 36, size: 40, z: 1 } },
  on: { thing: { left: 50, top: 68, size: 56, z: 1 }, animal: { left: 50, top: 28, size: 38, z: 2 } },
  under: { thing: { left: 50, top: 32, size: 56, z: 1 }, animal: { left: 50, top: 74, size: 34, z: 2 } },
  'next to': { thing: { left: 68, top: 56, size: 48, z: 1 }, animal: { left: 28, top: 56, size: 38, z: 2 } },
}

export function layoutScene(relation: Relation): SceneLayout {
  return LAYOUTS[relation]
}
