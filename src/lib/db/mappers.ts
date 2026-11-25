import type {
  Activity,
  ActivityType,
  CareAction,
  Child,
  Completion,
  Creature,
  CreatureAdventure,
  CreatureCareEvent,
  DayOfWeek,
  FamilyGoal,
  MiniAppId,
  SpendKind,
  StarSpend,
  TimeBlock,
} from '../../types'

export type ChildRow = {
  id: string
  family_id: string
  name: string
  avatar: string
  color: string
}

export type ActivityRow = {
  id: string
  family_id: string
  type: ActivityType
  title: string
  description: string | null
  time_block: TimeBlock
  days: DayOfWeek[]
  icon: string
  stars: number | null
  time: string | null
}

export type AssigneeRow = { activity_id: string; child_id: string; family_id: string }
export type CompletionRow = {
  activity_id: string
  child_id: string
  date: string
  family_id: string
}

export function mapChild(row: ChildRow): Child {
  return { id: row.id, name: row.name, avatar: row.avatar, color: row.color }
}

export function mapActivity(row: ActivityRow, assignees: string[]): Activity {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    description: row.description ?? undefined,
    timeBlock: row.time_block,
    days: row.days ?? [],
    icon: row.icon,
    stars: row.stars ?? undefined,
    time: row.time ?? undefined,
    assignees,
  }
}

export function mapCompletion(row: CompletionRow): Completion {
  return { activityId: row.activity_id, childId: row.child_id, date: row.date }
}

export function activityToRow(familyId: string, a: Activity): ActivityRow {
  return {
    id: a.id,
    family_id: familyId,
    type: a.type,
    title: a.title,
    description: a.description ?? null,
    time_block: a.timeBlock,
    days: a.days,
    icon: a.icon,
    stars: a.stars ?? null,
    time: a.time ?? null,
  }
}

export function isMiniAppId(v: string): v is MiniAppId {
  return (
    v === 'quests' ||
    v === 'focus' ||
    v === 'days' ||
    v === 'creature' ||
    v === 'cafe' ||
    v === 'read' ||
    v === 'spell'
  )
}

// ---------------------------------------------------------------------------
// Goals + ledger (BAK-341)
// ---------------------------------------------------------------------------

export type FamilyGoalRow = {
  id: string
  family_id: string
  title: string
  description: string | null
  icon: string
  cost: number
  created_at: string
  redeemed_at: string | null
}

export type StarSpendRow = {
  id: string
  family_id: string
  kind: SpendKind
  ref_id: string
  cost: number
  date: string
  child_id: string | null
  created_at: string
}

export type StarStatsRow = {
  family_id: string
  total_stars_earned: number
  completion_history: Record<string, number>
  streak_awarded_dates: Record<string, true>
  current_streak: number
  longest_streak: number
  bonus_by_date: Record<string, Record<string, number>>
  updated_at: string
}

export function mapFamilyGoal(row: FamilyGoalRow): FamilyGoal {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    icon: row.icon,
    cost: row.cost,
    createdAt: row.created_at,
    redeemedAt: row.redeemed_at ?? undefined,
  }
}

export function familyGoalToRow(familyId: string, goal: FamilyGoal): FamilyGoalRow {
  return {
    id: goal.id,
    family_id: familyId,
    title: goal.title,
    description: goal.description ?? null,
    icon: goal.icon,
    cost: goal.cost,
    created_at: goal.createdAt,
    redeemed_at: goal.redeemedAt ?? null,
  }
}

export function mapStarSpend(row: StarSpendRow): StarSpend {
  return {
    id: row.id,
    kind: row.kind,
    refId: row.ref_id,
    cost: row.cost,
    date: row.date,
    childId: row.child_id ?? undefined,
  }
}

export function starSpendToRow(familyId: string, spend: StarSpend): StarSpendRow {
  return {
    id: spend.id,
    family_id: familyId,
    kind: spend.kind,
    ref_id: spend.refId,
    cost: spend.cost,
    date: spend.date,
    child_id: spend.childId ?? null,
    created_at: new Date().toISOString(),
  }
}

export interface StarStatsPayload {
  totalStarsEarned: number
  completionHistory: Record<string, number>
  streakAwardedDates: Record<string, true>
  currentStreak: number
  longestStreak: number
  bonusByDate: Record<string, Record<string, number>>
}

export function mapStarStats(row: StarStatsRow): StarStatsPayload {
  return {
    totalStarsEarned: row.total_stars_earned,
    completionHistory: row.completion_history ?? {},
    streakAwardedDates: row.streak_awarded_dates ?? {},
    currentStreak: row.current_streak,
    longestStreak: row.longest_streak,
    bonusByDate: row.bonus_by_date ?? {},
  }
}

export function starStatsToRow(familyId: string, stats: StarStatsPayload): StarStatsRow {
  return {
    family_id: familyId,
    total_stars_earned: stats.totalStarsEarned,
    completion_history: stats.completionHistory,
    streak_awarded_dates: stats.streakAwardedDates,
    current_streak: stats.currentStreak,
    longest_streak: stats.longestStreak,
    bonus_by_date: stats.bonusByDate,
    updated_at: new Date().toISOString(),
  }
}

// ---------------------------------------------------------------------------
// Creatures (BAK-341)
// ---------------------------------------------------------------------------

export type CreatureRow = {
  id: string
  family_id: string
  child_id: string
  species_key: string
  name: string
  created_at: string
}

export type CreatureCareEventRow = {
  id: string
  family_id: string
  creature_id: string
  action: CareAction
  at: string
}

export type CreatureAdventureRow = {
  id: string
  family_id: string
  creature_id: string
  destination_key: string
  departed_at: string
  duration_hours: number
  seed: string
}

export type CreaturePostcardSeenRow = {
  family_id: string
  adventure_id: string
}

export function mapCreature(row: CreatureRow): Creature {
  return {
    id: row.id,
    childId: row.child_id,
    speciesKey: row.species_key,
    name: row.name,
    createdAt: row.created_at,
  }
}

export function creatureToRow(familyId: string, creature: Creature): CreatureRow {
  return {
    id: creature.id,
    family_id: familyId,
    child_id: creature.childId,
    species_key: creature.speciesKey,
    name: creature.name,
    created_at: creature.createdAt,
  }
}

export function mapCreatureCareEvent(row: CreatureCareEventRow): CreatureCareEvent {
  return {
    id: row.id,
    creatureId: row.creature_id,
    action: row.action,
    at: row.at,
  }
}

export function creatureCareEventToRow(
  familyId: string,
  event: CreatureCareEvent,
): CreatureCareEventRow {
  return {
    id: event.id,
    family_id: familyId,
    creature_id: event.creatureId,
    action: event.action,
    at: event.at,
  }
}

export function mapCreatureAdventure(row: CreatureAdventureRow): CreatureAdventure {
  return {
    id: row.id,
    creatureId: row.creature_id,
    destinationKey: row.destination_key,
    departedAt: row.departed_at,
    durationHours: Number(row.duration_hours),
    seed: row.seed,
  }
}

export function creatureAdventureToRow(
  familyId: string,
  adventure: CreatureAdventure,
): CreatureAdventureRow {
  return {
    id: adventure.id,
    family_id: familyId,
    creature_id: adventure.creatureId,
    destination_key: adventure.destinationKey,
    departed_at: adventure.departedAt,
    duration_hours: adventure.durationHours,
    seed: adventure.seed,
  }
}
