import { MC, MC_BLOCKS } from '../design-system/tokens'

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
  { id: 'wizard', src: av(MC_BLOCKS.bedtime, '🧙') },
  { id: 'fish', src: av(MC.core, '🐟') },
  { id: 'cow', src: av(MC.paperHi, '🐄') },
  { id: 'alien', src: av(MC_BLOCKS.afternoon, '👽') },
  { id: 'dragon', src: av(MC.gold, '🐉') },
  { id: 'robot', src: av(MC.mute, '🤖') },
]

export const COLOR_OPTIONS: readonly string[] = [
  MC.core,
  MC.gold,
  MC.night,
  MC.warm,
  MC_BLOCKS.morning,
  MC_BLOCKS.afternoon,
  MC_BLOCKS.bedtime,
]
