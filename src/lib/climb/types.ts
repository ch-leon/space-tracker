import type { Souvenir } from '../../types'

export type NodeKind = 'gate' | 'fight' | 'crystal' | 'treasure' | 'camp' | 'elite' | 'titan'

export interface ClimbNode {
  id: string
  floor: number
  lane: number
  kind: NodeKind
  links: string[]
}

export interface ClimbMap {
  floors: ClimbNode[][]
}

export type Intent =
  | { kind: 'hit'; amount: number; times?: number }
  | { kind: 'hide'; amount: number }
  | { kind: 'grow'; amount: number }
  | { kind: 'trick'; status: 'weak' | 'vulnerable'; turns: number }
  | { kind: 'hit-hide'; hit: number; block: number; times?: number }

export type Effect =
  | { kind: 'damage'; amount: number; times?: number }
  | { kind: 'block'; amount: number }
  | { kind: 'draw'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'energy'; amount: number }
  | { kind: 'nextEnergy'; amount: number }
  | { kind: 'strength'; amount: number }

export interface CardDef {
  id: string
  name: string
  icon: string
  cost: number
  effects: Effect[]
  upgradedEffects: Effect[]
  quiz?: string
  quizBonus?: Effect[]
  upgradedQuizBonus?: Effect[]
}

export interface CardInstance {
  iid: string
  cardId: string
  upgraded: boolean
}

export interface WildDef {
  key: string
  name: string
  emoji: string
  color?: string
  maxHp: number
  pattern: Intent[]
  tier: 'normal' | 'elite' | 'titan'
  spriteDir?: string
}

export interface QuizPicture {
  picture: string
  voice: string
}

export type QuizSubject = 'counting' | 'shapes' | 'letters' | 'animals'

export interface QuizDef {
  id: string
  subject: QuizSubject | string
  pictureKind: string
  prompt: string
  choices: QuizPicture[]
  answer: number
  voicePrompt: string
  voiceExplain: string
  sticker?: string
}

export interface SpeciesDeck {
  subject: QuizSubject | string
  starter: readonly string[]
}

export interface CombatState {
  kind: 'fight' | 'titan'
  wild: WildDef
  wildHp: number
  wildBlock: number
  heroHp: number
  heroMaxHp: number
  heroBlock: number
  cores: number
  hand: CardInstance[]
  draw: CardInstance[]
  discard: CardInstance[]
  intentIndex: number
  weak: number
  vulnerable: number
  hopes: number
}

export interface RunState {
  childId?: string
  creatureId?: string
  speciesKey?: string
  seed?: string
  rngState: number
  floor: number
  nodeId: string
  visited: string[]
  hearts: number
  maxHearts: number
  hopes: number
  deck: CardInstance[]
  souvenirKeys: string[]
  quizzesAsked: number
  quizzesCorrect: number
}

export interface ClimbContent {
  cards: readonly CardDef[]
  decks: Readonly<Record<string, SpeciesDeck>>
  wilds: readonly WildDef[]
  quizzes: readonly QuizDef[]
  souvenirs: readonly Souvenir[]
}

export interface ClimbRunDoc {
  logId: string
  run: RunState
  map: ClimbMap
  combat: CombatState | null
  screen: 'map' | 'fight' | 'reward' | 'crystal' | 'treasure' | 'camp' | 'postcard'
  tutorialStep: number
}

export interface ClimbLogEntry {
  id: string
  childId: string
  creatureId: string
  speciesKey: string
  seed: string
  startedAt: string
  endedAt?: string
  outcome?: 'won' | 'lost' | 'abandoned'
  starsAwarded: number
  souvenirKeys: string[]
  quizzesAsked: number
  quizzesCorrect: number
}
