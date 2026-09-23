import { describe, expect, it } from 'vitest'
import { CB } from '../../design-system'
import { DAY_STICKERS, resolveStickerSet, STICKER_SETS } from './dayStickers'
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

  it('auto rotates deterministically by calendar month', () => {
    expect(resolveStickerSet('auto', new Date(2026, 0, 1))).toBe(STICKER_SETS[0])
    expect(resolveStickerSet('auto', new Date(2026, 5, 1))).toBe(STICKER_SETS[5 % STICKER_SETS.length])
    expect(resolveStickerSet('auto', new Date(2026, 5, 17))).toBe(resolveStickerSet('auto', new Date(2026, 5, 3)))
  })
})
