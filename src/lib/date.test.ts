import { describe, expect, it } from 'vitest'
import { DAYS } from '../types'
import { dateForDayInWeek, dowOf, todayIso } from './date'

function nextSunday(from: Date): Date {
  const d = new Date(from)
  while (d.getDay() !== 0) d.setDate(d.getDate() + 1)
  return d
}

describe('dateForDayInWeek', () => {
  it('maps a day back to itself when asked for the reference weekday', () => {
    const ref = new Date(2026, 5, 15)
    expect(dateForDayInWeek(dowOf(ref), ref)).toBe(todayIso(ref))
  })

  it('returns 7 consecutive calendar dates across the week, Mon..Sun', () => {
    const ref = new Date(2026, 5, 15)
    const isoDates = DAYS.map((d) => dateForDayInWeek(d, ref))
    for (let i = 1; i < isoDates.length; i++) {
      const prev = new Date(`${isoDates[i - 1]}T00:00:00`)
      const cur = new Date(`${isoDates[i]}T00:00:00`)
      expect((cur.getTime() - prev.getTime()) / 86_400_000).toBe(1)
    }
  })

  it('handles a Sunday reference correctly (getDay()===0 edge case)', () => {
    const ref = nextSunday(new Date(2026, 5, 1))
    expect(dateForDayInWeek('Sun', ref)).toBe(todayIso(ref))
    const expectedMonday = new Date(ref)
    expectedMonday.setDate(ref.getDate() - 6)
    expect(dateForDayInWeek('Mon', ref)).toBe(todayIso(expectedMonday))
  })
})
