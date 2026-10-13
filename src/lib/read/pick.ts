// src/lib/read/pick.ts
import { RELATIONS, type PhonemeId, type Picture, type ReadProgress, type Relation, type Sentence, type Word } from './types'
import { letterForItem, phonemeOf } from './content/letters'
import { PICTURES, namesOf, soundsLike } from './content/pictures'
import { WORDS, wordForItem } from './content/words'
import { ANIMALS, isContainer, sentenceForItem } from './content/sentences'
import { newestGroup, unlockedItems } from './groups'
import { isKnown } from './mastery'

export type Rng = () => number

export interface PictureChoice {
  kind: 'picture'
  word: string
  emoji: string
}

export interface SceneChoice {
  kind: 'scene'
  animal: string
  relation: Relation
  thing: string
}

export type Choice = PictureChoice | SceneChoice

interface RequestBase {
  itemId: string
  /** Three choices in display order. */
  choices: Choice[]
  /** Index of the right choice. */
  answer: number
}

export interface SoundRequest extends RequestBase {
  stage: 'sounds'
  letter: string
  phoneme: PhonemeId
}

export interface WordRequest extends RequestBase {
  stage: 'words'
  word: Word
}

export interface SentenceRequest extends RequestBase {
  stage: 'sentences'
  sentence: Sentence
}

export type ReadRequest = SoundRequest | WordRequest | SentenceRequest

export const ROUND_LENGTH = 5
/** Share of requests aimed at the newest group's not-yet-known items. */
const FRESH_SHARE = 0.7

function pickOne<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Round targets: mostly not-yet-known items from the newest group, some review, no repeats while possible. */
export function pickTargets(p: ReadProgress, rng: Rng, n = ROUND_LENGTH): string[] {
  const unlocked = unlockedItems(p)
  const fresh = newestGroup(p).filter((id) => !isKnown(p, id))
  const picked: string[] = []
  const notPicked = (ids: readonly string[]) => ids.filter((id) => !picked.includes(id))
  for (let i = 0; i < n; i++) {
    const preferred = notPicked(fresh.length > 0 && rng() < FRESH_SHARE ? fresh : unlocked)
    const rest = notPicked(unlocked)
    picked.push(pickOne(preferred.length > 0 ? preferred : rest.length > 0 ? rest : unlocked, rng))
  }
  return picked
}

function pictureChoice(item: { word: string; emoji: string }): PictureChoice {
  return { kind: 'picture', word: item.word, emoji: item.emoji }
}

function initialSound(picture: Picture): PhonemeId {
  return phonemeOf(picture.word[0])
}

/** Sounds that begin with another sound: /kw/ starts with /k/, so queen is no clear wrong answer for a /k/ request. */
const OVERLAPS: Partial<Record<PhonemeId, readonly PhonemeId[]>> = { k: ['kw'] }

function soundRequest(itemId: string, p: ReadProgress, rng: Rng): SoundRequest {
  const { letter, phoneme } = letterForItem(itemId)
  const filed = PICTURES.filter((pic) => pic.phoneme === phoneme)
  const spelled = filed.filter((pic) => pic.word.startsWith(letter))
  const own = spelled.length > 0 ? spelled : filed
  // Prefer a picture with one name: every name then carries the sound, so it is the clearest right
  // answer (cat over cup). Letters whose pictures all have another name (i, j) fall back to those.
  const plain = own.filter((pic) => namesOf(pic).length === 1)
  const target = pictureChoice(pickOne(plain.length > 0 ? plain : own, rng))
  // A wrong picture never sounds like the target under any name a child might use (its word
  // or an `aka`), is never filed under it, and never starts with a sound that begins with it
  // (/kw/ for /k/). Prefer sounds the child has met, and give the two wrong pictures different
  // first sounds.
  const overlapping = OVERLAPS[phoneme] ?? []
  const met = new Set(unlockedItems(p).map((id) => letterForItem(id).phoneme))
  const candidates = shuffle(
    PICTURES.filter(
      (pic) => pic.phoneme !== phoneme && !soundsLike(pic, phoneme) && !overlapping.includes(initialSound(pic)),
    ),
    rng,
  )
  const ordered = [
    ...candidates.filter((c) => met.has(initialSound(c))),
    ...candidates.filter((c) => !met.has(initialSound(c))),
  ]
  const first = ordered[0]
  const second = ordered.find((c) => initialSound(c) !== initialSound(first)) ?? ordered[1]
  const choices = shuffle<Choice>([target, pictureChoice(first), pictureChoice(second)], rng)
  return { stage: 'sounds', itemId, letter, phoneme, choices, answer: choices.indexOf(target) }
}

/** Letters in the same place (cat/cap share 2). */
function sharedPlaces(a: string, b: string): number {
  let n = 0
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) n++
  return n
}

function wordRequest(itemId: string, p: ReadProgress, rng: Rng): WordRequest {
  const word = wordForItem(itemId)
  const unlockedWords = unlockedItems(p)
    .map(wordForItem)
    .filter((w) => w.text !== word.text)
  const pool = unlockedWords.length >= 2 ? unlockedWords : WORDS.filter((w) => w.text !== word.text)
  // Look-alikes first, so the child has to read every letter. Shuffle first: ties break randomly (sort is stable).
  const ranked = shuffle(pool, rng).sort((a, b) => sharedPlaces(b.text, word.text) - sharedPlaces(a.text, word.text))
  // The best word with the same first letter always gets a place (cap for cat, not only hat and bat),
  // so the first letter alone never decides. With none unlocked, the best look-alike leads as before.
  const sameStart = ranked.find((w) => w.text[0] === word.text[0]) ?? ranked[0]
  const [d1, d2] = [sameStart, ...ranked.filter((w) => w !== sameStart)]
  const target = pictureChoice({ word: word.text, emoji: word.emoji })
  const choices = shuffle<Choice>(
    [target, pictureChoice({ word: d1.text, emoji: d1.emoji }), pictureChoice({ word: d2.text, emoji: d2.emoji })],
    rng,
  )
  return { stage: 'words', itemId, word, choices, answer: choices.indexOf(target) }
}

function sentenceRequest(itemId: string, rng: Rng): SentenceRequest {
  const sentence = sentenceForItem(itemId)
  const target: SceneChoice = { kind: 'scene', animal: sentence.animal, relation: sentence.relation, thing: sentence.thing }
  // "in" only makes sense for a container: never offer "in the bed" or "in the van" as a wrong scene.
  const places = RELATIONS.filter((r) => r !== sentence.relation && (r !== 'in' || isContainer(sentence.thing)))
  const otherPlace: SceneChoice = { ...target, relation: pickOne(places, rng) }
  const otherAnimal: SceneChoice = { ...target, animal: pickOne(ANIMALS.filter((a) => a !== sentence.animal), rng) }
  const choices = shuffle<Choice>([target, otherPlace, otherAnimal], rng)
  return { stage: 'sentences', itemId, sentence, choices, answer: choices.indexOf(target) }
}

/** A full round for a child: targets, three shuffled choices each, and the answer. */
export function pickRequests(p: ReadProgress, rng: Rng, n = ROUND_LENGTH): ReadRequest[] {
  return pickTargets(p, rng, n).map((itemId): ReadRequest => {
    switch (p.stage) {
      case 'sounds':
        return soundRequest(itemId, p, rng)
      case 'words':
        return wordRequest(itemId, p, rng)
      case 'sentences':
        return sentenceRequest(itemId, rng)
    }
  })
}

/** Phonemes to sound a word out, letter by letter. */
export function soundOut(word: Word): PhonemeId[] {
  return [...word.text].map(phonemeOf)
}

/** Word positions (see sentenceText) that a wrong scene got wrong: the position words, else the animal. */
export function sentenceHint(sentence: Sentence, wrong: SceneChoice): number[] {
  if (wrong.relation !== sentence.relation) return sentence.relation.split(' ').map((_, i) => 3 + i)
  return [1]
}

/** Accessible name for a choice card. */
export function choiceLabel(choice: Choice): string {
  return choice.kind === 'picture' ? choice.word : `${choice.animal} ${choice.relation} ${choice.thing}`
}
