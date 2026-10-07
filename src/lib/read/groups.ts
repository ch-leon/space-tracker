// src/lib/read/groups.ts
import type { ReadProgress, Stage, Word } from './types'
import { GROUP_SIZE, LETTER_ORDER, letterItemId } from './content/letters'
import { WORDS, wordItemId } from './content/words'
import { SENTENCES, sentenceItemId } from './content/sentences'

const SENTENCE_GROUP_SIZE = 6

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

/** 0-based letter group of each letter. */
const LETTER_GROUP = new Map(LETTER_ORDER.map((l, i) => [l.letter, Math.floor(i / GROUP_SIZE)]))

/** The letter group (0-based) that completes this word's letters. */
export function wordGroupIndex(word: Word): number {
  return Math.max(
    ...[...word.text].map((ch) => {
      const group = LETTER_GROUP.get(ch)
      if (group === undefined) throw new Error(`"${word.text}" uses untaught letter "${ch}"`)
      return group
    }),
  )
}

const LETTER_GROUPS = chunk(LETTER_ORDER.map((l) => letterItemId(l.letter)), GROUP_SIZE)

const WORD_GROUPS = (() => {
  const groups: string[][] = LETTER_GROUPS.map(() => [])
  for (const w of WORDS) groups[wordGroupIndex(w)].push(wordItemId(w.text))
  return groups.filter((g) => g.length > 0)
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

/** Everything the child can be asked right now. */
export function unlockedItems(p: ReadProgress): string[] {
  return groupsFor(p.stage).slice(0, p.unlocked).flat()
}

/** The newest unlocked group — where new learning happens. */
export function newestGroup(p: ReadProgress): readonly string[] {
  const groups = groupsFor(p.stage)
  return groups[Math.min(Math.max(p.unlocked, 1), groups.length) - 1]
}

export function stageTotal(stage: Stage): number {
  return groupsFor(stage).flat().length
}
