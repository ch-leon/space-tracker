import { describe, expect, it } from 'vitest'
import { SPELL_WORDS } from './words'
import { DISTRACTORS, ROUND_SIZE, buildRound, pickRound, tapTile, tilesFor } from './round'

const zero = () => 0

describe('spell word bank', () => {
  it('is a built-in list of short phonics words, each with a picture', () => {
    expect(SPELL_WORDS.length).toBeGreaterThanOrEqual(ROUND_SIZE)
    expect(SPELL_WORDS.map((entry) => entry.word)).toEqual(
      expect.arrayContaining(['cat', 'dog', 'sun', 'bus', 'hat', 'fish', 'frog']),
    )
    const seen = new Set<string>()
    for (const entry of SPELL_WORDS) {
      expect(entry.word).toMatch(/^[a-z]{3,4}$/)
      expect(entry.emoji.length).toBeGreaterThan(0)
      expect(seen.has(entry.word)).toBe(false)
      seen.add(entry.word)
    }
  })
})

describe('pickRound', () => {
  it('draws five different words for a round', () => {
    const round = pickRound(SPELL_WORDS, ROUND_SIZE, zero)
    expect(round).toHaveLength(5)
    expect(new Set(round.map((entry) => entry.word)).size).toBe(5)
    for (const entry of round) expect(SPELL_WORDS).toContainEqual(entry)
  })

  it('is the same round when the random source is the same', () => {
    expect(pickRound(SPELL_WORDS, ROUND_SIZE, zero)).toEqual(pickRound(SPELL_WORDS, ROUND_SIZE, zero))
    const high = () => 0.99
    expect(pickRound(SPELL_WORDS, ROUND_SIZE, high)).not.toEqual(pickRound(SPELL_WORDS, ROUND_SIZE, zero))
  })
})

describe('tilesFor', () => {
  it('includes every letter of the word plus distractors that are not in it', () => {
    const tiles = tilesFor('cat', zero, DISTRACTORS)
    const letters = tiles.map((tile) => tile.letter)
    expect(letters.filter((letter) => 'cat'.includes(letter)).sort()).toEqual(['a', 'c', 't'])
    const extras = letters.filter((letter) => !'cat'.includes(letter))
    expect(extras).toHaveLength(DISTRACTORS)
    expect(new Set(extras).size).toBe(DISTRACTORS)
    expect(new Set(tiles.map((tile) => tile.id)).size).toBe(tiles.length)
  })

  it('keeps a tile for each copy of a repeated letter', () => {
    const tiles = tilesFor('moon', zero, DISTRACTORS)
    expect(tiles.filter((tile) => tile.letter === 'o')).toHaveLength(2)
  })
})

describe('tapTile', () => {
  it('locks the next letter and finishes the word with no star award', () => {
    const first = tapTile('cat', [], 'c')
    expect(first).toEqual({ placed: ['c'], accepted: true, complete: false })
    const second = tapTile('cat', first.placed, 'a')
    expect(second.accepted).toBe(true)
    const done = tapTile('cat', second.placed, 't')
    expect(done).toEqual({ placed: ['c', 'a', 't'], accepted: true, complete: true })
    expect(done).not.toHaveProperty('stars')
  })

  it('rejects a letter that is not next, leaving the word as it was', () => {
    expect(tapTile('cat', [], 'a')).toEqual({ placed: [], accepted: false, complete: false })
    expect(tapTile('cat', ['c'], 't')).toEqual({ placed: ['c'], accepted: false, complete: false })
    expect(tapTile('cat', ['c'], 'c')).toEqual({ placed: ['c'], accepted: false, complete: false })
  })

  it('accepts an uppercase tap as the same letter', () => {
    expect(tapTile('cat', [], 'C').accepted).toBe(true)
  })
})

describe('buildRound', () => {
  it('builds five prompts, each with its picture and letter tiles', () => {
    const round = buildRound(SPELL_WORDS, zero)
    expect(round).toHaveLength(ROUND_SIZE)
    for (const prompt of round) {
      expect(prompt.word.emoji.length).toBeGreaterThan(0)
      expect(prompt.tiles.length).toBe(prompt.word.word.length + DISTRACTORS)
    }
  })
})
