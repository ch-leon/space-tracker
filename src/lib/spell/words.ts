export interface SpellWord {
  word: string
  emoji: string
}

/** Built-in 3–4 letter phonics words. No custom lists in v1. */
export const SPELL_WORDS: readonly SpellWord[] = [
  { word: 'cat', emoji: '🐱' },
  { word: 'dog', emoji: '🐶' },
  { word: 'sun', emoji: '☀️' },
  { word: 'bus', emoji: '🚌' },
  { word: 'hat', emoji: '🎩' },
  { word: 'fish', emoji: '🐟' },
  { word: 'frog', emoji: '🐸' },
  { word: 'pig', emoji: '🐷' },
  { word: 'cup', emoji: '🥤' },
  { word: 'bed', emoji: '🛏️' },
  { word: 'map', emoji: '🗺️' },
  { word: 'jam', emoji: '🍯' },
  { word: 'log', emoji: '🪵' },
  { word: 'hen', emoji: '🐔' },
  { word: 'bug', emoji: '🐛' },
  { word: 'fox', emoji: '🦊' },
  { word: 'duck', emoji: '🦆' },
  { word: 'moon', emoji: '🌙' },
  { word: 'star', emoji: '⭐' },
  { word: 'tree', emoji: '🌳' },
]
