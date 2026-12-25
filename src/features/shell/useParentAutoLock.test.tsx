import { act, fireEvent, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppSettingsProvider, useAppSettings } from '../../contexts/AppSettingsContext'
import { PARENT_IDLE_MS, useParentAutoLock } from './useParentAutoLock'

const wrapper = ({ children }: { children: ReactNode }) => <AppSettingsProvider>{children}</AppSettingsProvider>

function unlocked() {
  const view = renderHook(
    () => {
      useParentAutoLock()
      return useAppSettings()
    },
    { wrapper },
  )
  act(() => void view.result.current.enterParentMode('1234'))
  return view.result
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('useParentAutoLock', () => {
  it('leaves parent mode after five quiet minutes', () => {
    const settings = unlocked()
    act(() => void vi.advanceTimersByTime(PARENT_IDLE_MS - 10_000))
    expect(settings.current.parentMode).toBe(true)
    act(() => void vi.advanceTimersByTime(10_000))
    expect(settings.current.parentMode).toBe(false)
  })

  it('stays unlocked while the parent keeps tapping', () => {
    const settings = unlocked()
    for (let i = 0; i < 3; i++) {
      act(() => void vi.advanceTimersByTime(PARENT_IDLE_MS - 10_000))
      act(() => void fireEvent.pointerDown(window))
    }
    expect(settings.current.parentMode).toBe(true)
  })

  it('locks on the first tap after the iPad slept, instead of counting that tap as activity', () => {
    const settings = unlocked()
    vi.setSystemTime(Date.now() + PARENT_IDLE_MS) // clock moved, timers did not
    act(() => void fireEvent.pointerDown(window))
    expect(settings.current.parentMode).toBe(false)
  })
})
