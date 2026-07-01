import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { FamilyProvider, useFamily } from './FamilyContext'
import type { Activity } from '../types'

const wrapper = ({ children }: { children: ReactNode }) => <FamilyProvider>{children}</FamilyProvider>
const setup = () => renderHook(() => useFamily(), { wrapper })

beforeEach(() => localStorage.clear())

describe('FamilyContext', () => {
  it('seeds a demo family on first run', () => {
    const { result } = setup()
    expect(result.current.children.length).toBeGreaterThanOrEqual(3)
    expect(result.current.activities.length).toBeGreaterThan(0)
  })

  it('adds a child', () => {
    const { result } = setup()
    const before = result.current.children.length
    act(() => {
      result.current.addChild({ name: 'Kit', avatar: 'x', color: '#000' })
    })
    expect(result.current.children.length).toBe(before + 1)
    expect(result.current.children.at(-1)?.name).toBe('Kit')
  })

  it('toggles completion on and off and reports isComplete', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    const child = a.assignees[0]
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(false)
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(true)
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-01')).toBe(false)
  })

  it('completion is scoped to the specific date', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    const child = a.assignees[0]
    act(() => result.current.toggleCompletion(a.id, child, '2026-07-01'))
    expect(result.current.isComplete(a.id, child, '2026-07-02')).toBe(false)
  })

  it('deleteActivity removes the activity and its completions', () => {
    const { result } = setup()
    const a = result.current.activities[0]
    act(() => result.current.toggleCompletion(a.id, a.assignees[0], '2026-07-01'))
    act(() => result.current.deleteActivity(a.id))
    expect(result.current.activities.some((x) => x.id === a.id)).toBe(false)
    expect(result.current.completions.some((c) => c.activityId === a.id)).toBe(false)
  })

  it('removeChild strips assignments/completions but never removes the last child', () => {
    const { result } = setup()
    const first = result.current.children[0].id
    act(() => result.current.toggleCompletion(result.current.activities[0].id, first, '2026-07-01'))
    act(() => result.current.removeChild(first))
    expect(result.current.children.some((c) => c.id === first)).toBe(false)
    expect(result.current.completions.some((c) => c.childId === first)).toBe(false)
    expect(result.current.activities.every((a) => !a.assignees.includes(first))).toBe(true)

    // drain to one, then the last removal must be a TRUE no-op (not a partial data wipe)
    act(() => {
      for (const c of [...result.current.children].slice(1)) result.current.removeChild(c.id)
    })
    expect(result.current.children.length).toBe(1)
    const lastId = result.current.children[0].id
    const act0 = result.current.activities[0]
    act(() => {
      result.current.saveActivity({ ...act0, assignees: [lastId] })
      result.current.toggleCompletion(act0.id, lastId, '2026-07-05')
    })
    act(() => result.current.removeChild(lastId))
    expect(result.current.children.length).toBe(1)
    // refused removal must NOT destroy the surviving child's data
    expect(result.current.isComplete(act0.id, lastId, '2026-07-05')).toBe(true)
    expect(result.current.activities.find((a) => a.id === act0.id)?.assignees).toContain(lastId)
  })

  it('saveActivity upserts and prunes completions of dropped assignees', () => {
    const { result } = setup()
    const created: Activity = {
      id: 'new_1',
      type: 'TASK',
      title: 'Water Plants',
      icon: '🪴',
      timeBlock: 'AFTERNOON',
      days: ['Mon'],
      stars: 5,
      assignees: [result.current.children[0].id, result.current.children[1].id],
    }
    act(() => result.current.saveActivity(created))
    expect(result.current.activities.some((a) => a.id === 'new_1')).toBe(true)

    act(() => {
      result.current.toggleCompletion('new_1', result.current.children[1].id, '2026-07-01')
      result.current.saveActivity({ ...created, assignees: [result.current.children[0].id] })
    })
    // child[1] dropped from assignees → their completion pruned
    expect(result.current.completions.some((c) => c.activityId === 'new_1')).toBe(false)
  })
})
