import type { Activity, Child, Creature, Family } from '../types'
import { AVATAR_OPTIONS } from './avatars'
import { MC, MC_BLOCKS } from '../design-system/tokens'

/** The single implicit local family (replaced by real auth in BAK-141). */
export const SEED_FAMILY: Family = { id: 'local-family', name: 'The Crew' }

export const SEED_CHILDREN: Child[] = [
  { id: 'leo', name: 'Leo', avatar: AVATAR_OPTIONS[4].src, color: MC.core },
  { id: 'mia', name: 'Mia', avatar: AVATAR_OPTIONS[1].src, color: MC.gold },
  { id: 'sam', name: 'Sam', avatar: AVATAR_OPTIONS[3].src, color: MC_BLOCKS.afternoon },
]

/** Demo companions so Quests rail + assignee dots show sprites without the adopt flow. */
export const SEED_CREATURES: Creature[] = [
  { id: 'cr_leo', childId: 'leo', speciesKey: 'sabertiger', name: 'Stripe', createdAt: '2026-08-01T00:00:00.000Z' },
  { id: 'cr_mia', childId: 'mia', speciesKey: 'gearwolf', name: 'Bolt', createdAt: '2026-08-01T00:00:00.000Z' },
  { id: 'cr_sam', childId: 'sam', speciesKey: 'sabertiger', name: 'Fang', createdAt: '2026-08-01T00:00:00.000Z' },
]

const everyDay = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] as const

export const SEED_ACTIVITIES: Activity[] = [
  { id: 'a_teeth_am', type: 'TASK', title: 'Brush Teeth', icon: '🪥', timeBlock: 'MORNING', days: [...everyDay], stars: 5, assignees: ['leo', 'mia', 'sam'] },
  { id: 'a_bed', type: 'TASK', title: 'Make Bed', icon: '🛏️', timeBlock: 'MORNING', days: [...weekdays], stars: 5, assignees: ['leo', 'mia'] },
  { id: 'a_dress', type: 'TASK', title: 'Get Dressed', icon: '👕', timeBlock: 'MORNING', days: [...weekdays], stars: 5, assignees: ['leo', 'mia', 'sam'] },
  { id: 'a_homework', type: 'TASK', title: 'Homework', icon: '📚', timeBlock: 'AFTERNOON', days: [...weekdays], stars: 10, assignees: ['leo', 'mia'] },
  { id: 'a_soccer', type: 'EVENT', title: 'Soccer Practice', icon: '⚽', timeBlock: 'AFTERNOON', days: ['Tue', 'Thu'], time: '16:30', assignees: ['leo'] },
  { id: 'a_tidy', type: 'TASK', title: 'Tidy Room', icon: '🧸', timeBlock: 'AFTERNOON', days: [...everyDay], stars: 10, assignees: ['leo', 'mia', 'sam'] },
  { id: 'a_teeth_pm', type: 'TASK', title: 'Brush Teeth', icon: '🪥', timeBlock: 'BEDTIME', days: [...everyDay], stars: 5, assignees: ['leo', 'mia', 'sam'] },
  { id: 'a_read', type: 'TASK', title: 'Read a Book', icon: '📖', timeBlock: 'BEDTIME', days: [...everyDay], stars: 10, assignees: ['leo', 'mia', 'sam'] },
]
