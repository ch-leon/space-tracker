// Design tokens. MC = Cozy Pixel Workshop / Mechanical Companions, the app skin.
// CB remains as legacy constants for unused comic primitives. It is not the app skin.
// Mirrored in src/styles/global.css @theme for Tailwind utilities.

export const CB = {
  ink: '#15110d',
  paper: '#f5ead2',
  paperHi: '#fffdf5',
  mute: '#6f655a',
  red: '#e8362a',
  blue: '#2b6fd6',
  yellow: '#ffcf2e',
  green: '#37b46e',
  pink: '#ff7eb0',
  purple: '#8a5cff',
  orange: '#ff8c2e',
} as const

export type CBColor = keyof typeof CB

/** Card colour cycle and time-block colours (from the design spec). */
export const CB_CARDS: readonly string[] = [CB.yellow, CB.pink, CB.green, CB.blue, CB.red, CB.purple]
export const CB_BLOCKS = { morning: CB.yellow, afternoon: CB.green, bedtime: CB.purple } as const

/** Comic Book structural invariants. */
export const CB_BORDER = `3.5px solid ${CB.ink}`
export const CB_SHADOW = `5px 5px 0 0 ${CB.ink}`

/** Mechanical Companions / cozy pixel palette (Gearwolf sheet + parchment UI). */
export const MC = {
  ink: '#1a2332',
  paper: '#f4ecd8',
  paperHi: '#faf6ee',
  mute: '#6b7280',
  gold: '#c9a227',
  core: '#3ecff0',
  night: '#2d3a5c',
  warm: '#e8dcc4',
} as const

export type MCColor = keyof typeof MC

/** Readable text colour for a label sitting on `fill`: light on the two dark tokens, ink on the rest. */
export function textOn(fill: string): string {
  return fill === MC.night || fill === MC.ink ? MC.paperHi : MC.ink
}

export const MC_BLOCKS = { morning: '#e8d49a', afternoon: '#a8d4b8', bedtime: '#b8a8d8' } as const

/** Soft UI chrome — replaces hard comic ink on Quests. */
export const MC_BORDER = `2px solid ${MC.ink}`
export const MC_SHADOW = `0 4px 12px rgba(26, 35, 50, 0.12)`
