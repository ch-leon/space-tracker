/** Shared domain types for the Cafe mini-game. Pure data, no React. */
import type { MCColor } from '../../design-system/tokens'

/** A key into the MC palette or time-block tints, never a raw hex. */
export type CafeBlockKey = 'morning' | 'afternoon' | 'bedtime'
export type CafeColorKey = MCColor | CafeBlockKey

/**
 * The three levels. The ids are saved on devices in `st_cafe_unlocks`, so they stay as they are.
 *  - match    -> bring what is in the picture
 *  - recipe   -> stack burgers in the exact order shown
 *  - checkout -> bring the order, then count out the price
 */
export type GameMode = 'match' | 'recipe' | 'checkout'
