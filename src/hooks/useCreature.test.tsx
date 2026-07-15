import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCreature } from './useCreature'
import { DECAY_HOURS } from '../lib/creature'

describe('useCreature', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-15T08:00:00.000Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('has no creature for a child before adoption', () => {
    const { result } = renderHook(() => useCreature())
    expect(result.current.creatureFor('c1')).toBeUndefined()
  })

  it('adopt creates a named creature for the child and persists it', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')
    expect(creature).toMatchObject({ childId: 'c1', speciesKey: 'ember', name: 'Blaze' })
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('adopt refuses a second creature for the same child (v1 rule)', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
      result.current.adopt('c1', 'splash', 'Drip')
    })
    expect(result.current.creatureFor('c1')!.name).toBe('Blaze')
    expect(JSON.parse(localStorage.getItem('st_creatures')!)).toHaveLength(1)
  })

  it('stats start full and decay as time passes', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    expect(result.current.statsFor(creature).hunger).toBe(100)
    act(() => {
      vi.advanceTimersByTime((DECAY_HOURS.hunger / 2) * 3_600_000)
    })
    expect(result.current.statsFor(creature).hunger).toBeCloseTo(50, 0)
  })

  it('logCare restores the matching stat to full', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      vi.advanceTimersByTime(12 * 3_600_000)
    })
    expect(result.current.statsFor(creature).hunger).toBeLessThan(100)
    act(() => {
      result.current.logCare(creature.id, 'feed')
    })
    expect(result.current.statsFor(creature).hunger).toBe(100)
    expect(JSON.parse(localStorage.getItem('st_creature_care')!)).toHaveLength(1)
  })
})
