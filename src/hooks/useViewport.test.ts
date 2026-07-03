import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useViewport } from './useViewport'

function setWidth(width: number) {
  // Wrapped in act() unconditionally: a previously-mounted hook from an earlier
  // test may still be listening for 'resize' when afterEach restores the width.
  act(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: width })
    window.dispatchEvent(new Event('resize'))
  })
}

const originalWidth = window.innerWidth
afterEach(() => setWidth(originalWidth))

describe('useViewport', () => {
  it('classifies a phone width', () => {
    setWidth(400)
    const { result } = renderHook(() => useViewport())
    expect(result.current).toMatchObject({ phone: true, rail: false, narrow: true })
  })

  it('classifies a tablet/rail width', () => {
    setWidth(768)
    const { result } = renderHook(() => useViewport())
    expect(result.current).toMatchObject({ phone: false, rail: true, narrow: true })
  })

  it('classifies a wide desktop width', () => {
    setWidth(1200)
    const { result } = renderHook(() => useViewport())
    expect(result.current).toMatchObject({ phone: false, rail: true, narrow: false })
  })

  it('updates on window resize', () => {
    setWidth(1200)
    const { result } = renderHook(() => useViewport())
    expect(result.current.phone).toBe(false)
    setWidth(320)
    expect(result.current.phone).toBe(true)
  })
})
