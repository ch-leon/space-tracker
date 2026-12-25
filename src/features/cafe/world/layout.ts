import { FOODS, type FoodId } from '../../../lib/cafe/menu'
import type { Floor, Obstacle, Point } from '../../../lib/cafe/path'

/** Where everything stands. One unit is roughly one floor tile; +z comes towards the player. */

export const ROOM = { minX: -3, maxX: 3, minZ: -4, maxZ: 4 }
export const COUNTER_Z = -3.35

export const STATION_X = Object.fromEntries(FOODS.map((f, i) => [f.id, -2.5 + i])) as Record<FoodId, number>

export function stationSpot(food: FoodId): Point {
  return { x: STATION_X[food], z: -2.35 }
}

export interface Seat {
  table: Point
  /** Where the customer sits, facing the player. */
  chair: Point
  /** Where the customer steps up from, and the chef serves from. */
  step: Point
  serve: Point
}

function seat(x: number, z: number, side: 1 | -1): Seat {
  return { table: { x, z }, chair: { x, z: z - 0.72 }, step: { x: x + side * 0.95, z: z - 0.72 }, serve: { x: x + side * 1.05, z: z + 0.1 } }
}

export const SEATS: readonly Seat[] = [seat(-1.65, 0.5, 1), seat(1.65, 0.5, -1), seat(0, 2.8, 1)]

/** Saucers land on the left pad and take off from the right one. */
export const PAD_IN: Point = { x: -1.9, z: 5.15 }
export const PAD_OUT: Point = { x: 1.9, z: 5.15 }
export const CHEF_HOME: Point = { x: 0, z: -1.4 }

const tables: Obstacle[] = SEATS.flatMap((s) => [
  { ...s.table, hx: 0.75, hz: 0.6 },
  { ...s.chair, hx: 0.6, hz: 0.5 },
])

export const FLOOR: Floor = {
  minX: -2.75,
  maxX: 2.75,
  minZ: -2.5,
  maxZ: 5.25,
  obstacles: [
    ...tables,
    { x: -2.7, z: -1, hx: 0.6, hz: 0.75 },
    { x: 2.8, z: -1.1, hx: 0.5, hz: 0.6 },
    { x: 0, z: 4.75, hx: 1.1, hz: 0.65 },
  ],
}

/** Where the guests stand at the end-of-shift party. */
export const PARTY_SPOTS: readonly Point[] = [
  { x: -2.3, z: 1.9 },
  { x: -1.15, z: 1.75 },
  { x: 0, z: 1.45 },
  { x: 1.15, z: 1.75 },
  { x: 2.3, z: 1.9 },
]
export const GIFT_SPOT: Point = { x: 0, z: 0.35 }

/** One arrives after each shift and stays. `h` is height in units. */
export interface Decor extends Point {
  model: string
  y?: number
  h: number
  turn?: number
}

export const DECOR: readonly Decor[] = [
  { model: 'pottedPlant', x: -2.65, z: 3.6, h: 1.1 },
  { model: 'gacha-machine', x: 2.6, z: 3.55, h: 1.25, turn: 0 },
  { model: 'lampRoundFloor', x: -2.72, z: 0.95, h: 1.5 },
  { model: 'televisionVintage', x: 2.7, y: 0.7, z: -1.45, h: 0.55, turn: -1.2 },
  { model: 'display-flowers', x: 2.6, z: 1.75, h: 0.7, turn: 0.4 },
  { model: 'cupcake', x: -2.5, y: 0.3, z: -1.0, h: 0.62 },
  { model: 'radio', x: 1.5, z: -4.05, y: 2.3, h: 0.45 },
  { model: 'cake-birthday', x: -1.5, z: -4.05, y: 2.3, h: 0.45 },
]

export const CHEFS = [
  'chef-female-a',
  'chef-male-a',
  'chef-robot',
  'chef-female-d',
  'chef-male-c',
  'chef-alien',
  'chef-female-e',
  'chef-male-f',
] as const
export type ChefId = (typeof CHEFS)[number]
