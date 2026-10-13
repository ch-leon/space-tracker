// src/lib/read/content/letters.test.ts
import { describe, expect, it } from 'vitest'
import sounds from '../../../../scripts/phonics/sounds.json'
import { GROUP_SIZE, LETTER_ORDER, PHONEMES, letterForItem, letterItemId, phonemeOf } from './letters'

describe('letter order', () => {
  it('covers all 26 letters exactly once, starting s a t p i n', () => {
    const letters = LETTER_ORDER.map((l) => l.letter)
    expect(letters).toHaveLength(26)
    expect(new Set(letters).size).toBe(26)
    expect(letters.slice(0, GROUP_SIZE).join('')).toBe('satpin')
  })

  it('has 25 phonemes: c and k share /k/, x is /ks/, q is /kw/', () => {
    expect(PHONEMES).toHaveLength(25)
    expect(phonemeOf('c')).toBe('k')
    expect(phonemeOf('k')).toBe('k')
    expect(phonemeOf('x')).toBe('ks')
    expect(phonemeOf('q')).toBe('kw')
  })

  it('throws on a letter with no taught sound', () => {
    expect(() => phonemeOf('é')).toThrow(/No sound/)
  })

  it('maps letter item ids both ways', () => {
    expect(letterItemId('s')).toBe('letter-s')
    expect(letterForItem('letter-x')).toEqual({ letter: 'x', phoneme: 'ks' })
    expect(() => letterForItem('letter-?')).toThrow(/Unknown letter item/)
  })
})

describe('generation data', () => {
  it('has exactly one entry per phoneme the app plays', () => {
    expect(sounds.map((s) => s.id).sort()).toEqual([...PHONEMES].sort())
  })
})
