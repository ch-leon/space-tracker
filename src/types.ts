// Domain model. Shared across contexts, screens, and (later) the Supabase adapter.

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'
export const DAYS: readonly DayOfWeek[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export type TimeBlock = 'MORNING' | 'AFTERNOON' | 'BEDTIME'
export const TIME_BLOCKS: readonly TimeBlock[] = ['MORNING', 'AFTERNOON', 'BEDTIME']

export type ActivityType = 'TASK' | 'EVENT'

export interface Family {
  id: string
  name: string
}

export interface Child {
  id: string
  name: string
  avatar: string
  color: string
}

export interface Activity {
  id: string
  type: ActivityType
  title: string
  description?: string
  timeBlock: TimeBlock
  days: DayOfWeek[]
  icon: string
  /** Task reward (undefined for events). */
  stars?: number
  /** Event time chip, e.g. "17:00" (undefined for tasks). */
  time?: string
  assignees: string[]
}

/** A single child completing a single activity on a single date (YYYY-MM-DD). */
export interface Completion {
  activityId: string
  childId: string
  date: string
}

export type BonusSource = 'FOCUS' | 'DAYS'

/** Focus/Days star award feeding the daily jar + lifetime bank. */
export interface BonusStarEvent {
  id: string
  source: BonusSource
  childId: string
  stars: number
  date: string
  meta?: string
}

/** A big shared prize the family saves toward together. Progress is the sum of its pledges. */
export interface FamilyGoal {
  id: string
  title: string
  description?: string
  icon: string
  cost: number
  /** ISO timestamp. */
  createdAt: string
  /** Stamped when a parent taps WE DID IT — also the archive marker. */
  redeemedAt?: string
}

/** Derived from `redeemedAt` + the pledge total. Never stored. */
export type GoalStatus = 'ACTIVE' | 'REACHED' | 'REDEEMED'

export type SpendKind = 'PURCHASE' | 'PLEDGE' | 'CARE'

/**
 * Append-only. Every way a star leaves the bank, in ONE list — so `totalSpent` is the sum
 * of a single collection and a future spend kind cannot be silently left out of it.
 */
export interface StarSpend {
  id: string
  kind: SpendKind
  /** PURCHASE -> rewardId · PLEDGE -> goalId · CARE -> CareAction. */
  refId: string
  cost: number
  /** YYYY-MM-DD. */
  date: string
  /**
   * Hero who paid. New Shop PURCHASE rows and PLEDGE rows set this.
   * Historical spends may omit it; those rows stay unattributed.
   */
  childId?: string
}

/** A PLEDGE-kind spend, with `childId` narrowed to always-present. */
export type Pledge = StarSpend & { kind: 'PLEDGE'; childId: string }

export type CareAction = 'feed' | 'clean' | 'train'

/** A child's companion creature. One per child in v1; the shape allows more later. */
export interface Creature {
  id: string
  childId: string
  speciesKey: string
  name: string
  /** ISO timestamp — also the decay origin for stats never cared for. */
  createdAt: string
}

/** Append-only care log entry. Stats are derived from these, never stored. */
export interface CreatureCareEvent {
  id: string
  creatureId: string
  action: CareAction
  /** ISO timestamp. */
  at: string
}

export type SouvenirRarity = 'common' | 'uncommon' | 'rare'

/** A collectible brought home from an adventure. Emoji-first; spriteUrl when art lands. */
export interface Souvenir {
  key: string
  name: string
  emoji: string
  flavor: string
  rarity: SouvenirRarity
  spriteUrl?: string
}

/** Append-only adventure log entry. Trip state, story, and souvenir all derive from it. */
export interface CreatureAdventure {
  id: string
  creatureId: string
  destinationKey: string
  /** ISO timestamp of departure. */
  departedAt: string
  durationHours: number
  /** Fixed at departure; story + souvenir derive deterministically from it. */
  seed: string
}

export type RewardCategory = 'TREAT' | 'UNLOCK' | 'BIG'

export interface Reward {
  id: string
  category: RewardCategory
  title: string
  description: string
  icon: string
  cost: number
  /** One-time unlocks stay unlocked; repeatable rewards can be bought again. */
  oneTime?: boolean
}

export interface DailyProgress {
  date: string
  pct: number
}

export interface DailyVariety {
  date: string
  isLucky: boolean
  goalMultiplier: number
  bonusMultiplier: number
}

export type MiniAppId = 'quests' | 'focus' | 'days' | 'creature' | 'cafe' | 'read' | 'spell'

/** Days "Time Explorer" sticker sets — registry in src/features/days/dayStickers.ts. */
export type StickerSetId = 'classic' | 'space' | 'autumn' | 'birthday'
/** Parent setting: `auto` follows the calendar month; an id pins one set. */
export type StickerSeason = 'auto' | StickerSetId
