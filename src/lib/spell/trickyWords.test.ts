import { describe, expect, it } from 'vitest'
import { ROUND_SIZE } from './round'
import { TRICKY_WORDS, splitSentence } from './trickyWords'

const ALL = Object.values(TRICKY_WORDS).flat()

describe('tricky words', () => {
  it('has more than a round of words at every level, none repeated', () => {
    for (const words of Object.values(TRICKY_WORDS)) expect(words.length).toBeGreaterThan(ROUND_SIZE)
    expect(new Set(ALL.map((entry) => entry.word)).size).toBe(ALL.length)
  })

  it.each(ALL)('$word marks real letters and appears once in its sentence', (entry) => {
    expect(entry.word).toMatch(/^[a-z]+$/)
    expect(entry.tricky.length).toBeGreaterThan(0)
    for (const i of entry.tricky) expect(entry.word[i]).toBeDefined()
    expect(entry.sentence.match(new RegExp(`\\b${entry.word}\\b`, 'gi'))).toHaveLength(1)
  })

  it('splits a sentence around the word, not around a longer word containing it', () => {
    expect(splitSentence({ word: 'he', tricky: [1], sentence: 'The dog he has.' })).toEqual(['The dog ', ' has.'])
  })
})
