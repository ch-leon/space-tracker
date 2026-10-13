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
import { groupsFor, unlockedItems } from './groups'
import { seededRng } from './seededRng'
import { phonemeOf } from './content/letters'
import { PICTURES, namesOf, soundsLike } from './content/pictures'
import { SENTENCES, isContainer } from './content/sentences'
import { wordForItem } from './content/words'
import { STAGES, type Picture, type ReadProgress } from './types'

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1)
/** More seeds for events that are rare in any one round (a particular wrong picture turning up). */
const MANY_SEEDS = Array.from({ length: 200 }, (_, i) => i + 1)

/** A round as long as the unlocked list: every unlocked item is asked once, so rare ones come up in every seed. */
const wholeStage = (p: ReadProgress, seed: number) => pickRequests(p, seededRng(seed), unlockedItems(p).length)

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
    // ...but never all of it: the 30% review must not silently disappear.
    expect(fromNewest / total).toBeLessThan(0.95)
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

  it('never offers a /kw/ picture (queen, question) as a wrong choice for c or k, since /kw/ starts with /k/', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 5, firstTry: {} }
    let checked = 0
    for (const seed of MANY_SEEDS) {
      for (const r of wholeStage(p, seed)) {
        if (r.stage !== 'sounds' || r.phoneme !== 'k') continue
        checked++
        const wrong = (r.choices as PictureChoice[]).filter((_, i) => i !== r.answer).map((c) => c.word)
        expect(wrong, r.letter).not.toContain('queen')
        expect(wrong, r.letter).not.toContain('question')
      }
    }
    expect(checked).toBe(2 * MANY_SEEDS.length) // c and k, once per seed
  })

  it('prefers a right answer with a single name, so every name a child might use carries the sound', () => {
    const p: ReadProgress = { stage: 'sounds', unlocked: 5, firstTry: {} }
    const hasOneName = (pic: Picture) => namesOf(pic).length === 1
    for (const seed of SEEDS) {
      for (const r of wholeStage(p, seed)) {
        if (r.stage !== 'sounds') throw new Error('expected a letter request')
        // The letter's own pictures: spelled with it (x: containing it, so all the /ks/ ones).
        const own = PICTURES.filter(
          (pic) => pic.phoneme === r.phoneme && (r.letter === 'x' || pic.word.startsWith(r.letter)),
        )
        const answer = PICTURES.find((pic) => pic.word === (r.choices[r.answer] as PictureChoice).word)!
        expect(own, r.letter).toContain(answer)
        // Letters whose pictures all have another name (i, j) fall back to those pictures.
        if (own.some(hasOneName)) expect(namesOf(answer), `${r.letter}: ${answer.word}`).toHaveLength(1)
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

  it('always offers a word with the same first letter when one is unlocked, so the first letter alone is not enough', () => {
    const p: ReadProgress = { stage: 'words', unlocked: 3, firstTry: {} }
    const unlocked = unlockedItems(p).map((id) => wordForItem(id).text)
    let checked = 0
    for (const seed of SEEDS) {
      for (const r of pickRequests(p, seededRng(seed))) {
        if (r.stage !== 'words') throw new Error('expected a word request')
        const start = r.word.text[0]
        if (!unlocked.some((w) => w !== r.word.text && w[0] === start)) continue
        checked++
        const wrong = (r.choices as PictureChoice[]).filter((_, i) => i !== r.answer).map((c) => c.word)
        expect(
          wrong.some((w) => w[0] === start),
          `${r.word.text} vs ${wrong.join(', ')}`,
        ).toBe(true)
      }
    }
    expect(checked).toBeGreaterThan(0)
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

  it("never shows 'in' for a thing an animal can't be in (bed, hat, bus, van)", () => {
    const p: ReadProgress = { stage: 'sentences', unlocked: 3, firstTry: {} }
    let askedAboutNonContainer = 0
    for (const seed of SEEDS) {
      for (const r of wholeStage(p, seed)) {
        if (r.stage !== 'sentences') throw new Error('expected a sentence request')
        if (!isContainer(r.sentence.thing)) askedAboutNonContainer++
        for (const scene of r.choices as SceneChoice[]) {
          if (scene.relation === 'in') expect(isContainer(scene.thing), choiceLabel(scene)).toBe(true)
        }
      }
    }
    expect(askedAboutNonContainer).toBeGreaterThan(0)
  })
})

describe('determinism', () => {
  it('builds the same round from the same seed, in every stage', () => {
    for (const stage of STAGES) {
      const p = placeAt(NEW_PROGRESS, stage)
      for (const seed of SEEDS) expect(pickRequests(p, seededRng(seed))).toEqual(pickRequests(p, seededRng(seed)))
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
