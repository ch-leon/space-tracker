// src/hooks/useReadProgress.test.tsx
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useReadProgress } from './useReadProgress'

beforeEach(() => {
  localStorage.clear()
})

describe('useReadProgress', () => {
  it('starts a new child on letter sounds, group 1', () => {
    const { result } = renderHook(() => useReadProgress())
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: {} })
  })

  it('saves a round per child and persists it', () => {
    const { result } = renderHook(() => useReadProgress())
    act(() => result.current.saveRound('kidA', [{ itemId: 'letter-s', firstTry: true }], 'r1'))
    expect(result.current.progressFor('kidA').firstTry['letter-s']).toEqual(['r1'])
    expect(result.current.progressFor('kidB').firstTry).toEqual({})
    expect(JSON.parse(localStorage.getItem('st_read_progress')!).kidA.firstTry['letter-s']).toEqual(['r1'])
  })

  it('lets a parent place a child on a stage', () => {
    const { result } = renderHook(() => useReadProgress())
    act(() => result.current.setStage('kidA', 'sentences'))
    expect(result.current.progressFor('kidA')).toMatchObject({ stage: 'sentences', unlocked: 1 })
  })

  it('makes corrupt or newer-version saved progress usable', () => {
    localStorage.setItem(
      'st_read_progress',
      JSON.stringify({
        kidA: { stage: 'digraphs', unlocked: 4, firstTry: { 'letter-s': ['r1'] } }, // a stage this version lacks
        kidB: { stage: 'words', unlocked: 2, firstTry: 'oops' },
        kidC: { stage: 'sentences', unlocked: 2 }, // no history at all
        kidD: 'garbage',
        kidE: { stage: 'words', unlocked: 'two', firstTry: { 'word-cat': 3, 'word-pig': ['r1'] } },
      }),
    )
    const { result } = renderHook(() => useReadProgress())
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: { 'letter-s': ['r1'] } })
    expect(result.current.progressFor('kidB')).toEqual({ stage: 'words', unlocked: 2, firstTry: {} })
    expect(result.current.progressFor('kidC')).toEqual({ stage: 'sentences', unlocked: 2, firstTry: {} })
    expect(result.current.progressFor('kidD')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: {} })
    // A broken history entry is dropped, the rest kept; an unlocked count that isn't a number restarts at 1.
    expect(result.current.progressFor('kidE')).toEqual({ stage: 'words', unlocked: 1, firstTry: { 'word-pig': ['r1'] } })
  })

  it('records rounds and placements on top of the usable version', () => {
    localStorage.setItem('st_read_progress', JSON.stringify({ kidA: { stage: 'digraphs', firstTry: { 'letter-s': 5 } } }))
    const { result } = renderHook(() => useReadProgress())
    act(() => result.current.saveRound('kidA', [{ itemId: 'letter-s', firstTry: true }], 'r1'))
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: { 'letter-s': ['r1'] } })
    act(() => result.current.setStage('kidA', 'words'))
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'words', unlocked: 1, firstTry: { 'letter-s': ['r1'] } })
  })

  it('treats a store that holds something else as no progress yet', () => {
    localStorage.setItem('st_read_progress', 'null')
    const { result } = renderHook(() => useReadProgress())
    expect(result.current.progressFor('kidA')).toEqual({ stage: 'sounds', unlocked: 1, firstTry: {} })
    act(() => result.current.saveRound('kidA', [{ itemId: 'letter-s', firstTry: true }], 'r1'))
    expect(result.current.progressFor('kidA').firstTry).toEqual({ 'letter-s': ['r1'] })
  })
})
