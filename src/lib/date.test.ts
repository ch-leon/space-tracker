import { describe, expect, it } from 'vitest'
import { DAYS } from '../types'
import { DAY_FULL_NAMES, dateForDayInWeek, dowOf, fullDayName, todayIso, yesterdayTodayTomorrow } from './date'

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

describe('yesterdayTodayTomorrow', () => {
  it('gives three consecutive weekdays for an ordinary midweek date', () => {
    const ref = new Date(2026, 5, 17) // Wednesday
    expect(yesterdayTodayTomorrow(ref)).toEqual({ yesterday: 'Tue', today: 'Wed', tomorrow: 'Thu' })
  })

  it('correctly spans a week boundary (Sunday -> Monday)', () => {
    const ref = new Date(2026, 5, 15) // a Monday
    expect(yesterdayTodayTomorrow(ref)).toEqual({ yesterday: 'Sun', today: 'Mon', tomorrow: 'Tue' })
  })

  it('correctly spans a month boundary (native Date arithmetic, not modular label math)', () => {
    const lastDayOfJune2026 = new Date(2026, 5, 30) // Tuesday
    const result = yesterdayTodayTomorrow(lastDayOfJune2026)
    expect(result.today).toBe('Tue')
    expect(result.tomorrow).toBe('Wed') // rolls into July correctly
  })

  it('defaults to the real current date when no reference is given', () => {
    const result = yesterdayTodayTomorrow()
    expect(result.today).toBe(dowOf())
  })
})

describe('fullDayName', () => {
  it('maps all 7 abbreviations to their full names', () => {
    expect(DAYS.map(fullDayName)).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    for (const day of DAYS) {
      expect(fullDayName(day)).toBe(DAY_FULL_NAMES[day])
    }
  })
})
