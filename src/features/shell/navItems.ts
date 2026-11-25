import type { MiniAppId } from '../../types'

export interface NavItem {
  id: MiniAppId | 'goals' | 'shop' | 'family'
  label: string
  icon: string
  path: string
}

/** Mini-app nav entries, keyed so order always matches AppSettings' canonical order. */
export const MINI_APP_NAV: Record<MiniAppId, NavItem> = {
  quests: { id: 'quests', label: 'Quests', icon: '🚀', path: '/quests' },
  focus: { id: 'focus', label: 'Focus', icon: '⏱️', path: '/focus' },
  days: { id: 'days', label: 'Days', icon: '🗓️', path: '/days' },
  creature: { id: 'creature', label: 'Creature', icon: '🐾', path: '/creature' },
  cafe: { id: 'cafe', label: 'Cafe', icon: '🍔', path: '/cafe' },
  read: { id: 'read', label: 'Read', icon: '📖', path: '/read' },
  spell: { id: 'spell', label: 'Spell', icon: '🪄', path: '/spell' },
}

/** Always-on nav entries — not gated by the mini-app toggle. */
export const GOALS_NAV: NavItem = { id: 'goals', label: 'Goals', icon: '⭐', path: '/goals' }
export const SHOP_NAV: NavItem = { id: 'shop', label: 'Shop', icon: '🛒', path: '/shop' }
export const FAMILY_NAV: NavItem = { id: 'family', label: 'Family', icon: '👨‍👩‍👧', path: '/family' }
