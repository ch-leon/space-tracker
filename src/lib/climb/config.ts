export const FLOORS = 6
export const LANES = 2
export const CORES = 3
export const DRAW = 5
export const HAND_CAP = 10
export const HOPES = 2
export const HOPE_HEARTS = 14
export const HERO_HP_BONUS = 10
export const WILD_HP_SCALE = 0.6
export const WILD_DMG_SCALE = 0.52
export const WILD_MIN_HP = 8
export const WILD_MIN_HIT = 2
export const REST_HEAL_PCT = 0.4
export const REWARD_CHOICES = 1
export const CLIMB_WIN_STARS = 5

export const CLIMB_CONFIG = {
  FLOORS,
  LANES,
  CORES,
  DRAW,
  HAND_CAP,
  HOPES,
  HOPE_HEARTS,
  HERO_HP_BONUS,
  WILD_HP_SCALE,
  WILD_DMG_SCALE,
  WILD_MIN_HP,
  WILD_MIN_HIT,
  REST_HEAL_PCT,
  REWARD_CHOICES,
  CLIMB_WIN_STARS,
} as const

export type ClimbConfig = typeof CLIMB_CONFIG
