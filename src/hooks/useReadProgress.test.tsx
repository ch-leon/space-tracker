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
})
