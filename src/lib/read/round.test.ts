// src/lib/read/round.test.ts
import { describe, expect, it } from 'vitest'
import { currentRequest, roundReducer, startRound, type RoundEvent, type RoundState } from './round'
import type { ReadRequest } from './pick'

function req(itemId: string, answer = 0): ReadRequest {
  return {
    stage: 'words',
    itemId,
    word: { text: itemId, emoji: '❓' },
    answer,
    choices: [0, 1, 2].map((i) => ({ kind: 'picture' as const, word: `${itemId}${i}`, emoji: String(i) })),
  }
}

const run = (s: RoundState, ...events: RoundEvent[]) => events.reduce(roundReducer, s)
const tap = (choice: number): RoundEvent => ({ type: 'tap', choice })
const done: RoundEvent = { type: 'feedbackDone' }

describe('round', () => {
  it('a right tap, then feedback, moves on and records a first-try win', () => {
    const s = run(startRound([req('a'), req('b')]), tap(0))
    expect(s.phase).toBe('right')
    const next = roundReducer(s, done)
    expect(next.index).toBe(1)
    expect(next.results).toEqual([{ itemId: 'a', firstTry: true }])
    expect(currentRequest(next).itemId).toBe('b')
  })

  it('a wrong tap greys the choice out, and the request is no longer first-try', () => {
    let s = run(startRound([req('a')]), tap(1))
    expect(s).toMatchObject({ phase: 'wrong', disabled: [1], wrongTaps: 1, tapped: 1 })
    s = run(s, done, tap(0), done)
    expect(s.results).toEqual([{ itemId: 'a', firstTry: false }])
  })

  it('after two wrong taps only the right choice is left', () => {
    const s = run(startRound([req('a')]), tap(1), done, tap(2), done)
    expect([0, 1, 2].filter((i) => !s.disabled.includes(i))).toEqual([0])
    expect(s.phase).toBe('asking')
  })

  it('ignores taps during feedback and on greyed-out choices', () => {
    let s = run(startRound([req('a')]), tap(1))
    expect(roundReducer(s, tap(0))).toBe(s) // feedback still playing
    s = roundReducer(s, done)
    expect(roundReducer(s, tap(1))).toBe(s) // greyed out
  })

  it('finishes after the last request', () => {
    const s = run(startRound([req('a'), req('b')]), tap(0), done, tap(0), done)
    expect(s.phase).toBe('done')
    expect(s.results).toHaveLength(2)
    expect(roundReducer(s, tap(0))).toBe(s)
  })

  it('starts each request fresh: nothing greyed out or counted carries over', () => {
    const s = run(startRound([req('a'), req('b')]), tap(1), done, tap(0), done)
    expect(s).toMatchObject({ index: 1, disabled: [], wrongTaps: 0 })
    expect(run(s, tap(0), done).results).toEqual([
      { itemId: 'a', firstTry: false },
      { itemId: 'b', firstTry: true },
    ])
  })

  it('ignores a tap that is not a whole number within the current choices', () => {
    const s = startRound([req('a')])
    for (const choice of [-1, 3, 0.5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(roundReducer(s, tap(choice)), String(choice)).toBe(s)
    }
  })

  it('starts an empty round already done, so there is no request to read', () => {
    const s = startRound([])
    expect(s).toMatchObject({ phase: 'done', index: 0, results: [] })
    expect(roundReducer(s, tap(0))).toBe(s)
    expect(roundReducer(s, done)).toBe(s)
  })
})
