import type { SpellWord } from './words'

export const SWAPS_PER_ROUND = 5
export const CHOICES = 3

/** 1: the first letter changes, so the words rhyme. 2: any letter changes, and it is marked. 3: the child finds it. */
export type MachineLevel = 1 | 2 | 3

export interface Swap {
  from: SpellWord
  to: SpellWord
  /** The letter position that changes. */
  slot: number
  choices: string[]
}

const VOWELS = 'aeiou'.split('')
/** No q or x: too rare in short words to be a fair wrong answer. */
const CONSONANTS = 'bcdfghjklmnprstvwyz'.split('')
/** Letters that make the same sound. One is never offered as a wrong answer for the other. */
const SAME_SOUND: Record<string, string> = { c: 'k', k: 'c' }

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  return items
    .map((item) => ({ item, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item)
}

/** The one position where two words differ, or null if they are not one letter apart. */
export function changedSlot(from: string, to: string): number | null {
  if (from.length !== to.length) return null
  const slots = [...from].flatMap((letter, i) => (letter === to[i] ? [] : [i]))
  return slots.length === 1 ? slots[0]! : null
}

/** The right letter plus wrong ones of the same kind (vowel or consonant), shuffled. */
export function letterChoices(from: string, to: string, slot: number, random: () => number): string[] {
  const right = to[slot]!
  const kind = VOWELS.includes(right) ? VOWELS : CONSONANTS
  const wrong = kind.filter((letter) => letter !== right && letter !== from[slot] && letter !== SAME_SOUND[right])
  return shuffle([right, ...shuffle(wrong, random).slice(0, CHOICES - 1)], random)
}

/**
 * A round of swaps. Each starts from the word just made, or from a new word when that one
 * has nowhere left to go. No word is made twice. Levels 2 and 3 favour the letter position
 * used least so far, so a round is not all rhymes.
 */
export function buildSwaps(
  words: readonly SpellWord[],
  level: MachineLevel,
  random: () => number,
  size = SWAPS_PER_ROUND,
): Swap[] {
  const swaps: Swap[] = []
  const seen = new Set<string>()
  const slotUses = [0, 0, 0]

  const nextFrom = (from: SpellWord) =>
    shuffle(words, random)
      .flatMap((to) => {
        const slot = changedSlot(from.word, to.word)
        return slot === null || seen.has(to.word) || (level === 1 && slot !== 0) ? [] : [{ to, slot }]
      })
      .sort((a, b) => slotUses[a.slot]! - slotUses[b.slot]!)[0]

  let from: SpellWord | undefined
  while (swaps.length < size) {
    let next = from && nextFrom(from)
    if (!next) {
      from = shuffle(words, random).find((word) => !seen.has(word.word) && nextFrom(word))
      if (!from) break
      seen.add(from.word)
      next = nextFrom(from)
    }
    if (!from || !next) break
    const { to, slot } = next
    swaps.push({ from, to, slot, choices: letterChoices(from.word, to.word, slot, random) })
    seen.add(to.word)
    slotUses[slot]! += 1
    from = to
  }
  return swaps
}
