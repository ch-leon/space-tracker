// src/lib/read/mastery.test.ts
import { describe, expect, it } from 'vitest'
import { KNOWN_AFTER, NEW_PROGRESS, advance, isKnown, knownCount, placeAt, recordRound } from './mastery'
import { groupsFor } from './groups'
import type { ReadProgress } from './types'

const right = (itemId: string) => ({ itemId, firstTry: true })
const wrong = (itemId: string) => ({ itemId, firstTry: false })

/** Progress in which every item in `ids` is already known. */
function knowing(base: ReadProgress, ids: readonly string[]): ReadProgress {
  const firstTry = { ...base.firstTry }
  for (const id of ids) firstTry[id] = ['r1', 'r2', 'r3']
  return { ...base, firstTry }
}

describe('mastery', () => {
  it('knows an item after 3 different rounds right on the first try', () => {
    let p = NEW_PROGRESS
    p = recordRound(p, [right('letter-s')], 'r1')
    p = recordRound(p, [right('letter-s')], 'r2')
    expect(isKnown(p, 'letter-s')).toBe(false)
    p = recordRound(p, [right('letter-s')], 'r3')
    expect(isKnown(p, 'letter-s')).toBe(true)
    expect(p.firstTry['letter-s']).toHaveLength(KNOWN_AFTER)
  })

  it('keeps at most 3 rounds per item', () => {
    let p = NEW_PROGRESS
    for (const r of ['r1', 'r2', 'r3', 'r4']) p = recordRound(p, [right('letter-s')], r)
    expect(p.firstTry['letter-s']).toEqual(['r1', 'r2', 'r3'])
  })

  it('counts a round once per item, and never a wrong first try', () => {
    let p = recordRound(NEW_PROGRESS, [right('letter-s'), right('letter-s')], 'r1')
    p = recordRound(p, [wrong('letter-s')], 'r2')
    expect(p.firstTry['letter-s']).toEqual(['r1'])
  })

  it('unlocks the next group once 5 of 6 are known', () => {
    const [first] = groupsFor('sounds')
    expect(advance(knowing(NEW_PROGRESS, first.slice(0, 4))).unlocked).toBe(1)
    expect(advance(knowing(NEW_PROGRESS, first.slice(0, 5))).unlocked).toBe(2)
  })

  it('moves to the next stage after the last group, starting at group 1', () => {
    const p = advance(knowing(NEW_PROGRESS, groupsFor('sounds').flat()))
    expect(p.stage).toBe('words')
    expect(p.unlocked).toBe(1)
  })

  it('stays on sentences at the ceiling', () => {
    const p = knowing(placeAt(NEW_PROGRESS, 'sentences'), groupsFor('sentences').flat())
    expect(advance(p)).toMatchObject({ stage: 'sentences', unlocked: 3 })
  })

  it('placement starts the stage at group 1 and keeps the history', () => {
    const p = placeAt(recordRound(NEW_PROGRESS, [right('letter-s')], 'r1'), 'words')
    expect(p).toMatchObject({ stage: 'words', unlocked: 1 })
    expect(p.firstTry['letter-s']).toEqual(['r1'])
  })

  it('counts known items for the parent view', () => {
    const p = knowing(NEW_PROGRESS, ['letter-s', 'letter-a', 'word-cat'])
    expect(knownCount(p)).toBe(2)
    expect(knownCount(p, 'words')).toBe(1)
  })
})
