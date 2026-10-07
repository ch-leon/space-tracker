// src/lib/read/content/pictures.ts
import type { PhonemeId, Picture } from '../types'
import { phonemeOf } from './letters'

/**
 * Letter-stage pictures, filed under the sound a child should hear. Every word starts with
 * its letter's taught sound, except /ks/ (x), whose words contain it. A picture young children
 * may name differently lists the other names in `aka`, and `soundsLike` checks every name, so
 * a picture is never a hidden second right answer. Emoji ≤ 13.0 (iOS 14.2+);
 * species emoji (🐺 🐯 🔥 💧 🌱 ⚡) are avoided so a picture never looks like a companion.
 */
export const PICTURES: readonly Picture[] = [
  { word: 'sun', emoji: '☀️', phoneme: 's' },
  { word: 'snake', emoji: '🐍', phoneme: 's' },
  { word: 'snail', emoji: '🐌', phoneme: 's' },
  { word: 'star', emoji: '⭐', phoneme: 's' },
  { word: 'ant', emoji: '🐜', phoneme: 'a' },
  { word: 'apple', emoji: '🍎', phoneme: 'a' },
  { word: 'astronaut', emoji: '🧑‍🚀', phoneme: 'a', aka: ['spaceman'] },
  { word: 'ambulance', emoji: '🚑', phoneme: 'a' },
  { word: 'tent', emoji: '⛺', phoneme: 't' },
  { word: 'tomato', emoji: '🍅', phoneme: 't' },
  { word: 'ten', emoji: '🔟', phoneme: 't' },
  { word: 'tooth', emoji: '🦷', phoneme: 't' },
  { word: 'pig', emoji: '🐷', phoneme: 'p' },
  { word: 'penguin', emoji: '🐧', phoneme: 'p' },
  { word: 'pizza', emoji: '🍕', phoneme: 'p' },
  { word: 'panda', emoji: '🐼', phoneme: 'p', aka: ['bear'] },
  { word: 'iguana', emoji: '🦎', phoneme: 'i', aka: ['lizard', 'gecko', 'goanna'] },
  { word: 'insect', emoji: '🦗', phoneme: 'i', aka: ['grasshopper', 'cricket', 'bug'] },
  { word: 'nose', emoji: '👃', phoneme: 'n' },
  { word: 'nine', emoji: '9️⃣', phoneme: 'n' },
  { word: 'ninja', emoji: '🥷', phoneme: 'n' },
  { word: 'moon', emoji: '🌙', phoneme: 'm' },
  { word: 'mouse', emoji: '🐭', phoneme: 'm', aka: ['rat'] },
  { word: 'monkey', emoji: '🐒', phoneme: 'm' },
  { word: 'map', emoji: '🗺️', phoneme: 'm' },
  { word: 'dog', emoji: '🐶', phoneme: 'd', aka: ['puppy'] },
  { word: 'duck', emoji: '🦆', phoneme: 'd' },
  { word: 'drum', emoji: '🥁', phoneme: 'd' },
  { word: 'dinosaur', emoji: '🦕', phoneme: 'd' },
  { word: 'goat', emoji: '🐐', phoneme: 'g' },
  { word: 'ghost', emoji: '👻', phoneme: 'g' },
  { word: 'guitar', emoji: '🎸', phoneme: 'g' },
  { word: 'grapes', emoji: '🍇', phoneme: 'g' },
  { word: 'octopus', emoji: '🐙', phoneme: 'o' },
  { word: 'orange', emoji: '🍊', phoneme: 'o', aka: ['mandarin'] },
  { word: 'otter', emoji: '🦦', phoneme: 'o' },
  { word: 'cat', emoji: '🐱', phoneme: 'k' },
  { word: 'cup', emoji: '☕', phoneme: 'k', aka: ['mug', 'tea'] },
  { word: 'car', emoji: '🚗', phoneme: 'k' },
  { word: 'cake', emoji: '🎂', phoneme: 'k', aka: ['birthday cake'] },
  { word: 'crocodile', emoji: '🐊', phoneme: 'k', aka: ['alligator'] },
  { word: 'kite', emoji: '🪁', phoneme: 'k' },
  { word: 'kangaroo', emoji: '🦘', phoneme: 'k', aka: ['roo'] },
  { word: 'koala', emoji: '🐨', phoneme: 'k' },
  { word: 'key', emoji: '🔑', phoneme: 'k' },
  { word: 'egg', emoji: '🥚', phoneme: 'e' },
  { word: 'elephant', emoji: '🐘', phoneme: 'e' },
  { word: 'elf', emoji: '🧝', phoneme: 'e' },
  { word: 'umbrella', emoji: '☂️', phoneme: 'u' },
  { word: 'up', emoji: '⬆️', phoneme: 'u', aka: ['arrow'] },
  { word: 'rabbit', emoji: '🐇', phoneme: 'r', aka: ['bunny'] },
  { word: 'rocket', emoji: '🚀', phoneme: 'r' },
  { word: 'rainbow', emoji: '🌈', phoneme: 'r' },
  { word: 'rat', emoji: '🐀', phoneme: 'r', aka: ['mouse'] },
  { word: 'hat', emoji: '🎩', phoneme: 'h' },
  { word: 'horse', emoji: '🐴', phoneme: 'h', aka: ['pony'] },
  { word: 'house', emoji: '🏠', phoneme: 'h' },
  { word: 'helicopter', emoji: '🚁', phoneme: 'h' },
  { word: 'bus', emoji: '🚌', phoneme: 'b' },
  { word: 'banana', emoji: '🍌', phoneme: 'b' },
  { word: 'bee', emoji: '🐝', phoneme: 'b' },
  { word: 'bed', emoji: '🛏️', phoneme: 'b' },
  { word: 'fish', emoji: '🐟', phoneme: 'f' },
  { word: 'frog', emoji: '🐸', phoneme: 'f' },
  { word: 'feather', emoji: '🪶', phoneme: 'f' },
  { word: 'flower', emoji: '🌸', phoneme: 'f' },
  { word: 'lion', emoji: '🦁', phoneme: 'l' },
  { word: 'lemon', emoji: '🍋', phoneme: 'l' },
  { word: 'leg', emoji: '🦵', phoneme: 'l' },
  { word: 'log', emoji: '🪵', phoneme: 'l', aka: ['wood'] },
  { word: 'juice', emoji: '🧃', phoneme: 'j', aka: ['juice box', 'popper'] },
  { word: 'jeans', emoji: '👖', phoneme: 'j', aka: ['pants'] },
  { word: 'van', emoji: '🚐', phoneme: 'v', aka: ['bus', 'car'] },
  { word: 'volcano', emoji: '🌋', phoneme: 'v', aka: ['mountain'] },
  { word: 'violin', emoji: '🎻', phoneme: 'v' },
  { word: 'web', emoji: '🕸️', phoneme: 'w', aka: ['spider web'] },
  { word: 'worm', emoji: '🪱', phoneme: 'w' },
  { word: 'watermelon', emoji: '🍉', phoneme: 'w' },
  { word: 'window', emoji: '🪟', phoneme: 'w' },
  { word: 'fox', emoji: '🦊', phoneme: 'ks' },
  { word: 'box', emoji: '📦', phoneme: 'ks', aka: ['parcel'] },
  { word: 'six', emoji: '6️⃣', phoneme: 'ks' },
  { word: 'yo-yo', emoji: '🪀', phoneme: 'y' },
  { word: 'yawn', emoji: '🥱', phoneme: 'y', aka: ['tired', 'sleepy'] },
  { word: 'zebra', emoji: '🦓', phoneme: 'z' },
  { word: 'zero', emoji: '0️⃣', phoneme: 'z', aka: ['oh'] },
  { word: 'queen', emoji: '👸', phoneme: 'kw', aka: ['princess'] },
  { word: 'question', emoji: '❓', phoneme: 'kw' },
]

/** Every name a child might give a picture: its word plus any `aka`. */
export function namesOf(picture: Picture): readonly string[] {
  return [picture.word, ...(picture.aka ?? [])]
}

/** True if a child could hear `phoneme` in this picture: any name starts with it (for /ks/: contains it). */
export function soundsLike(picture: Picture, phoneme: PhonemeId): boolean {
  return namesOf(picture).some((name) =>
    phoneme === 'ks' ? name.includes('x') || name.includes('ks') : phonemeOf(name[0]) === phoneme,
  )
}
