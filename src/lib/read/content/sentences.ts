// src/lib/read/content/sentences.ts
import type { Sentence } from '../types'

/** Every animal and thing is also a blending word, so scenes reuse the word emoji. */
export const ANIMALS = ['cat', 'dog', 'pig', 'hen', 'bug', 'fox', 'rat'] as const
export const THINGS = ['box', 'bed', 'hat', 'cup', 'bag', 'pot', 'bus', 'tub', 'van'] as const
/** Things an animal can be "in"; every other thing is only ever on, under or next to. */
export const CONTAINERS = ['box', 'cup', 'bag', 'pot', 'tub'] as const

export function isContainer(thing: string): boolean {
  return (CONTAINERS as readonly string[]).includes(thing)
}

/** Teaching order, unlocked in sixes: in/on first, then under, then next to. */
export const SENTENCES: readonly Sentence[] = [
  { id: 's01', article: 'the', animal: 'cat', relation: 'in', thing: 'box' },
  { id: 's02', article: 'the', animal: 'dog', relation: 'on', thing: 'bed' },
  { id: 's03', article: 'a', animal: 'pig', relation: 'in', thing: 'tub' },
  { id: 's04', article: 'the', animal: 'hen', relation: 'on', thing: 'box' },
  { id: 's05', article: 'a', animal: 'bug', relation: 'in', thing: 'cup' },
  { id: 's06', article: 'the', animal: 'rat', relation: 'on', thing: 'bag' },
  { id: 's07', article: 'the', animal: 'cat', relation: 'under', thing: 'bed' },
  { id: 's08', article: 'a', animal: 'fox', relation: 'in', thing: 'bag' },
  { id: 's09', article: 'the', animal: 'pig', relation: 'on', thing: 'bed' },
  { id: 's10', article: 'a', animal: 'bug', relation: 'under', thing: 'hat' },
  { id: 's11', article: 'the', animal: 'dog', relation: 'in', thing: 'tub' },
  { id: 's12', article: 'the', animal: 'hen', relation: 'under', thing: 'box' },
  { id: 's13', article: 'the', animal: 'fox', relation: 'next to', thing: 'box' },
  { id: 's14', article: 'a', animal: 'cat', relation: 'on', thing: 'hat' },
  { id: 's15', article: 'the', animal: 'rat', relation: 'in', thing: 'pot' },
  { id: 's16', article: 'a', animal: 'dog', relation: 'next to', thing: 'bus' },
  { id: 's17', article: 'the', animal: 'hen', relation: 'in', thing: 'cup' },
  { id: 's18', article: 'a', animal: 'pig', relation: 'next to', thing: 'van' },
]

/** "the cat is in the box". Word positions are fixed: 0 article, 1 animal, 2 "is", 3+ relation. */
export function sentenceText(s: Sentence): string {
  return `${s.article} ${s.animal} is ${s.relation} ${s.article} ${s.thing}`
}

export function sentenceItemId(s: Sentence): string {
  return `sentence-${s.id}`
}

export function sentenceForItem(itemId: string): Sentence {
  const found = SENTENCES.find((s) => sentenceItemId(s) === itemId)
  if (!found) throw new Error(`Unknown sentence item "${itemId}"`)
  return found
}
