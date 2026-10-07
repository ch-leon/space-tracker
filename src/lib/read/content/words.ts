// src/lib/read/content/words.ts
import type { Word } from '../types'

/**
 * Blending-stage words: decodable with single-letter sounds only (no letter teams, no
 * double letters). Each word belongs to the block of the letter group that completes its
 * letters (the comments below mark the blocks). Within a block, list order decides the
 * unlock chunks: groups.ts splits each block, in order, into near-equal chunks of up to
 * 6. So keep the easier words first within each block.
 */
export const WORDS: readonly Word[] = [
  // s a t p i n
  { text: 'ant', emoji: '🐜' },
  { text: 'pan', emoji: '🍳' },
  { text: 'pin', emoji: '📌' },
  { text: 'tap', emoji: '🚰' },
  { text: 'tin', emoji: '🥫' },
  // + m d g o c k
  { text: 'cat', emoji: '🐱' },
  { text: 'dog', emoji: '🐶' },
  { text: 'pig', emoji: '🐷' },
  { text: 'map', emoji: '🗺️' },
  { text: 'cap', emoji: '🧢' },
  { text: 'pot', emoji: '🍲' },
  { text: 'dad', emoji: '👨' },
  { text: 'kid', emoji: '🧒' },
  { text: 'mad', emoji: '😠' },
  { text: 'sad', emoji: '😢' },
  { text: 'tag', emoji: '🏷️' },
  // + e u r h b f
  { text: 'bed', emoji: '🛏️' },
  { text: 'hen', emoji: '🐔' },
  { text: 'bug', emoji: '🐛' },
  { text: 'sun', emoji: '☀️' },
  { text: 'bus', emoji: '🚌' },
  { text: 'cup', emoji: '☕' },
  { text: 'hat', emoji: '🎩' },
  { text: 'rat', emoji: '🐀' },
  { text: 'bat', emoji: '🦇' },
  { text: 'nut', emoji: '🥜' },
  { text: 'pen', emoji: '🖊️' },
  { text: 'ten', emoji: '🔟' },
  { text: 'red', emoji: '🟥' },
  { text: 'hut', emoji: '🛖' },
  { text: 'tub', emoji: '🛁' },
  { text: 'hug', emoji: '🫂' },
  { text: 'run', emoji: '🏃' },
  { text: 'net', emoji: '🥅' },
  { text: 'bin', emoji: '🗑️' },
  { text: 'mum', emoji: '👩' },
  { text: 'bag', emoji: '👜' },
  { text: 'hot', emoji: '🥵' },
  { text: 'drum', emoji: '🥁' },
  { text: 'frog', emoji: '🐸' },
  { text: 'crab', emoji: '🦀' },
  { text: 'tent', emoji: '⛺' },
  { text: 'hand', emoji: '✋' },
  // + l j v w x y
  { text: 'fox', emoji: '🦊' },
  { text: 'box', emoji: '📦' },
  { text: 'six', emoji: '6️⃣' },
  { text: 'van', emoji: '🚐' },
  { text: 'web', emoji: '🕸️' },
  { text: 'leg', emoji: '🦵' },
  { text: 'log', emoji: '🪵' },
  { text: 'lip', emoji: '👄' },
  { text: 'yum', emoji: '😋' },
  { text: 'milk', emoji: '🥛' },
  { text: 'flag', emoji: '🚩' },
  { text: 'clap', emoji: '👏' },
  { text: 'sled', emoji: '🛷' },
  { text: 'swim', emoji: '🏊' },
  { text: 'vest', emoji: '🦺' },
  // + z q
  { text: 'zip', emoji: '🤐' },
]

export function wordItemId(text: string): string {
  return `word-${text}`
}

export function wordForItem(itemId: string): Word {
  const found = WORDS.find((w) => wordItemId(w.text) === itemId)
  if (!found) throw new Error(`Unknown word item "${itemId}"`)
  return found
}
