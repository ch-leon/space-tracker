import type { Reward } from '../../types'

/**
 * Static rewards catalog — the seam the future avatar shop generalises (per BAK-128).
 * Deliberately code, not data: a fixed, curated set a parent has already approved.
 */
export const CB_REWARDS: readonly Reward[] = [
  { id: 'screen15', category: 'TREAT', title: '15 min screen time', description: 'Tablet or telly — your pick.', icon: '📺', cost: 25 },
  { id: 'dessert', category: 'TREAT', title: 'Choose dessert', description: "You pick tonight's pudding.", icon: '🍨', cost: 30 },
  { id: 'staylate', category: 'TREAT', title: 'Stay up +30 min', description: 'One night, later bedtime.', icon: '🌙', cost: 50 },
  { id: 'movie', category: 'TREAT', title: 'Movie night pick', description: 'You choose the family film.', icon: '🎬', cost: 60 },
  { id: 'cape', category: 'UNLOCK', title: 'Hero cape', description: 'Your hero wears it all over the app.', icon: '🦸', cost: 80, oneTime: true },
  { id: 'goldship', category: 'UNLOCK', title: 'Golden rocket', description: 'Fly it on your Focus missions.', icon: '🚀', cost: 120, oneTime: true },
  { id: 'outing', category: 'BIG', title: 'Day out', description: 'Park, zoo or pool trip.', icon: '🎡', cost: 150 },
  { id: 'toy', category: 'BIG', title: 'New toy', description: 'A small toy from the shop.', icon: '🧸', cost: 200 },
]

export const CATEGORY_LABEL: Record<Reward['category'], string> = {
  TREAT: 'TREATS',
  UNLOCK: 'UNLOCKS',
  BIG: 'BIG REWARDS',
}

export const CATEGORY_ORDER: readonly Reward['category'][] = ['TREAT', 'UNLOCK', 'BIG']
