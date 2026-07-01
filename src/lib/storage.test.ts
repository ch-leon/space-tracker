import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { usePersistentState } from './storage'

beforeEach(() => localStorage.clear())

describe('usePersistentState', () => {
  it('uses the initial value then persists updates', () => {
    const { result } = renderHook(() => usePersistentState('k', 5))
    expect(result.current[0]).toBe(5)
    act(() => result.current[1](10))
    expect(result.current[0]).toBe(10)
    expect(JSON.parse(localStorage.getItem('k')!)).toBe(10)
  })

  it('reads an existing value from storage over the initial', () => {
    localStorage.setItem('k2', JSON.stringify('stored'))
    const { result } = renderHook(() => usePersistentState('k2', 'default'))
    expect(result.current[0]).toBe('stored')
  })

  it('supports a lazy initial', () => {
    const { result } = renderHook(() => usePersistentState('k3', () => 42))
    expect(result.current[0]).toBe(42)
  })

  it('falls back to initial on corrupt storage', () => {
    localStorage.setItem('k4', '{not json')
    const { result } = renderHook(() => usePersistentState('k4', 'safe'))
    expect(result.current[0]).toBe('safe')
  })
})
