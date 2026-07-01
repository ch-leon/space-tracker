import type { DayOfWeek } from '../types'

// getDay(): 0 = Sunday … 6 = Saturday
const DOW: readonly DayOfWeek[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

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
