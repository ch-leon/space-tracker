import type { MiniAppId } from '../../types'

export interface NavItem {
  id: MiniAppId | 'goals' | 'shop' | 'family'
  label: string
  icon: string
  path: string
}

/** Mini-app nav entries, keyed so order always matches AppSettings' canonical order. */
export const MINI_APP_NAV: Record<MiniAppId, NavItem> = {
  quests: { id: 'quests', label: 'Quests', icon: '\ud83d\ude80', path: '/quests' },
  focus: { id: 'focus', label: 'Focus', icon: '\u23f1\ufe0f', path: '/focus' },
  days: { id: 'days', label: 'Days', icon: '\ud83d\uddd3\ufe0f', path: '/days' },
  creature: { id: 'creature', label: 'Creature', icon: '\ud83d\udc3e', path: '/creature' },
  cafe: { id: 'cafe', label: 'Cafe', icon: '\ud83c\udf54', path: '/cafe' },
}

/** Always-on nav entries \u2014 not gated by the mini-app toggle. */
export const GOALS_NAV: NavItem = { id: 'goals', label: 'Goals', icon: '\u2b50', path: '/goals' }
export const SHOP_NAV: NavItem = { id: 'shop', label: 'Shop', icon: '\ud83d\uded2', path: '/shop' }
export const FAMILY_NAV: NavItem = { id: 'family', label: 'Family', icon: '\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67', path: '/family' }
