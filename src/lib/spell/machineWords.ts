import { WORDS } from '../read/content/words'
import type { SpellWord } from './words'

/** Extra pictures that link up with the reading words, one letter apart. */
const EXTRA: readonly SpellWord[] = [
  { word: 'jet', emoji: '✈️' },
  { word: 'wet', emoji: '💦' },
  { word: 'ham', emoji: '🍖' },
  { word: 'jam', emoji: '🍯' },
  { word: 'ram', emoji: '🐏' },
  { word: 'nap', emoji: '😴' },
  { word: 'cut', emoji: '✂️' },
  { word: 'win', emoji: '🏆' },
  { word: 'cog', emoji: '⚙️' },
]

/** Three-letter words for the Word Machine: the Read & Feed ones, so spelling follows reading, plus the extras. */
export const MACHINE_WORDS: readonly SpellWord[] = [
  ...WORDS.filter((entry) => entry.text.length === 3).map(({ text, emoji }) => ({ word: text, emoji })),
  ...EXTRA,
]
