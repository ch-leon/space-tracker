// src/lib/read/groups.test.ts
import { describe, expect, it } from 'vitest'
import { groupsFor, newestGroup, stageTotal, unlockedItems, wordGroupIndex } from './groups'
import { WORDS } from './content/words'

describe('groups', () => {
  it('splits letters into sixes in teaching order (last group: z q)', () => {
    const groups = groupsFor('sounds')
    expect(groups.map((g) => g.length)).toEqual([6, 6, 6, 6, 2])
    expect(groups[0]).toEqual(['letter-s', 'letter-a', 'letter-t', 'letter-p', 'letter-i', 'letter-n'])
  })

  it('puts a word in the group that completes its letters', () => {
    expect(wordGroupIndex({ text: 'ant', emoji: '🐜' })).toBe(0)
    expect(wordGroupIndex({ text: 'cat', emoji: '🐱' })).toBe(1)
    expect(wordGroupIndex({ text: 'fox', emoji: '🦊' })).toBe(3)
    expect(() => wordGroupIndex({ text: 'añt', emoji: '❓' })).toThrow(/untaught/)
  })

  it('unlocks words in step with letters: the first group is ant, pan, pin, tap, tin', () => {
    expect(groupsFor('words')[0]).toEqual(['word-ant', 'word-pan', 'word-pin', 'word-tap', 'word-tin'])
    expect(groupsFor('words').every((g) => g.length > 0)).toBe(true)
  })

  it('groups sentences in sixes', () => {
    expect(groupsFor('sentences').map((g) => g.length)).toEqual([6, 6, 6])
  })

  it('lists unlocked items and the newest group', () => {
    const p = { stage: 'sounds' as const, unlocked: 2, firstTry: {} }
    expect(unlockedItems(p)).toHaveLength(12)
    expect(newestGroup(p)[0]).toBe('letter-m')
  })

  it('counts the items in each stage', () => {
    expect(stageTotal('sounds')).toBe(26)
    expect(stageTotal('words')).toBe(WORDS.length)
    expect(stageTotal('sentences')).toBe(18)
  })
})
