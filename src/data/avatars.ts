import { CB } from '../design-system/tokens'

// Placeholder built-in avatars as inline-SVG data URIs. The 6 real avatar PNGs
// arrive with the Supabase/auth pass; the Hero editor already reads these options.
function av(color: string, emoji: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="${color}"/><text x="48" y="66" font-size="52" text-anchor="middle">${emoji}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export interface AvatarOption {
  id: string
  src: string
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'wizard', src: av(CB.purple, '🧙') },
  { id: 'fish', src: av(CB.blue, '🐟') },
  { id: 'cow', src: av(CB.paperHi, '🐄') },
  { id: 'alien', src: av(CB.green, '👽') },
  { id: 'dragon', src: av(CB.red, '🐉') },
  { id: 'robot', src: '/assets/avatars/space-robot-v1-5263db70143c.png' },
]

export const COLOR_OPTIONS: readonly string[] = [
  CB.blue,
  CB.red,
  CB.green,
  CB.yellow,
  CB.pink,
  CB.purple,
  CB.orange,
]
