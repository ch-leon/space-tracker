// src/lib/read/types.ts
// Read & Feed domain types. Spec: docs/superpowers/specs/2026-10-07-read-and-feed-design.md

export type Stage = 'sounds' | 'words' | 'sentences'
export const STAGES: readonly Stage[] = ['sounds', 'words', 'sentences']

/** A phoneme id. Also the clip filename: public/sounds/phonics/<id>.mp3 */
export type PhonemeId =
  | 's' | 'a' | 't' | 'p' | 'i' | 'n'
  | 'm' | 'd' | 'g' | 'o' | 'k'
  | 'e' | 'u' | 'r' | 'h' | 'b' | 'f'
  | 'l' | 'j' | 'v' | 'w' | 'ks' | 'y'
  | 'z' | 'kw'

/** One letter in teaching order and the sound it makes. */
export interface LetterSound {
  letter: string
  phoneme: PhonemeId
}

/** Letter-stage picture: any word, filed under one phoneme. */
export interface Picture {
  word: string
  emoji: string
  phoneme: PhonemeId
  /** Other names a child might use for the picture; none of them may make it a second right answer. */
  aka?: readonly string[]
}

/** Blending-stage word: decodable with single-letter sounds. */
export interface Word {
  text: string
  emoji: string
}

export type Relation = 'in' | 'on' | 'under' | 'next to'
export const RELATIONS: readonly Relation[] = ['in', 'on', 'under', 'next to']

/** Sentence-stage item: "<article> <animal> is <relation> <article> <thing>". */
export interface Sentence {
  id: string
  article: 'the' | 'a'
  animal: string
  relation: Relation
  thing: string
}

/** Per-child progress, persisted under st_read_progress. */
export interface ReadProgress {
  stage: Stage
  /** Groups unlocked in the current stage, ≥ 1. */
  unlocked: number
  /** itemId → ids of rounds where the item was right on the first try (max 3 kept). */
  firstTry: Record<string, string[]>
}

/** One finished request in a round. */
export interface RequestResult {
  itemId: string
  firstTry: boolean
}
