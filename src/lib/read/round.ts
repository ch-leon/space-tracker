// src/lib/read/round.ts
import type { ReadRequest } from './pick'
import type { RequestResult } from './types'

export type Phase = 'asking' | 'right' | 'wrong' | 'done'

export interface RoundState {
  requests: readonly ReadRequest[]
  index: number
  /** Choices greyed out on the current request. */
  disabled: readonly number[]
  wrongTaps: number
  results: readonly RequestResult[]
  phase: Phase
  /** The choice just tapped (drives the gobble / spit animations). */
  tapped: number | null
}

export type RoundEvent = { type: 'tap'; choice: number } | { type: 'feedbackDone' }

export function startRound(requests: readonly ReadRequest[]): RoundState {
  // An empty round has nothing to ask: it starts done, so no one reads a request that isn't there.
  const phase: Phase = requests.length === 0 ? 'done' : 'asking'
  return { requests, index: 0, disabled: [], wrongTaps: 0, results: [], phase, tapped: null }
}

export function currentRequest(s: RoundState): ReadRequest {
  return s.requests[s.index]
}

export function roundReducer(s: RoundState, e: RoundEvent): RoundState {
  switch (e.type) {
    case 'tap': {
      if (s.phase !== 'asking' || s.disabled.includes(e.choice)) return s
      const request = currentRequest(s)
      // Only a whole number that is one of this request's choices counts as a tap.
      if (!Number.isInteger(e.choice) || e.choice < 0 || e.choice >= request.choices.length) return s
      if (e.choice === request.answer) return { ...s, phase: 'right', tapped: e.choice }
      return { ...s, phase: 'wrong', tapped: e.choice, wrongTaps: s.wrongTaps + 1, disabled: [...s.disabled, e.choice] }
    }
    case 'feedbackDone': {
      if (s.phase === 'wrong') return { ...s, phase: 'asking', tapped: null }
      if (s.phase !== 'right') return s
      const results = [...s.results, { itemId: currentRequest(s).itemId, firstTry: s.wrongTaps === 0 }]
      if (s.index + 1 >= s.requests.length) return { ...s, results, phase: 'done', tapped: null }
      return { ...s, results, index: s.index + 1, disabled: [], wrongTaps: 0, phase: 'asking', tapped: null }
    }
  }
}
