// src/lib/cafe/rules.ts
import type { GameMode, IngredientId, Ticket } from './types'

function countOf(items: readonly IngredientId[], id: IngredientId): number {
  let n = 0
  for (const item of items) if (item === id) n++
  return n
}

/**
 * Can this ingredient go on the plate right now?
 *  Match / Checkout — yes while the plate still needs one of these, any order.
 *  Recipe           — yes only if it is the very next step.
 * A `false` is never a failure; the caller just bounces the tile.
 */
export function canAccept(mode: GameMode, ticket: Ticket, plate: readonly IngredientId[], candidate: IngredientId): boolean {
  if (mode === 'recipe') return ticket.items[plate.length] === candidate
  return countOf(plate, candidate) < countOf(ticket.items, candidate)
}

/** Does the plate match the ticket? Drives the Serve button, nothing else. */
export function isComplete(mode: GameMode, ticket: Ticket, plate: readonly IngredientId[]): boolean {
  if (plate.length !== ticket.items.length) return false
  if (mode === 'recipe') return ticket.items.every((id, i) => plate[i] === id)
  return ticket.items.every((id) => countOf(ticket.items, id) === countOf(plate, id))
}

/** Index of the recipe step the player is up to (Recipe mode only). */
export function nextStepIndex(ticket: Ticket, plate: readonly IngredientId[]): number {
  return Math.min(plate.length, ticket.items.length)
}

/** In Match mode, how many of this ingredient are still wanted (never negative). */
export function remainingCount(ticket: Ticket, plate: readonly IngredientId[], id: IngredientId): number {
  return Math.max(0, countOf(ticket.items, id) - countOf(plate, id))
}

/**
 * Pick the customers who turn up today: a random handful from the pool, then sorted
 * shortest-ticket-first so every shift ramps up gently. `rng` is injectable for tests.
 */
export function pickShift(pool: readonly Ticket[], n: number, rng: () => number = Math.random): Ticket[] {
  const copy = [...pool]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, Math.max(0, n)).sort((a, b) => a.items.length - b.items.length)
}
