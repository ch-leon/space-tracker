import type { CBSpriteClip } from '../../design-system'

/**
 * Static starter-species catalog — the seam the future creature-collection generalises.
 * Deliberately code, not data (same choice as the Star Shop's rewards.ts).
 * Sheet PNGs are authored art dropped into public/sprites/<key>/; until they exist,
 * CBSprite renders the species emoji fallback.
 */

export const CLIP_NAMES = ['idle', 'eat', 'clean', 'train', 'sleep', 'celebrate', 'sad'] as const
export type ClipName = (typeof CLIP_NAMES)[number]

export interface CreatureSpecies {
  key: string
  name: string
  /** Blurb shown on the starter picker card. */
  description: string
  /** Emoji stand-in until sprite sheets exist (also the load-failure fallback). */
  emoji: string
  /** Card accent — one of the CB palette colors. */
  color: string
  clips: Record<ClipName, CBSpriteClip>
}

/** Shared default frame metadata; per-clip values are tuned when real art lands. */
function clip(speciesKey: string, name: ClipName): CBSpriteClip {
  return { src: `/sprites/${speciesKey}/${name}.png`, frameWidth: 32, frameHeight: 32, frameCount: 4, fps: 6 }
}

function clips(speciesKey: string): Record<ClipName, CBSpriteClip> {
  return Object.fromEntries(CLIP_NAMES.map((n) => [n, clip(speciesKey, n)])) as Record<ClipName, CBSpriteClip>
}

export const STARTER_SPECIES: readonly CreatureSpecies[] = [
  { key: 'ember', name: 'Ember', description: 'A fiery little hothead with a big heart.', emoji: '🔥', color: '#e8362a', clips: clips('ember') },
  { key: 'splash', name: 'Splash', description: 'A bubbly water sprite who loves bath time.', emoji: '💧', color: '#2b6fd6', clips: clips('splash') },
  { key: 'sprout', name: 'Sprout', description: 'A leafy pal who grows on you.', emoji: '🌱', color: '#37b46e', clips: clips('sprout') },
  { key: 'zappy', name: 'Zappy', description: 'A crackling spark that never sits still.', emoji: '⚡', color: '#ffcf2e', clips: clips('zappy') },
]

/** Lookup by key; unknown keys fall back to the first starter (defensive for old saves). */
export function speciesFor(key: string): CreatureSpecies {
  return STARTER_SPECIES.find((s) => s.key === key) ?? STARTER_SPECIES[0]
}

/** Clip lookup with idle fallback so features never crash on not-yet-authored art. */
export function clipFor(species: CreatureSpecies, name: ClipName): CBSpriteClip {
  return species.clips[name] ?? species.clips.idle
}
