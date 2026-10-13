// src/lib/cafe/types.ts
/** Shared domain types for the Cafe mini-game. Pure data, no React. */
import type { MCColor } from '../../design-system/tokens'

export type IngredientId =
  | 'bun-bottom'
  | 'bun-top'
  | 'patty'
  | 'cheese'
  | 'lettuce'
  | 'tomato'
  | 'onion'
  | 'ketchup'
  | 'mustard'
  | 'pickle'
  | 'chips'

export type StationId = 'grill' | 'toaster' | 'fryer'

/** A key into the MC palette or time-block tints — never a raw hex. */
export type CafeBlockKey = 'morning' | 'afternoon' | 'bedtime'
export type CafeColorKey = MCColor | CafeBlockKey

export interface Ingredient {
  id: IngredientId
  /** Short name a grown-up can read aloud. */
  name: string
  emoji: string
  /** Fill of the layer drawn on the plate — an MC palette key. */
  color: CafeColorKey
  /** Thickness of the layer on the plate, in px. */
  thickness: number
  /** Rounded like a bun top / bun bottom, a flat slab, or a side (drawn beside the stack). */
  shape: 'dome' | 'base' | 'slab' | 'side'
  /** If set, this item must be cooked at that station before it can go on the plate. */
  station?: StationId
}

export type GameMode = 'match' | 'recipe' | 'checkout'

/**
 * One customer order.
 *  - match    -> `items` is a bag, any order is fine
 *  - recipe   -> `items` is an ordered list of steps
 *  - checkout -> deals from the Match pool; `price` drives the money round
 */
export interface Ticket {
  id: string
  customer: string
  face: string
  items: readonly IngredientId[]
  /** Whole dollars. */
  price: number
}

/** A layer sitting on the plate. `key` keeps React happy for duplicates. */
export interface PlateItem {
  key: string
  id: IngredientId
}

export interface StationDef {
  id: StationId
  label: string
  accepts: readonly IngredientId[]
  cookMs: number
  slots: number
}

export type SlotState =
  | { kind: 'empty' }
  | { kind: 'cooking'; id: IngredientId; startedAt: number }
  | { kind: 'ready'; id: IngredientId }

export type StationsState = Readonly<Record<StationId, readonly SlotState[]>>
