import type { SpellWord } from './words'

export const ROUND_SIZE = 5
export const DISTRACTORS = 2

export interface LetterTile {
  id: string
  letter: string
}

export interface SpellPrompt {
  word: SpellWord
  tiles: LetterTile[]
}

export interface TapResult {
  placed: string[]
  accepted: boolean
  complete: boolean
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('')

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = next[i]
    next[i] = next[j]!
    next[j] = swap!
  }
  return next
}

/** Five (or `size`) different words, in random order. */
export function pickRound(words: readonly SpellWord[], size: number, random: () => number): SpellWord[] {
  return shuffle(words, random).slice(0, size)
}

/** The word's letters, plus distractors that do not appear in the word, shuffled. */
export function tilesFor(word: string, random: () => number, distractorCount = DISTRACTORS): LetterTile[] {
  const letters = word.toLowerCase().split('')
  const used = new Set(letters)
  const extras = shuffle(
    ALPHABET.filter((letter) => !used.has(letter)),
    random,
  ).slice(0, distractorCount)
  return shuffle([...letters, ...extras], random).map((letter, index) => ({
    id: `${word}-${index}-${letter}`,
    letter,
  }))
}

/**
 * Accept the tap only when it is the next letter. A wrong tile changes nothing —
 * the caller wobbles it back. Completing a word awards nothing.
 */
export function tapTile(word: string, placed: readonly string[], letter: string): TapResult {
  const target = word.toLowerCase()
  const expected = target[placed.length]
  if (!expected || letter.toLowerCase() !== expected) {
    return { placed: [...placed], accepted: false, complete: false }
  }
  const next = [...placed, letter.toLowerCase()]
  return { placed: next, accepted: true, complete: next.length === target.length }
}

export function buildRound(words: readonly SpellWord[], random: () => number, size = ROUND_SIZE): SpellPrompt[] {
  return pickRound(words, size, random).map((entry) => ({
    word: entry,
    tiles: tilesFor(entry.word, random),
  }))
}
