// src/lib/read/groups.ts
import type { ReadProgress, Stage, Word } from './types'
import { GROUP_SIZE, LETTER_ORDER, letterItemId } from './content/letters'
import { WORDS, wordItemId } from './content/words'
import { SENTENCES, sentenceItemId } from './content/sentences'

/** Words and sentences unlock at most this many at a time, like letters. */
const WORD_GROUP_SIZE = 6
const SENTENCE_GROUP_SIZE = 6

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** The fewest chunks of at most `max`, sizes as equal as possible, in order (27 → 6 6 5 5 5). */
function chunkEvenly<T>(items: readonly T[], max: number): T[][] {
  const count = Math.ceil(items.length / max)
  const out: T[][] = []
  let start = 0
  for (let i = 0; i < count; i++) {
    const size = Math.floor(items.length / count) + (i < items.length % count ? 1 : 0)
    out.push(items.slice(start, start + size))
    start += size
  }
  return out
}

/** 0-based letter group of each letter. */
const LETTER_GROUP = new Map(LETTER_ORDER.map((l, i) => [l.letter, Math.floor(i / GROUP_SIZE)]))

/** The letter group (0-based) that completes this word's letters. */
export function letterGroupOf(word: Word): number {
  return Math.max(
    ...[...word.text].map((ch) => {
      const group = LETTER_GROUP.get(ch)
      if (group === undefined) throw new Error(`"${word.text}" uses untaught letter "${ch}"`)
      return group
    }),
  )
}

const LETTER_GROUPS = chunk(LETTER_ORDER.map((l) => letterItemId(l.letter)), GROUP_SIZE)

/**
 * Words in step with letters: grouped by the letter group that completes them, then each
 * block split into near-equal chunks of at most 6, in list order. A word never unlocks
 * before its letters' group, and no step is bigger than a letter step.
 */
const WORD_GROUPS = (() => {
  const blocks: string[][] = LETTER_GROUPS.map(() => [])
  for (const w of WORDS) blocks[letterGroupOf(w)].push(wordItemId(w.text))
  return blocks.flatMap((block) => chunkEvenly(block, WORD_GROUP_SIZE))
})()

const SENTENCE_GROUPS = chunk(SENTENCES.map(sentenceItemId), SENTENCE_GROUP_SIZE)

/** Item ids for a stage, grouped in unlock order. */
export function groupsFor(stage: Stage): readonly (readonly string[])[] {
  switch (stage) {
    case 'sounds':
      return LETTER_GROUPS
    case 'words':
      return WORD_GROUPS
    case 'sentences':
      return SENTENCE_GROUPS
  }
}

/** Groups unlocked, kept within 1..all: saved progress can be stale or hand-edited. */
function unlockedCount(p: ReadProgress): number {
  const total = groupsFor(p.stage).length
  return Number.isInteger(p.unlocked) ? Math.min(Math.max(p.unlocked, 1), total) : 1
}

/** Everything the child can be asked right now. */
export function unlockedItems(p: ReadProgress): string[] {
  return groupsFor(p.stage).slice(0, unlockedCount(p)).flat()
}

/** The newest unlocked group — where new learning happens. */
export function newestGroup(p: ReadProgress): readonly string[] {
  return groupsFor(p.stage)[unlockedCount(p) - 1]
}

export function stageTotal(stage: Stage): number {
  return groupsFor(stage).flat().length
}
