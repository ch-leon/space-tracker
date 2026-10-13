// src/lib/cafe/unlocks.test.ts
import { describe, expect, it } from 'vitest'
import { isUnlocked, unlockAfterShift, newlyUnlocked, type UnlockRecord } from './unlocks'

describe('unlocks', () => {
  it('match is always open; recipe and checkout start locked', () => {
    const rec: UnlockRecord = {}
    expect(isUnlocked(rec, 'kidA', 'match')).toBe(true)
    expect(isUnlocked(rec, 'kidA', 'recipe')).toBe(false)
    expect(isUnlocked(rec, 'kidA', 'checkout')).toBe(false)
  })

  it('finishing match opens recipe, finishing recipe opens checkout — per child', () => {
    let rec: UnlockRecord = {}
    rec = unlockAfterShift(rec, 'kidA', 'match')
    expect(isUnlocked(rec, 'kidA', 'recipe')).toBe(true)
    expect(isUnlocked(rec, 'kidB', 'recipe')).toBe(false)
    rec = unlockAfterShift(rec, 'kidA', 'recipe')
    expect(isUnlocked(rec, 'kidA', 'checkout')).toBe(true)
  })

  it('finishing checkout opens nothing new; nothing ever re-locks', () => {
    let rec: UnlockRecord = { kidA: ['recipe', 'checkout'] }
    rec = unlockAfterShift(rec, 'kidA', 'checkout')
    expect(rec.kidA).toEqual(['recipe', 'checkout'])
    rec = unlockAfterShift(rec, 'kidA', 'match')
    expect(rec.kidA).toEqual(['recipe', 'checkout'])
  })

  it('newlyUnlocked reports the mode a shift just opened, or null', () => {
    expect(newlyUnlocked({}, 'kidA', 'match')).toBe('recipe')
    expect(newlyUnlocked({ kidA: ['recipe'] }, 'kidA', 'match')).toBeNull()
    expect(newlyUnlocked({ kidA: ['recipe'] }, 'kidA', 'recipe')).toBe('checkout')
    expect(newlyUnlocked({}, 'kidA', 'checkout')).toBeNull()
  })
})
