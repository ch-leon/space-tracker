// src/lib/read/pick.test.ts
import { describe, expect, it } from 'vitest'
import {
  choiceLabel,
  pickRequests,
  pickTargets,
  sentenceHint,
  shuffle,
  soundOut,
  type PictureChoice,
  type SceneChoice,
} from './pick'
import { NEW_PROGRESS, placeAt } from './mastery'
import { groupsFor } from './groups'
import { seededRng } from './seededRng'
import { phonemeOf } from './content/letters'
import { PICTURES, soundsLike } from './content/pictures'
import { SENTENCES } from './content/sentences'
import type { ReadProgress } from './types'

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1)

describe('pickTargets', () => {
  it('never repeats inside a round while enough items are unlocked', () => {
    for (const seed of SEEDS) expect(new Set(pickTargets(NEW_PROGRESS, seededRng(seed))).size).toBe(5)
  })

  it('only asks unlocked items', () => {
    const allowed = new Set(groupsFor('sounds')[0])
    for (const seed of SEEDS) {
      for (const id of pickTargets(NEW_PROGRESS, seededRng(seed))) expect(allowed.has(id)).toBe(true)
    }
  })

  it('leans on the newest group', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 3, firstTry: {} }
    const newest = new Set(groupsFor('sounds')[2])
    let fromNewest = 0
    let total = 0
    for (let seed = 1; seed <= 200; seed++) {
      for (const id of pickTargets(p, seededRng(seed))) {
        total++
        if (newest.has(id)) fromNewest++
      }
    }
    // 70% fresh, plus review that happens to land in the newest group: about 0.8.
    expect(fromNewest / total).toBeGreaterThan(0.6)
  })
})

describe('pickRequests: letter sounds', () => {
  it('has exactly one picture that sounds right under any likely name, spelled with the letter (x: containing it)', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 5, firstTry: {} }
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'sounds') throw new Error('expected a letter request')
        const words = (r.choices as PictureChoice[]).map((c) => c.word)
        const matching = words.filter((w) => soundsLike(PICTURES.find((pic) => pic.word === w)!, r.phoneme))
        expect(matching).toEqual([words[r.answer]])
        if (r.letter !== 'x') expect(words[r.answer].startsWith(r.letter)).toBe(true)
      }
    }
  })

  it('gives the two wrong pictures different first sounds', () => {
    for (const seed of SEEDS) {
      for (const r of pickRequests(NEW_PROGRESS, seededRng(seed))) {
        const wrong = (r.choices as PictureChoice[]).filter((_, i) => i !== r.answer)
        expect(phonemeOf(wrong[0].word[0])).not.toBe(phonemeOf(wrong[1].word[0]))
      }
    }
  })
})

describe('pickRequests: words', () => {
  it('offers the word and two other unlocked words', () => {
    const p = placeAt(NEW_PROGRESS, 'words')
    const unlocked = new Set(groupsFor('words')[0].map((id) => id.replace('word-', '')))
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'words') throw new Error('expected a word request')
        const words = (r.choices as PictureChoice[]).map((c) => c.word)
        expect(words[r.answer]).toBe(r.word.text)
        expect(new Set(words).size).toBe(3)
        for (const w of words) expect(unlocked.has(w)).toBe(true)
      }
    }
  })

  it('prefers look-alikes, so the first letter alone is not enough', () => {
    const p: ReadProgress = { stage: 'words', unlocked: 3, firstTry: {} }
    let shared = 0
    let total = 0
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'words') continue
        ;(r.choices as PictureChoice[]).forEach((c, i) => {
          if (i === r.answer) return
          total++
          if ([...c.word].some((ch, k) => r.word.text[k] === ch)) shared++
        })
      }
    }
    expect(shared / total).toBeGreaterThan(0.9)
  })
})

describe('pickRequests: sentences', () => {
  it('offers the scene, the pair in another position, and another animal in that position', () => {
    const p = placeAt(NEW_PROGRESS, 'sentences')
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'sentences') throw new Error('expected a sentence request')
        const scenes = r.choices as SceneChoice[]
        const target = scenes[r.answer]
        expect(target).toEqual({ kind: 'scene', animal: r.sentence.animal, relation: r.sentence.relation, thing: r.sentence.thing })
        const others = scenes.filter((_, i) => i !== r.answer)
        expect(others.some((s) => s.animal === target.animal && s.relation !== target.relation && s.thing === target.thing)).toBe(true)
        expect(others.some((s) => s.animal !== target.animal && s.relation === target.relation && s.thing === target.thing)).toBe(true)
      }
    }
  })
})

describe('hints and labels', () => {
  it('sounds a word out letter by letter', () => {
    expect(soundOut({ text: 'fox', emoji: '🦊' })).toEqual(['f', 'o', 'ks'])
  })

  it('points at the position words when the position was wrong', () => {
    const s = SENTENCES.find((x) => x.relation === 'next to')!
    expect(sentenceHint(s, { kind: 'scene', animal: s.animal, relation: 'in', thing: s.thing })).toEqual([3, 4])
  })

  it('points at the animal when the animal was wrong', () => {
    const s = SENTENCES[0]
    expect(sentenceHint(s, { kind: 'scene', animal: 'dog', relation: s.relation, thing: s.thing })).toEqual([1])
  })

  it('labels cards for screen readers and tests', () => {
    expect(choiceLabel({ kind: 'picture', word: 'pig', emoji: '🐷' })).toBe('pig')
    expect(choiceLabel({ kind: 'scene', animal: 'cat', relation: 'in', thing: 'box' })).toBe('cat in box')
  })

  it('shuffle keeps every item', () => {
    expect(shuffle([1, 2, 3, 4], seededRng(1)).sort()).toEqual([1, 2, 3, 4])
  })
})
