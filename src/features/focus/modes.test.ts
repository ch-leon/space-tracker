import { describe, expect, it } from 'vitest'
import { formatClock, MISSION_MODES } from './modes'

describe('formatClock', () => {
  it('formats whole minutes', () => {
    expect(formatClock(5 * 60_000)).toBe('05:00')
  })

  it('formats minutes and seconds', () => {
    expect(formatClock(61_000)).toBe('01:01')
  })

  it('rounds up partial seconds so it never shows 00:00 while time remains', () => {
    expect(formatClock(999)).toBe('00:01')
  })

  it('floors at 00:00 for zero or negative', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(-500)).toBe('00:00')
  })
})

describe('MISSION_MODES', () => {
  it('has exactly the four spec presets', () => {
    expect(MISSION_MODES.map((m) => `${m.label} ${m.minutes}/${m.stars}`)).toEqual([
      'MICRO 5/2',
      'QUICK 10/4',
      'DEEP 15/6',
      'HERO 25/10',
    ])
  })
})
