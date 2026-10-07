// src/lib/read/content/content.test.ts
import { describe, expect, it } from 'vitest'
import { LETTER_ORDER, phonemeOf } from './letters'
import { PICTURES, namesOf, soundsLike } from './pictures'
import { WORDS, wordForItem, wordItemId } from './words'
import { ANIMALS, CONTAINERS, SENTENCES, THINGS, sentenceForItem, sentenceItemId, sentenceText } from './sentences'
import { RELATIONS } from '../types'
import { allSpecies } from '../../../features/creature/species'

// Letter teams a blending word must not contain: every letter must make its own taught sound.
const DIGRAPHS = [
  'sh', 'ch', 'th', 'ck', 'ng', 'qu', 'wh', 'ph', 'ee', 'oo', 'ai', 'oa', 'ay', 'ie', 'ue',
  'er', 'ar', 'or', 'ur', 'ir', 'ow', 'ou', 'oi', 'oy', 'aw', 'ew', 'll', 'ss', 'ff', 'zz',
]
const TAUGHT = new Set(LETTER_ORDER.map((l) => l.letter))

/** Strip U+FE0F so an emoji with and without its variation selector compare equal. */
const bare = (e: string) => e.replace(/\uFE0F/g, '')

describe('Read & Feed content', () => {
  it('gives every letter at least 2 pictures spelled with it (x: words containing it)', () => {
    for (const { letter, phoneme } of LETTER_ORDER) {
      const own = PICTURES.filter(
        (p) => p.phoneme === phoneme && (letter === 'x' ? p.word.includes('x') : p.word.startsWith(letter)),
      )
      expect(own.length, `pictures for ${letter}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('files every picture under the sound it starts with (/ks/: the sound it contains)', () => {
    for (const p of PICTURES) {
      if (p.phoneme === 'ks') expect(p.word).toContain('x')
      else expect(phonemeOf(p.word[0]), p.word).toBe(p.phoneme)
    }
  })

  it('has at least 50 decodable words built from single-letter sounds', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(50)
    for (const w of WORDS) {
      for (const ch of w.text) expect(TAUGHT.has(ch), `${w.text}: ${ch}`).toBe(true)
      for (const d of DIGRAPHS) expect(w.text.includes(d), `${w.text} contains ${d}`).toBe(false)
    }
  })

  it('maps each emoji to exactly one word and each word to one emoji, across all content', () => {
    const wordsByEmoji = new Map<string, Set<string>>()
    const emojiByWord = new Map<string, Set<string>>()
    const all = [...PICTURES, ...WORDS.map((w) => ({ word: w.text, emoji: w.emoji }))]
    for (const { word, emoji } of all) {
      wordsByEmoji.set(emoji, (wordsByEmoji.get(emoji) ?? new Set()).add(word))
      emojiByWord.set(word, (emojiByWord.get(word) ?? new Set()).add(emoji))
    }
    for (const [emoji, words] of wordsByEmoji) expect([...words], emoji).toHaveLength(1)
    for (const [word, emojis] of emojiByWord) expect([...emojis], word).toHaveLength(1)
  })

  it('has no duplicate words or pictures', () => {
    expect(new Set(WORDS.map((w) => w.text)).size).toBe(WORDS.length)
    expect(new Set(PICTURES.map((p) => p.word)).size).toBe(PICTURES.length)
  })

  it('has exactly 18 distinct sentences built from known animals, things and positions', () => {
    expect(SENTENCES).toHaveLength(18)
    expect(new Set(SENTENCES.map((s) => s.id)).size).toBe(18)
    const words = new Set(WORDS.map((w) => w.text))
    for (const s of SENTENCES) {
      expect(ANIMALS).toContain(s.animal)
      expect(THINGS).toContain(s.thing)
      expect(RELATIONS).toContain(s.relation)
    }
    // Scenes are drawn with the word list's emoji, so every animal and thing must be a word.
    for (const name of [...ANIMALS, ...THINGS]) expect(words.has(name), name).toBe(true)
    expect(new Set(SENTENCES.map((s) => `${s.animal}|${s.relation}|${s.thing}`)).size).toBe(18)
  })

  it("only puts an animal 'in' a container", () => {
    const inSentences = SENTENCES.filter((s) => s.relation === 'in')
    expect(inSentences.length).toBeGreaterThan(0)
    for (const s of inSentences) expect(CONTAINERS, sentenceText(s)).toContain(s.thing)
  })

  it('reads sentences naturally', () => {
    expect(sentenceText(SENTENCES[0])).toBe('the cat is in the box')
    expect(sentenceText(SENTENCES[15])).toBe('a dog is next to a bus')
  })

  it('maps word and sentence item ids both ways', () => {
    expect(wordForItem(wordItemId('cat')).emoji).toBe('🐱')
    expect(sentenceForItem(sentenceItemId(SENTENCES[0]))).toBe(SENTENCES[0])
    expect(() => wordForItem('word-zzz')).toThrow(/Unknown word item/)
    expect(() => sentenceForItem('sentence-x')).toThrow(/Unknown sentence item/)
  })

  it('keeps words decodable: no silent e, nk, s-as-z endings, soft c/g, vowel teams, double letters or long vowels', () => {
    for (const w of WORDS) {
      expect(
        /e$|nk|[bdgmnlrv]s$|c[eiy]|g[eiy]|ea|ey|oe|ui|au|igh|(.)\1|old|ind|ild/.test(w.text),
        `${w.text} is not decodable (letter team, silent e, soft c/g, double letter or long vowel?)`,
      ).toBe(false)
    }
  })

  it('never starts a picture with a letter team, silent letter or soft c/g', () => {
    for (const p of PICTURES) expect(/^(sh|ch|th|ph|kn|wr|gn|c[eiy]|g[eiy])/.test(p.word), p.word).toBe(false)
  })

  it('never uses a companion species emoji', () => {
    const companions = new Set(allSpecies().map((s) => bare(s.emoji)))
    expect(companions.size).toBeGreaterThan(0)
    for (const e of [...PICTURES.map((p) => p.emoji), ...WORDS.map((w) => w.emoji)]) {
      expect(companions.has(bare(e)), e).toBe(false)
    }
  })

  it("knows a picture's other names, so they can't make a second right answer", () => {
    const pic = (word: string) => PICTURES.find((p) => p.word === word)!
    expect(namesOf(pic('iguana'))).toContain('lizard')
    expect(soundsLike(pic('iguana'), 'l')).toBe(true)
    expect(soundsLike(pic('juice'), 'ks')).toBe(true) // "juice box"
    expect(soundsLike(pic('cat'), 'k')).toBe(true)
    expect(soundsLike(pic('cat'), 's')).toBe(false)
    for (const p of PICTURES) for (const name of namesOf(p)) expect(TAUGHT.has(name[0]), `${p.word}: ${name}`).toBe(true)
  })
})
