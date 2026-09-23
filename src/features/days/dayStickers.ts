import { CB } from '../../design-system'
import type { DayOfWeek, StickerSeason, StickerSetId } from '../../types'

export type { StickerSeason, StickerSetId } from '../../types'

export interface DaySticker {
  day: DayOfWeek
  emoji: string
  color: string
}

export interface StickerSet {
  id: StickerSetId
  /** Kid-facing caption, e.g. 'CLASSIC'. */
  label: string
  /** The set's badge emoji, shown next to its label. */
  emoji: string
  stickers: readonly DaySticker[]
}

/** Fixed emoji+colour per weekday — recognizable regardless of the app's palette, per
 * the design spec ("fixed colors, not theme-driven"). The colour values themselves still
 * come from the CB palette; what's fixed is the *pairing* to a specific weekday. */
const CLASSIC_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🍎', color: CB.red },
  { day: 'Tue', emoji: '⚽', color: CB.orange },
  { day: 'Wed', emoji: '🎨', color: CB.yellow },
  { day: 'Thu', emoji: '🌿', color: CB.green },
  { day: 'Fri', emoji: '🚀', color: CB.blue },
  { day: 'Sat', emoji: '🍦', color: CB.purple },
  { day: 'Sun', emoji: '🛌', color: CB.pink },
]

const SPACE_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🪐', color: CB.blue },
  { day: 'Tue', emoji: '🚀', color: CB.purple },
  { day: 'Wed', emoji: '🛸', color: CB.green },
  { day: 'Thu', emoji: '👩‍🚀', color: CB.orange },
  { day: 'Fri', emoji: '🌟', color: CB.yellow },
  { day: 'Sat', emoji: '🌙', color: CB.pink },
  { day: 'Sun', emoji: '☄️', color: CB.red },
]

const AUTUMN_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🍂', color: CB.orange },
  { day: 'Tue', emoji: '🍁', color: CB.red },
  { day: 'Wed', emoji: '🎃', color: CB.yellow },
  { day: 'Thu', emoji: '🌰', color: CB.purple },
  { day: 'Fri', emoji: '🦔', color: CB.pink },
  { day: 'Sat', emoji: '🍄', color: CB.green },
  { day: 'Sun', emoji: '🌾', color: CB.blue },
]

const BIRTHDAY_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🎂', color: CB.pink },
  { day: 'Tue', emoji: '🎈', color: CB.blue },
  { day: 'Wed', emoji: '🎁', color: CB.red },
  { day: 'Thu', emoji: '🎉', color: CB.yellow },
  { day: 'Fri', emoji: '🧁', color: CB.purple },
  { day: 'Sat', emoji: '🎊', color: CB.green },
  { day: 'Sun', emoji: '🍭', color: CB.orange },
]

export const STICKER_SETS: readonly StickerSet[] = [
  { id: 'classic', label: 'CLASSIC', emoji: '🍎', stickers: CLASSIC_STICKERS },
  { id: 'space', label: 'SPACE', emoji: '🪐', stickers: SPACE_STICKERS },
  { id: 'autumn', label: 'AUTUMN', emoji: '🍂', stickers: AUTUMN_STICKERS },
  { id: 'birthday', label: 'BIRTHDAY', emoji: '🎂', stickers: BIRTHDAY_STICKERS },
]

/** Kept as an alias so existing call sites (and imports) don't break. */
export const DAY_STICKERS: readonly DaySticker[] = STICKER_SETS[0].stickers

/** Month → set for `auto` (index 0 = January). Autumn is pinned to the Australian autumn
 * (Mar–May); the other sets rotate through the remaining months so no set goes stale. */
export const AUTO_SET_BY_MONTH: readonly StickerSetId[] = [
  'space', // Jan
  'birthday', // Feb
  'autumn', // Mar
  'autumn', // Apr
  'autumn', // May
  'classic', // Jun
  'space', // Jul
  'birthday', // Aug
  'classic', // Sep
  'space', // Oct
  'birthday', // Nov
  'classic', // Dec
]

function setById(id: StickerSetId): StickerSet {
  return STICKER_SETS.find((s) => s.id === id) ?? STICKER_SETS[0]
}

/** Resolves a season preference to a concrete sticker set. `'auto'` follows the calendar
 * month table above; an explicit id returns that set, falling back to classic if unknown. */
export function resolveStickerSet(season: StickerSeason, date: Date = new Date()): StickerSet {
  if (season === 'auto') return setById(AUTO_SET_BY_MONTH[date.getMonth()])
  return setById(season)
}
