// src/lib/read/groups.test.ts
import { describe, expect, it } from 'vitest'
import { groupsFor, letterGroupOf, newestGroup, stageTotal, unlockedItems } from './groups'
import { WORDS, wordForItem } from './content/words'

describe('groups', () => {
  it('splits letters into sixes in teaching order (last group: z q)', () => {
    const groups = groupsFor('sounds')
    expect(groups.map((g) => g.length)).toEqual([6, 6, 6, 6, 2])
    expect(groups[0]).toEqual(['letter-s', 'letter-a', 'letter-t', 'letter-p', 'letter-i', 'letter-n'])
  })

  it('finds the letter group that completes a word', () => {
    expect(letterGroupOf({ text: 'ant', emoji: '🐜' })).toBe(0)
    expect(letterGroupOf({ text: 'cat', emoji: '🐱' })).toBe(1)
    expect(letterGroupOf({ text: 'fox', emoji: '🦊' })).toBe(3)
    expect(() => letterGroupOf({ text: 'añt', emoji: '❓' })).toThrow(/untaught/)
  })

  it('unlocks words in step with letters, at most 6 at a time: the first group is ant, pan, pin, tap, tin', () => {
    const groups = groupsFor('words')
    expect(groups[0]).toEqual(['word-ant', 'word-pan', 'word-pin', 'word-tap', 'word-tin'])
    // satpin 5 · +mdgock 11 → 6 5 · +eurhbf 27 → 6 6 5 5 5 · +ljvwxy 15 → 5 5 5 · +zq 1
    expect(groups.map((g) => g.length)).toEqual([5, 6, 5, 6, 6, 5, 5, 5, 5, 5, 5, 1])
  })

  it('never unlocks a word before a word from an earlier letter group', () => {
    const blocks = groupsFor('words').map((g) => g.map((id) => letterGroupOf(wordForItem(id))))
    for (let i = 1; i < blocks.length; i++) {
      expect(Math.min(...blocks[i])).toBeGreaterThanOrEqual(Math.max(...blocks[i - 1]))
    }
  })

  it('groups sentences in sixes', () => {
    expect(groupsFor('sentences').map((g) => g.length)).toEqual([6, 6, 6])
  })

  it('lists unlocked items and the newest group', () => {
    const p = { stage: 'sounds' as const, unlocked: 2, firstTry: {} }
    expect(unlockedItems(p)).toHaveLength(12)
    expect(newestGroup(p)[0]).toBe('letter-m')
  })

  it('reads an out-of-range unlocked count as the nearest valid one', () => {
    for (const unlocked of [0, -1, 1.5, Number.NaN]) {
      const p = { stage: 'sounds' as const, unlocked, firstTry: {} }
      expect(unlockedItems(p)).toEqual(groupsFor('sounds')[0])
      expect(newestGroup(p)).toEqual(groupsFor('sounds')[0])
    }
    const p = { stage: 'sounds' as const, unlocked: 99, firstTry: {} }
    expect(unlockedItems(p)).toHaveLength(26)
    expect(newestGroup(p)).toEqual(['letter-z', 'letter-q'])
  })

  it('counts the items in each stage', () => {
    expect(stageTotal('sounds')).toBe(26)
    expect(stageTotal('words')).toBe(WORDS.length)
    expect(stageTotal('sentences')).toBe(18)
  })
})
