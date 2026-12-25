import { describe, expect, it } from 'vitest'
import { seededRng } from '../read/seededRng'
import { CHOICES, SWAPS_PER_ROUND, buildSwaps, changedSlot, letterChoices, type MachineLevel } from './machine'
import { MACHINE_WORDS } from './machineWords'

const LEVELS: MachineLevel[] = [1, 2, 3]
const SEEDS = Array.from({ length: 200 }, (_, seed) => seed)
const VOWELS = 'aeiou'

describe('machine word bank', () => {
  it('is three-letter words, each with its own picture', () => {
    for (const { word } of MACHINE_WORDS) expect(word).toMatch(/^[a-z]{3}$/)
    expect(new Set(MACHINE_WORDS.map((entry) => entry.word)).size).toBe(MACHINE_WORDS.length)
    expect(new Set(MACHINE_WORDS.map((entry) => entry.emoji)).size).toBe(MACHINE_WORDS.length)
  })
})

describe('changedSlot', () => {
  it('finds the one letter that differs', () => {
    expect(changedSlot('cat', 'hat')).toBe(0)
    expect(changedSlot('hat', 'hot')).toBe(1)
    expect(changedSlot('cat', 'cap')).toBe(2)
  })

  it('is null when none or more than one letter differs', () => {
    expect(changedSlot('cat', 'cat')).toBeNull()
    expect(changedSlot('cat', 'dog')).toBeNull()
    expect(changedSlot('cat', 'cats')).toBeNull()
  })
})

describe('letterChoices', () => {
  it('offers the right letter once, among letters of the same kind', () => {
    for (const seed of SEEDS) {
      const vowels = letterChoices('hat', 'hot', 1, seededRng(seed))
      expect(vowels).toHaveLength(CHOICES)
      expect(new Set(vowels).size).toBe(CHOICES)
      expect(vowels).toContain('o')
      expect(vowels).not.toContain('a')
      for (const letter of vowels) expect(VOWELS).toContain(letter)

      const consonants = letterChoices('cat', 'hat', 0, seededRng(seed))
      expect(consonants).toContain('h')
      for (const letter of consonants) expect(VOWELS).not.toContain(letter)
    }
  })

  it('never offers a wrong letter that sounds right', () => {
    for (const seed of SEEDS) expect(letterChoices('hat', 'cat', 0, seededRng(seed))).not.toContain('k')
  })
})

describe('buildSwaps', () => {
  it.each(LEVELS)('level %i: five solvable one-letter swaps that never make the same word twice', (level) => {
    for (const seed of SEEDS) {
      const swaps = buildSwaps(MACHINE_WORDS, level, seededRng(seed))
      expect(swaps).toHaveLength(SWAPS_PER_ROUND)
      expect(new Set(swaps.map((swap) => swap.to.word)).size).toBe(SWAPS_PER_ROUND)
      for (const swap of swaps) {
        expect(changedSlot(swap.from.word, swap.to.word)).toBe(swap.slot)
        expect(swap.choices).toContain(swap.to.word[swap.slot])
      }
    }
  })

  it('level 1 only changes the first letter, so every pair rhymes', () => {
    for (const seed of SEEDS) {
      for (const swap of buildSwaps(MACHINE_WORDS, 1, seededRng(seed))) expect(swap.slot).toBe(0)
    }
  })

  it.each([2, 3] as const)('level %i always mixes which letter changes', (level) => {
    for (const seed of SEEDS) {
      const slots = new Set(buildSwaps(MACHINE_WORDS, level, seededRng(seed)).map((swap) => swap.slot))
      expect(slots.size).toBeGreaterThan(1)
    }
  })

  it('usually carries on from the word just made', () => {
    let carried = 0
    for (const seed of SEEDS) {
      const swaps = buildSwaps(MACHINE_WORDS, 2, seededRng(seed))
      carried += swaps.slice(1).filter((swap, i) => swap.from.word === swaps[i]!.to.word).length
    }
    expect(carried / (SEEDS.length * (SWAPS_PER_ROUND - 1))).toBeGreaterThan(0.6)
  })

  it('stops short rather than looping when the words run out', () => {
    const pair = [
      { word: 'cat', emoji: '🐱' },
      { word: 'hat', emoji: '🎩' },
    ]
    expect(buildSwaps(pair, 1, seededRng(1))).toHaveLength(1)
  })
})
