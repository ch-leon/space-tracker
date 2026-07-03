import { describe, expect, it } from 'vitest'
import { toggleCompletionIn } from './completions'
import type { Completion } from '../types'

describe('toggleCompletionIn', () => {
  it('adds a completion when absent', () => {
    const result = toggleCompletionIn([], 'a1', 'c1', '2026-07-01')
    expect(result).toEqual([{ activityId: 'a1', childId: 'c1', date: '2026-07-01' }])
  })

  it('removes a completion when present', () => {
    const existing: Completion[] = [{ activityId: 'a1', childId: 'c1', date: '2026-07-01' }]
    expect(toggleCompletionIn(existing, 'a1', 'c1', '2026-07-01')).toEqual([])
  })

  it('does not mutate the input array', () => {
    const existing: Completion[] = []
    const result = toggleCompletionIn(existing, 'a1', 'c1', '2026-07-01')
    expect(existing).toEqual([])
    expect(result).not.toBe(existing)
  })

  it('is scoped to the exact (activity, child, date) triple', () => {
    const existing: Completion[] = [{ activityId: 'a1', childId: 'c1', date: '2026-07-01' }]
    expect(toggleCompletionIn(existing, 'a1', 'c1', '2026-07-02')).toHaveLength(2)
    expect(toggleCompletionIn(existing, 'a1', 'c2', '2026-07-01')).toHaveLength(2)
    expect(toggleCompletionIn(existing, 'a2', 'c1', '2026-07-01')).toHaveLength(2)
  })
})
