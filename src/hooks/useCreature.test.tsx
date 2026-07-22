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

  it('depart appends an adventure with the destination duration and a seed', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves', 2)
    })
    const log = JSON.parse(localStorage.getItem('st_creature_adventures')!)
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ creatureId: creature.id, destinationKey: 'crystal-caves', durationHours: 2 })
    expect(log[0].seed).toBeTruthy()
    expect(result.current.activeTripFor(creature)).toBeDefined()
  })

  it('depart is a no-op while a trip is in flight', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves', 2)
      result.current.depart(creature.id, 'comet-fields', 4)
    })
    expect(JSON.parse(localStorage.getItem('st_creature_adventures')!)).toHaveLength(1)
  })

  it('stats freeze while the creature is away', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves', 2) // 2h trip
    })
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000) // whole trip elapses
    })
    expect(result.current.statsFor(creature).hunger).toBe(100)
  })

  it('a finished trip surfaces as a pending postcard until marked seen', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves', 2)
    })
    expect(result.current.pendingPostcardFor(creature)).toBeUndefined() // still away
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000 + 60_000)
    })
    const pending = result.current.pendingPostcardFor(creature)
    expect(pending).toBeDefined()
    act(() => {
      result.current.markPostcardSeen(pending!.id)
    })
    expect(result.current.pendingPostcardFor(creature)).toBeUndefined()
  })
})
