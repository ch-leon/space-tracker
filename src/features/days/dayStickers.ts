import { MC, MC_BLOCKS } from '../../design-system'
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
  { day: 'Mon', emoji: '🍎', color: MC.night },
  { day: 'Tue', emoji: '⚽', color: MC_BLOCKS.morning },
  { day: 'Wed', emoji: '🎨', color: MC.gold },
  { day: 'Thu', emoji: '🌿', color: MC_BLOCKS.afternoon },
  { day: 'Fri', emoji: '🚀', color: MC.core },
  { day: 'Sat', emoji: '🍦', color: MC_BLOCKS.bedtime },
  { day: 'Sun', emoji: '🛌', color: MC.warm },
]

const SPACE_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🪐', color: MC.core },
  { day: 'Tue', emoji: '🚀', color: MC_BLOCKS.bedtime },
  { day: 'Wed', emoji: '🛸', color: MC_BLOCKS.afternoon },
  { day: 'Thu', emoji: '👩‍🚀', color: MC_BLOCKS.morning },
  { day: 'Fri', emoji: '🌟', color: MC.gold },
  { day: 'Sat', emoji: '🌙', color: MC.warm },
  { day: 'Sun', emoji: '☄️', color: MC.night },
]

const AUTUMN_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🍂', color: MC_BLOCKS.morning },
  { day: 'Tue', emoji: '🍁', color: MC.night },
  { day: 'Wed', emoji: '🎃', color: MC.gold },
  { day: 'Thu', emoji: '🌰', color: MC_BLOCKS.bedtime },
  { day: 'Fri', emoji: '🦔', color: MC.warm },
  { day: 'Sat', emoji: '🍄', color: MC_BLOCKS.afternoon },
  { day: 'Sun', emoji: '🌾', color: MC.core },
]

const BIRTHDAY_STICKERS: readonly DaySticker[] = [
  { day: 'Mon', emoji: '🎂', color: MC.warm },
  { day: 'Tue', emoji: '🎈', color: MC.core },
  { day: 'Wed', emoji: '🎁', color: MC.night },
  { day: 'Thu', emoji: '🎉', color: MC.gold },
  { day: 'Fri', emoji: '🧁', color: MC_BLOCKS.bedtime },
  { day: 'Sat', emoji: '🎊', color: MC_BLOCKS.afternoon },
  { day: 'Sun', emoji: '🍭', color: MC_BLOCKS.morning },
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
