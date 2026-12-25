import type { GameMode } from './types'

/** What the cafe serves, and the orders customers bring. Pure data and dealing, no drawing. */

export type FoodId = 'juice' | 'ice-cream' | 'donut' | 'burger' | 'pancakes' | 'chips'
export type LayerId = 'bun-bottom' | 'patty' | 'cheese' | 'lettuce' | 'tomato' | 'bun-top'
export type AnimalId = (typeof ANIMALS)[number]

export const ANIMALS = [
  'bunny',
  'caterpillar',
  'chick',
  'cow',
  'dog',
  'elephant',
  'fish',
  'giraffe',
  'hog',
  'lion',
  'monkey',
  'parrot',
  'pig',
  'tiger',
] as const

export interface Food {
  id: FoodId
  /** Shown under the picture, for a child who is starting to read. */
  word: string
  /** How the customer says it. */
  spoken: string
  /** shelf: pick it up. cook: takes a moment, then waits forever. bench: build it. */
  kind: 'shelf' | 'cook' | 'bench'
  price: number
}

/** Kitchen order, left to right. */
export const FOODS: readonly Food[] = [
  { id: 'juice', word: 'juice', spoken: 'a juice', kind: 'shelf', price: 2 },
  { id: 'ice-cream', word: 'ice cream', spoken: 'an ice cream', kind: 'shelf', price: 3 },
  { id: 'donut', word: 'donut', spoken: 'a donut', kind: 'shelf', price: 2 },
  { id: 'burger', word: 'burger', spoken: 'a burger', kind: 'bench', price: 5 },
  { id: 'pancakes', word: 'pancakes', spoken: 'some pancakes', kind: 'cook', price: 4 },
  { id: 'chips', word: 'chips', spoken: 'some chips', kind: 'cook', price: 3 },
]

const FOOD_BY_ID = new Map(FOODS.map((f) => [f.id, f]))

export function getFood(id: FoodId): Food {
  const found = FOOD_BY_ID.get(id)
  if (!found) throw new Error(`Unknown food: ${id}`)
  return found
}

/** Bottom to top. Match mode files any tap into this order, so the burger always looks right. */
export const LAYERS: readonly { id: LayerId; word: string }[] = [
  { id: 'bun-bottom', word: 'bun' },
  { id: 'patty', word: 'patty' },
  { id: 'cheese', word: 'cheese' },
  { id: 'lettuce', word: 'lettuce' },
  { id: 'tomato', word: 'tomato' },
  { id: 'bun-top', word: 'top' },
]

export interface OrderItem {
  food: FoodId
  /** Burgers only, bottom to top. */
  layers?: readonly LayerId[]
}

export interface Customer {
  animal: AnimalId
  order: readonly OrderItem[]
}

export const SHIFT_LENGTH = 5

const FILLINGS: readonly LayerId[] = ['patty', 'cheese', 'lettuce', 'tomato']

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Recipe burgers come in any filling order, so following the picture matters. */
function dealBurger(mode: GameMode, fillings: number, rng: () => number): OrderItem {
  const picked = shuffle(FILLINGS, rng).slice(0, fillings)
  const middle = mode === 'recipe' ? picked : FILLINGS.filter((id) => picked.includes(id))
  return { food: 'burger', layers: ['bun-bottom', ...middle, 'bun-top'] }
}

/** Which of the five customers want a burger. The rest order from the shelf and the stove. */
const BURGER_TURNS: Record<GameMode, readonly number[]> = {
  match: [2, 4],
  recipe: [0, 1, 2, 3, 4],
  checkout: [1, 4],
}

/** Which customers order two things. */
const DOUBLE_TURNS: Record<GameMode, readonly number[]> = {
  match: [3, 4],
  recipe: [3, 4],
  checkout: [2, 3],
}

/** The five customers for one shift, gentlest first. */
export function dealShift(mode: GameMode, rng: () => number = Math.random): Customer[] {
  const animals = shuffle(ANIMALS, rng).slice(0, SHIFT_LENGTH)
  let pool: FoodId[] = []
  const nextFood = (not?: FoodId): FoodId => {
    if (pool.length < 2) pool = [...pool, ...shuffle(FOODS.filter((f) => f.kind !== 'bench').map((f) => f.id), rng)]
    const at = pool.findIndex((id) => id !== not)
    return pool.splice(at, 1)[0]
  }
  return animals.map((animal, turn) => {
    const order: OrderItem[] = []
    if (BURGER_TURNS[mode].includes(turn)) order.push(dealBurger(mode, turn < 2 ? 2 : 3, rng))
    else order.push({ food: nextFood() })
    if (DOUBLE_TURNS[mode].includes(turn)) order.push({ food: nextFood(order[0].food) })
    return { animal, order }
  })
}

export function priceOf(order: readonly OrderItem[]): number {
  return order.reduce((sum, item) => sum + getFood(item.food).price, 0)
}

export function sayOrder(order: readonly OrderItem[]): string {
  return `${order.map((item) => getFood(item.food).spoken).join(' and ')}, please!`
}

/** What the chef has in their hands. */
export type Held = OrderItem

function sameLayers(a: readonly LayerId[] = [], b: readonly LayerId[] = []): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i])
}

/** Index of the order item this would satisfy, or -1. */
export function wantedIndex(order: readonly OrderItem[], given: readonly boolean[], held: Held): number {
  return order.findIndex((item, i) => !given[i] && item.food === held.food && sameLayers(item.layers, held.layers))
}

/**
 * Can this layer go on the burger now?
 *  recipe: only the very next one up.
 *  others: any layer the burger still needs.
 */
export function canStack(mode: GameMode, recipe: readonly LayerId[], stack: readonly LayerId[], layer: LayerId): boolean {
  if (mode === 'recipe') return recipe[stack.length] === layer
  return recipe.includes(layer) && !stack.includes(layer)
}

/** The burger after adding a layer. Outside recipe mode it slots into its tidy place. */
export function addLayer(mode: GameMode, recipe: readonly LayerId[], stack: readonly LayerId[], layer: LayerId): LayerId[] {
  if (mode === 'recipe') return [...stack, layer]
  return recipe.filter((id) => id === layer || stack.includes(id))
}
