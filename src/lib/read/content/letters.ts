// src/lib/read/content/letters.ts
import type { LetterSound, PhonemeId } from '../types'

/**
 * Teaching order (Letters and Sounds, phases 2–3). To match a school's program, reorder
 * this list — groups, unlocks and word groups all derive from it.
 */
export const LETTER_ORDER: readonly LetterSound[] = [
  { letter: 's', phoneme: 's' },
  { letter: 'a', phoneme: 'a' },
  { letter: 't', phoneme: 't' },
  { letter: 'p', phoneme: 'p' },
  { letter: 'i', phoneme: 'i' },
  { letter: 'n', phoneme: 'n' },
  { letter: 'm', phoneme: 'm' },
  { letter: 'd', phoneme: 'd' },
  { letter: 'g', phoneme: 'g' },
  { letter: 'o', phoneme: 'o' },
  { letter: 'c', phoneme: 'k' },
  { letter: 'k', phoneme: 'k' },
  { letter: 'e', phoneme: 'e' },
  { letter: 'u', phoneme: 'u' },
  { letter: 'r', phoneme: 'r' },
  { letter: 'h', phoneme: 'h' },
  { letter: 'b', phoneme: 'b' },
  { letter: 'f', phoneme: 'f' },
  { letter: 'l', phoneme: 'l' },
  { letter: 'j', phoneme: 'j' },
  { letter: 'v', phoneme: 'v' },
  { letter: 'w', phoneme: 'w' },
  { letter: 'x', phoneme: 'ks' },
  { letter: 'y', phoneme: 'y' },
  { letter: 'z', phoneme: 'z' },
  { letter: 'q', phoneme: 'kw' },
]

/** Letters unlock this many at a time. */
export const GROUP_SIZE = 6

/** The 25 distinct phonemes in first-taught order (c and k share /k/). */
export const PHONEMES: readonly PhonemeId[] = [...new Set(LETTER_ORDER.map((l) => l.phoneme))]

export function phonemeOf(letter: string): PhonemeId {
  const found = LETTER_ORDER.find((l) => l.letter === letter)
  if (!found) throw new Error(`No sound for letter "${letter}"`)
  return found.phoneme
}

export function letterItemId(letter: string): string {
  return `letter-${letter}`
}

export function letterForItem(itemId: string): LetterSound {
  const found = LETTER_ORDER.find((l) => letterItemId(l.letter) === itemId)
  if (!found) throw new Error(`Unknown letter item "${itemId}"`)
  return found
}
