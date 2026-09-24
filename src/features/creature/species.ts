import { CB, type CBSpriteClip } from '../../design-system'

/**
 * Static species catalog — starters (first-run picker) + collection unlocks.
 * Sheet PNGs live at public/sprites/<key>/<clip>.png. A species mid-production (art not
 * fully painted yet) declares `authored` so clipFor()/locoClipFor() route unpainted clips
 * to idle instead of a src that 404s — CBSprite only falls back to the species emoji when
 * a *requested* sheet fails to load, so an honest `authored` list is what keeps a species
 * looking good (idle) rather than broken (emoji) at moments like victory.
 *
 * Production packs (Mechanical Companions bible) are 128×128 × 8-frame strips.
 * Legacy elemental starters remain 32×32 × 4 for old saves / emoji placeholders.
 */

export const CLIP_NAMES = ['idle', 'eat', 'clean', 'train', 'sleep', 'celebrate', 'sad'] as const
export type ClipName = (typeof CLIP_NAMES)[number]

/** Locomotion clips — used on the Quests progress rail + mini-games, not care. */
export const LOCO_CLIP_NAMES = ['run', 'jump'] as const
export type LocoClipName = (typeof LOCO_CLIP_NAMES)[number]

export interface CreatureSpecies {
  key: string
  name: string
  /** Blurb shown on the starter picker card. */
  description: string
  /** Emoji stand-in until sprite sheets exist (also the load-failure fallback). */
  emoji: string
  /** Card accent — one of the CB palette colors. */
  color: string
  /**
   * Metadata for every clip name, always fully populated by careClips() — this is a
   * catalog of what a clip *would* look like, not proof the PNG exists on disk. Use
   * `authored` (below) to know which of these are real; use clipFor()/isClipAuthored()
   * rather than indexing this directly when you need an honest answer.
   */
  clips: Record<ClipName, CBSpriteClip>
  /** Optional locomotion strips (run / jump). Missing → locoClipFor falls back to idle. */
  loco?: Partial<Record<LocoClipName, CBSpriteClip>>
  /**
   * Clip/loco names whose sheets actually exist on disk (matches the species' manifest.json
   * `missingClips`/authored set). When present, clipFor()/locoClipFor() fall back to idle for
   * any name not listed here, even though `clips`/`loco` declare metadata for every name.
   * When absent, every declared clip is treated as authored — this keeps fully-painted packs
   * (sabertiger) and legacy emoji-placeholder species (ember/splash/sprout/zappy) unchanged.
   */
  authored?: readonly (ClipName | LocoClipName)[]
}

type FrameMeta = { frameWidth: number; frameHeight: number; frameCount: number }

const MC: FrameMeta = { frameWidth: 128, frameHeight: 128, frameCount: 8 }
const LEGACY: FrameMeta = { frameWidth: 32, frameHeight: 32, frameCount: 4 }

function clip(speciesKey: string, name: string, meta: FrameMeta, fps: number): CBSpriteClip {
  return { src: `/sprites/${speciesKey}/${name}.png`, ...meta, fps }
}

function careClips(speciesKey: string, meta: FrameMeta, fps: Partial<Record<ClipName, number>> = {}): Record<ClipName, CBSpriteClip> {
  const defaults: Record<ClipName, number> = {
    idle: 6,
    eat: 8,
    clean: 8,
    train: 8,
    sleep: 4,
    celebrate: 8,
    sad: 6,
  }
  return Object.fromEntries(
    CLIP_NAMES.map((n) => [n, clip(speciesKey, n, meta, fps[n] ?? defaults[n])]),
  ) as Record<ClipName, CBSpriteClip>
}

function locoClips(
  speciesKey: string,
  meta: FrameMeta,
  which: readonly LocoClipName[],
): Partial<Record<LocoClipName, CBSpriteClip>> {
  const fps: Record<LocoClipName, number> = { run: 10, jump: 10 }
  return Object.fromEntries(which.map((n) => [n, clip(speciesKey, n, meta, fps[n])])) as Partial<
    Record<LocoClipName, CBSpriteClip>
  >
}

/** Day-one picker. Gearwolf first; legacy elementals kept for old localStorage saves. */
export const STARTER_SPECIES: readonly CreatureSpecies[] = [
  {
    key: 'gearwolf',
    name: 'Gearwolf',
    description: 'Loyal, brave, and full of energy. Loyalty crystal.',
    emoji: '🐺',
    color: '#1E7AD4',
    clips: careClips('gearwolf', MC),
    loco: locoClips('gearwolf', MC, LOCO_CLIP_NAMES),
    // Matches public/sprites/gearwolf/manifest.json — full Natural 9-clip pack exists
    // (all `provisional` AI-assisted; hand-pixel polish still welcome before `ready`).
    authored: ['idle', 'eat', 'clean', 'train', 'sleep', 'celebrate', 'sad', 'run', 'jump'],
  },
  {
    key: 'ember',
    name: 'Ember',
    description: 'A fiery little hothead with a big heart.',
    emoji: '🔥',
    color: CB.red,
    clips: careClips('ember', LEGACY, { idle: 6, eat: 6, clean: 6, train: 6, sleep: 6, celebrate: 6, sad: 6 }),
  },
  {
    key: 'splash',
    name: 'Splash',
    description: 'A bubbly water sprite who loves bath time.',
    emoji: '💧',
    color: CB.blue,
    clips: careClips('splash', LEGACY, { idle: 6, eat: 6, clean: 6, train: 6, sleep: 6, celebrate: 6, sad: 6 }),
  },
  {
    key: 'sprout',
    name: 'Sprout',
    description: 'A leafy pal who grows on you.',
    emoji: '🌱',
    color: CB.green,
    clips: careClips('sprout', LEGACY, { idle: 6, eat: 6, clean: 6, train: 6, sleep: 6, celebrate: 6, sad: 6 }),
  },
  {
    key: 'zappy',
    name: 'Zappy',
    description: 'A crackling spark that never sits still.',
    emoji: '⚡',
    color: CB.yellow,
    clips: careClips('zappy', LEGACY, { idle: 6, eat: 6, clean: 6, train: 6, sleep: 6, celebrate: 6, sad: 6 }),
  },
]

/** Adventure / unlock roster — not shown on the first-run starter picker. */
export const COLLECTION_SPECIES: readonly CreatureSpecies[] = [
  {
    key: 'sabertiger',
    name: 'Sabertiger',
    description: 'A clockwork saber-tooth. Loyal hunter with an Ember core.',
    emoji: '🐯',
    color: '#E25A1A',
    clips: careClips('sabertiger', MC),
    loco: locoClips('sabertiger', MC, LOCO_CLIP_NAMES),
  },
]

const ALL_SPECIES: readonly CreatureSpecies[] = [...STARTER_SPECIES, ...COLLECTION_SPECIES]

/** Lookup by key across starters + collection; unknown keys fall back to first starter. */
export function speciesFor(key: string): CreatureSpecies {
  return ALL_SPECIES.find((s) => s.key === key) ?? STARTER_SPECIES[0]
}

/** Every registered species (gallery + rail fallbacks). */
export function allSpecies(): readonly CreatureSpecies[] {
  return ALL_SPECIES
}

/**
 * True when `species` has a real sheet for `name` on disk. Species without an `authored`
 * list are treated as fully painted (legacy + fully-shipped packs); species that declare
 * one (e.g. gearwolf) are honest about what's still missing.
 */
export function isClipAuthored(species: CreatureSpecies, name: ClipName | LocoClipName): boolean {
  return species.authored ? species.authored.includes(name) : true
}

/**
 * Clip lookup with idle fallback so features never crash — or degrade to the emoji
 * fallback mid-celebration — on not-yet-authored art. `clips` catalogs metadata for
 * every clip name, but only `authored` names are real sheets; anything else resolves
 * to idle even though `species.clips[name]` itself is defined.
 */
export function clipFor(species: CreatureSpecies, name: ClipName): CBSpriteClip {
  if (!isClipAuthored(species, name)) return species.clips.idle
  return species.clips[name] ?? species.clips.idle
}

/** Locomotion clip; falls back to idle when run/jump is not authored yet. */
export function locoClipFor(species: CreatureSpecies, name: LocoClipName): CBSpriteClip {
  if (!isClipAuthored(species, name)) return species.clips.idle
  return species.loco?.[name] ?? species.clips.idle
}
