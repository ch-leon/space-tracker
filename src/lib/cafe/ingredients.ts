// src/lib/cafe/ingredients.ts
import type { Ingredient, IngredientId } from './types'

/**
 * Everything the cafe can stack. Tray order: bun parts first so the bottom bun is
 * always the easiest thing to find; chips last because it is a side, not a layer.
 */
export const INGREDIENTS: readonly Ingredient[] = [
  { id: 'bun-bottom', name: 'Bottom Bun', emoji: '🍞', color: 'gold', thickness: 26, shape: 'base', station: 'toaster' },
  { id: 'patty', name: 'Patty', emoji: '🥩', color: 'mute', thickness: 26, shape: 'slab', station: 'grill' },
  { id: 'cheese', name: 'Cheese', emoji: '🧀', color: 'morning', thickness: 16, shape: 'slab' },
  { id: 'lettuce', name: 'Lettuce', emoji: '🥬', color: 'afternoon', thickness: 18, shape: 'slab' },
  { id: 'tomato', name: 'Tomato', emoji: '🍅', color: 'bedtime', thickness: 18, shape: 'slab' },
  { id: 'onion', name: 'Onion', emoji: '🧅', color: 'warm', thickness: 14, shape: 'slab' },
  { id: 'pickle', name: 'Pickle', emoji: '🥒', color: 'afternoon', thickness: 14, shape: 'slab' },
  { id: 'ketchup', name: 'Ketchup', emoji: '🍓', color: 'night', thickness: 12, shape: 'slab' },
  { id: 'mustard', name: 'Mustard', emoji: '🌽', color: 'gold', thickness: 12, shape: 'slab' },
  { id: 'bun-top', name: 'Top Bun', emoji: '🥯', color: 'warm', thickness: 34, shape: 'dome', station: 'toaster' },
  { id: 'chips', name: 'Chips', emoji: '🍟', color: 'morning', thickness: 40, shape: 'side', station: 'fryer' },
]

const BY_ID = new Map<IngredientId, Ingredient>(INGREDIENTS.map((i) => [i.id, i]))

export function getIngredient(id: IngredientId): Ingredient {
  const found = BY_ID.get(id)
  if (!found) throw new Error(`Unknown ingredient: ${id}`)
  return found
}

/** Where each ingredient belongs in a tidy burger, bottom to top; sides after the top bun. */
export const STACK_ORDER = new Map<IngredientId, number>(INGREDIENTS.map((ing, i) => [ing.id, i]))
