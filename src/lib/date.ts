import { DAYS, type DayOfWeek, type TimeBlock } from '../types'

// getDay(): 0 = Sunday … 6 = Saturday
const DOW: readonly DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Full weekday name for each abbreviation — used when speaking day names aloud. */
export const DAY_FULL_NAMES: Record<DayOfWeek, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
}

/** Full weekday name for `day`, e.g. 'Tue' -> 'Tuesday'. */
export function fullDayName(day: DayOfWeek): string {
  return DAY_FULL_NAMES[day]
}

/** Local calendar date as YYYY-MM-DD (not UTC — uses the device's local day). */
export function todayIso(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Day-of-week label for a date. */
export function dowOf(d: Date = new Date()): DayOfWeek {
  return DOW[d.getDay()]
}

/** Yesterday/today/tomorrow's weekday labels, relative to `reference` — correctly spans
 * week/month/year boundaries via native Date arithmetic (not modular label math). */
export function yesterdayTodayTomorrow(reference: Date = new Date()): {
  yesterday: DayOfWeek
  today: DayOfWeek
  tomorrow: DayOfWeek
} {
  const yesterday = new Date(reference)
  yesterday.setDate(reference.getDate() - 1)
  const tomorrow = new Date(reference)
  tomorrow.setDate(reference.getDate() + 1)
  return { yesterday: dowOf(yesterday), today: dowOf(reference), tomorrow: dowOf(tomorrow) }
}

/**
 * ISO date for `day` within the Mon–Sun week containing `reference`.
 *
 * The Quests day picker selects a day-of-week label (per the design), but completions
 * are keyed by a real calendar date (ADR-0002). This resolves the picker to "that
 * weekday, in the current week" — lets a parent catch up on an earlier day this week
 * without abandoning per-date completion correctness.
 */
export function dateForDayInWeek(day: DayOfWeek, reference: Date = new Date()): string {
  const jsDow = reference.getDay() // 0=Sun..6=Sat
  const daysSinceMonday = jsDow === 0 ? 6 : jsDow - 1
  const monday = new Date(reference)
  monday.setDate(reference.getDate() - daysSinceMonday)
  const target = new Date(monday)
  target.setDate(monday.getDate() + DAYS.indexOf(day)) // DAYS = ['Mon', ..., 'Sun']
  return todayIso(target)
}

/** Which part of the day `d` falls in: Morning before noon, Afternoon until 5pm, then Bedtime. */
export function currentTimeBlock(d: Date = new Date()): TimeBlock {
  const hour = d.getHours()
  if (hour < 12) return 'MORNING'
  return hour < 17 ? 'AFTERNOON' : 'BEDTIME'
}
