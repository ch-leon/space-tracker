import { CB } from '../../design-system'
import type { DayOfWeek } from '../../types'

export interface DaySticker {
  day: DayOfWeek
  emoji: string
  color: string
}

/** Fixed emoji+colour per weekday — recognizable regardless of the app's palette, per
 * the design spec ("fixed colors, not theme-driven"). The colour values themselves still
 * come from the CB palette; what's fixed is the *pairing* to a specific weekday. */
export const DAY_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🍎', color: CB.red },
  { day: 'Tue', emoji: '⚽', color: CB.orange },
  { day: 'Wed', emoji: '🎨', color: CB.yellow },
  { day: 'Thu', emoji: '🌿', color: CB.green },
  { day: 'Fri', emoji: '🚀', color: CB.blue },
  { day: 'Sat', emoji: '🍦', color: CB.purple },
  { day: 'Sun', emoji: '🛌', color: CB.pink },
]
