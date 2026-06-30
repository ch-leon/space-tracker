// Fixed Comic Book palette for JS/SVG consumers (mirrors the @theme tokens in
// src/styles/global.css). Components that need a colour value in JS — e.g. SVG fills,
// computed strokes — read it from here. Tailwind utilities read it from @theme.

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
