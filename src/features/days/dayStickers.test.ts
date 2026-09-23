import { describe, expect, it } from 'vitest'
import { CB } from '../../design-system'
import { AUTO_SET_BY_MONTH, DAY_STICKERS, resolveStickerSet, STICKER_SETS } from './dayStickers'
import { DAYS } from '../../types'

const CB_ACCENT_COLORS: readonly string[] = [CB.red, CB.orange, CB.yellow, CB.green, CB.blue, CB.purple, CB.pink]

describe('STICKER_SETS', () => {
  it('has at least 4 sets, classic first, and DAY_STICKERS equals the classic set', () => {
    expect(STICKER_SETS.length).toBeGreaterThanOrEqual(4)
    expect(STICKER_SETS[0].id).toBe('classic')
    expect(DAY_STICKERS).toEqual(STICKER_SETS[0].stickers)
  })

  it.each(STICKER_SETS.map((s) => [s.id, s] as const))('%s: 7 stickers, all weekdays, unique emojis, CB accent colours', (_id, set) => {
    expect(set.stickers).toHaveLength(7)
    const days = set.stickers.map((s) => s.day)
    expect(new Set(days)).toEqual(new Set(DAYS))
    expect(days).toHaveLength(new Set(days).size) // no duplicate days
    const emojis = set.stickers.map((s) => s.emoji)
    expect(new Set(emojis).size).toBe(emojis.length) // unique emojis within the set
    for (const sticker of set.stickers) {
      expect(CB_ACCENT_COLORS).toContain(sticker.color)
    }
  })
})

describe('resolveStickerSet', () => {
  it('returns the matching set for an explicit id', () => {
    expect(resolveStickerSet('space')).toBe(STICKER_SETS.find((s) => s.id === 'space'))
  })

  it('falls back to classic for an unknown id', () => {
    // @ts-expect-error — intentionally testing runtime fallback for a bad value
    expect(resolveStickerSet('nonexistent')).toBe(STICKER_SETS[0])
  })

  it('auto follows the calendar month table: AU autumn (Mar–May) shows AUTUMN, June shows CLASSIC', () => {
    expect(resolveStickerSet('auto', new Date(2026, 2, 1)).id).toBe('autumn')
    expect(resolveStickerSet('auto', new Date(2026, 3, 15)).id).toBe('autumn')
    expect(resolveStickerSet('auto', new Date(2026, 4, 31)).id).toBe('autumn')
    expect(resolveStickerSet('auto', new Date(2026, 5, 17)).id).toBe('classic')
  })

  it('auto is deterministic within a month and every month maps to a registered set', () => {
    expect(AUTO_SET_BY_MONTH).toHaveLength(12)
    for (let m = 0; m < 12; m++) {
      const set = resolveStickerSet('auto', new Date(2026, m, 1))
      expect(STICKER_SETS).toContain(set)
      expect(resolveStickerSet('auto', new Date(2026, m, 28))).toBe(set)
    }
  })
})
