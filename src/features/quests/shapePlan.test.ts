import { describe, expect, it } from 'vitest'
import { getPanelShape } from './shapePlan'
import type { Activity } from '../../types'

const activity = (over: Partial<Activity> = {}): Activity => ({
  id: 'a1',
  type: 'TASK',
  title: 'Task',
  icon: '⭐',
  timeBlock: 'MORNING',
  days: ['Mon'],
  stars: 10,
  assignees: ['c1'],
  ...over,
})

describe('getPanelShape', () => {
  it('is deterministic for the same activity', () => {
    const a = activity({ id: 'stable-id' })
    expect(getPanelShape(a, false)).toBe(getPanelShape(a, false))
  })

  it('gives the last bedtime task of the day the hero shape, regardless of hash', () => {
    // Even an id whose hash would otherwise land on "standard" gets promoted to hero.
    const a = activity({ id: 'anything', type: 'TASK' })
    expect(getPanelShape(a, true)).toBe('hero')
  })

  it('gives events the tall "meanwhile…" shape (unless they are the day’s hero slot)', () => {
    const e = activity({ id: 'event-1', type: 'EVENT', stars: undefined })
    expect(getPanelShape(e, false)).toBe('tall')
  })

  it('never hand-tunes by a specific known id — arbitrary ids all resolve to a valid shape', () => {
    const shapes = new Set<string>()
    for (let i = 0; i < 200; i++) {
      shapes.add(getPanelShape(activity({ id: `user-created-${i}` }), false))
    }
    for (const s of shapes) expect(['standard', 'wide', 'tall', 'hero']).toContain(s)
    // With 200 arbitrary ids we should see some variety (not just one shape), proving
    // the mosaic isn't monotonous for a real, unplanned board.
    expect(shapes.size).toBeGreaterThan(1)
  })
})
