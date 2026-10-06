// src/lib/cafe/tickets.ts
import type { Ticket } from './types'

/**
 * Match tickets. `items` is a bag — any build order counts. Ramps 3 → 8 items,
 * duplicates only near the end. m13–m15 add chips so the fryer has work.
 */
export const MATCH_TICKETS: readonly Ticket[] = [
  { id: 'm1', customer: 'Pip', face: '🐻', price: 3, items: ['bun-bottom', 'patty', 'bun-top'] },
  { id: 'm2', customer: 'Nunu', face: '🐰', price: 4, items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
  { id: 'm3', customer: 'Bo', face: '🐨', price: 4, items: ['bun-bottom', 'patty', 'lettuce', 'bun-top'] },
  { id: 'm4', customer: 'Mimi', face: '🐱', price: 5, items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
  { id: 'm5', customer: 'Dozer', face: '🐶', price: 5, items: ['bun-bottom', 'patty', 'ketchup', 'bun-top'] },
  { id: 'm6', customer: 'Kiki', face: '🦊', price: 6, items: ['bun-bottom', 'patty', 'cheese', 'pickle', 'mustard', 'bun-top'] },
  { id: 'm7', customer: 'Otto', face: '🦉', price: 7, items: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'onion', 'bun-top'] },
  { id: 'm8', customer: 'Wally', face: '🐳', price: 8, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] },
  { id: 'm9', customer: 'Juno', face: '🐸', price: 9, items: ['bun-bottom', 'patty', 'cheese', 'lettuce', 'tomato', 'ketchup', 'bun-top'] },
  { id: 'm10', customer: 'Pepper', face: '🐷', price: 10, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'cheese', 'pickle', 'mustard', 'bun-top'] },
  { id: 'm11', customer: 'Sprout', face: '🐢', price: 6, items: ['bun-bottom', 'lettuce', 'tomato', 'onion', 'bun-top'] },
  { id: 'm12', customer: 'Bramble', face: '🦔', price: 7, items: ['bun-bottom', 'patty', 'mustard', 'pickle', 'pickle', 'bun-top'] },
  { id: 'm13', customer: 'Flick', face: '🐧', price: 5, items: ['bun-bottom', 'patty', 'bun-top', 'chips'] },
  { id: 'm14', customer: 'Moss', face: '🐮', price: 7, items: ['bun-bottom', 'patty', 'cheese', 'ketchup', 'bun-top', 'chips'] },
  { id: 'm15', customer: 'Tilly', face: '🐯', price: 9, items: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'cheese', 'bun-top', 'chips'] },
]

/**
 * Recipe tickets. `items` is ORDERED, 3–6 steps, bottom bun first, top bun last,
 * chips (when present) after the top bun as the final step.
 */
export const RECIPE_TICKETS: readonly Ticket[] = [
  { id: 'r1', customer: 'Pip', face: '🐻', price: 3, items: ['bun-bottom', 'patty', 'bun-top'] },
  { id: 'r2', customer: 'Nunu', face: '🐰', price: 3, items: ['bun-bottom', 'cheese', 'bun-top'] },
  { id: 'r3', customer: 'Bo', face: '🐨', price: 4, items: ['bun-bottom', 'ketchup', 'patty', 'bun-top'] },
  { id: 'r4', customer: 'Mimi', face: '🐱', price: 4, items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
  { id: 'r5', customer: 'Dozer', face: '🐶', price: 5, items: ['bun-bottom', 'lettuce', 'patty', 'bun-top'] },
  { id: 'r6', customer: 'Kiki', face: '🦊', price: 6, items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
  { id: 'r7', customer: 'Otto', face: '🦉', price: 7, items: ['bun-bottom', 'mustard', 'patty', 'pickle', 'bun-top'] },
  { id: 'r8', customer: 'Wally', face: '🐳', price: 7, items: ['bun-bottom', 'patty', 'onion', 'cheese', 'bun-top'] },
  { id: 'r9', customer: 'Juno', face: '🐸', price: 8, items: ['bun-bottom', 'ketchup', 'patty', 'lettuce', 'bun-top'] },
  { id: 'r10', customer: 'Pepper', face: '🐷', price: 9, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] },
  { id: 'r11', customer: 'Sprout', face: '🐢', price: 5, items: ['bun-bottom', 'tomato', 'lettuce', 'bun-top'] },
  { id: 'r12', customer: 'Bramble', face: '🦔', price: 8, items: ['bun-bottom', 'patty', 'mustard', 'onion', 'bun-top'] },
  { id: 'r13', customer: 'Flick', face: '🐧', price: 5, items: ['bun-bottom', 'patty', 'bun-top', 'chips'] },
  { id: 'r14', customer: 'Moss', face: '🐮', price: 7, items: ['bun-bottom', 'cheese', 'patty', 'bun-top', 'chips'] },
  { id: 'r15', customer: 'Tilly', face: '🐯', price: 10, items: ['bun-bottom', 'patty', 'tomato', 'cheese', 'bun-top', 'chips'] },
]

/** How many customers are in one shift. */
export const SHIFT_LENGTH = 5
