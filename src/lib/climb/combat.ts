import { CLIMB_CONFIG, type ClimbConfig } from './config'
import { shuffle, type Rng } from './rng'
import type {
  CardDef,
  CardInstance,
  ClimbContent,
  CombatState,
  Effect,
  Intent,
  RunState,
  WildDef,
} from './types'

export type QuizKind = 'card' | 'titan' | 'hope'

export interface FightQuiz {
  kind: QuizKind
  cardIid?: string
}

export type FightOutcome = 'ongoing' | 'victory' | 'defeat'

export interface FightLogLine {
  id: string
  text: string
}

export interface FightState extends CombatState {
  strength: number
  wildStrength: number
  nextEnergy: number
  heroVulnerable: number
  quiz: FightQuiz | null
  outcome: FightOutcome
  log: FightLogLine[]
}

export type CombatContent = Pick<ClimbContent, 'cards'>

function extraHp(def: WildDef, floor: number): number {
  if (def.tier === 'elite') return Math.floor(floor / 2)
  if (def.tier === 'normal') return Math.floor(floor / 3)
  return 0
}

function scaleHit(amount: number, config: ClimbConfig): number {
  return Math.max(config.WILD_MIN_HIT, Math.round(amount * config.WILD_DMG_SCALE))
}

function scaleIntent(intent: Intent, config: ClimbConfig): Intent {
  if (intent.kind === 'hit') {
    return { ...intent, amount: scaleHit(intent.amount, config) }
  }
  if (intent.kind === 'hit-hide') {
    return { ...intent, hit: scaleHit(intent.hit, config) }
  }
  return { ...intent }
}

export function scaleWild(def: WildDef, floor: number, config: ClimbConfig = CLIMB_CONFIG): WildDef {
  return {
    ...def,
    maxHp: Math.max(config.WILD_MIN_HP, Math.round((def.maxHp + extraHp(def, floor)) * config.WILD_HP_SCALE)),
    pattern: def.pattern.map((intent) => scaleIntent(intent, config)),
  }
}

function cloneCard(card: CardInstance): CardInstance {
  return { ...card }
}

function cloneIntent(intent: Intent): Intent {
  return { ...intent }
}

function cloneState(state: FightState): FightState {
  return {
    ...state,
    wild: {
      ...state.wild,
      pattern: state.wild.pattern.map(cloneIntent),
    },
    hand: state.hand.map(cloneCard),
    draw: state.draw.map(cloneCard),
    discard: state.discard.map(cloneCard),
    quiz: state.quiz ? { ...state.quiz } : null,
    log: state.log.map((line) => ({ ...line })),
  }
}

function appendLog(state: FightState, text: string): FightState {
  return {
    ...state,
    log: [...state.log, { id: `log-${state.log.length + 1}`, text }],
  }
}

function cardDef(content: CombatContent, cardId: string): CardDef | undefined {
  return content.cards.find((card) => card.id === cardId)
}

function instanceIn(list: CardInstance[], iid: string): CardInstance | undefined {
  return list.find((card) => card.iid === iid)
}

function effectsOf(def: CardDef, upgraded: boolean, bonus: boolean): Effect[] {
  if (bonus) return upgraded ? (def.upgradedQuizBonus ?? def.quizBonus ?? []) : (def.quizBonus ?? [])
  return upgraded ? def.upgradedEffects : def.effects
}

function heroDamage(base: number, state: FightState): number {
  const multiplied = (base + state.strength) * (state.weak > 0 ? 0.75 : 1) * (state.vulnerable > 0 ? 1.5 : 1)
  return Math.max(0, Math.floor(multiplied))
}

function wildDamage(base: number, state: FightState): number {
  const multiplied = (base + state.wildStrength) * (state.heroVulnerable > 0 ? 1.5 : 1)
  return Math.max(0, Math.floor(multiplied))
}

function absorb(block: number, amount: number): { block: number; damage: number } {
  const absorbed = Math.min(block, amount)
  return { block: block - absorbed, damage: amount - absorbed }
}

function dealToWild(state: FightState, amount: number): FightState {
  if (state.outcome !== 'ongoing' || amount <= 0) return state
  const { block, damage } = absorb(state.wildBlock, amount)
  const wildHp = Math.max(0, state.wildHp - damage)
  const next = { ...state, wildBlock: block, wildHp }
  if (wildHp <= 0) {
    return appendLog({ ...next, outcome: 'victory', quiz: null }, 'victory')
  }
  return next
}

function dealToHero(state: FightState, amount: number): FightState {
  if (state.outcome !== 'ongoing' || amount <= 0) return state
  const { block, damage } = absorb(state.heroBlock, amount)
  return { ...state, heroBlock: block, heroHp: Math.max(0, state.heroHp - damage) }
}

function drawCards(state: FightState, amount: number, rng: Rng, config: ClimbConfig): FightState {
  let next = state
  for (let drawn = 0; drawn < amount; drawn += 1) {
    if (next.hand.length >= config.HAND_CAP) break
    if (next.draw.length === 0) {
      if (next.discard.length === 0) break
      next = {
        ...next,
        draw: shuffle(rng, next.discard),
        discard: [],
      }
    }
    const [card, ...rest] = next.draw
    if (!card) break
    next = {
      ...next,
      draw: rest,
      hand: [...next.hand, card],
    }
  }
  return next
}

function applyEffects(state: FightState, effects: readonly Effect[], rng: Rng, config: ClimbConfig): FightState {
  let next = state
  for (const effect of effects) {
    if (next.outcome !== 'ongoing') break
    const times = effect.kind === 'damage' ? (effect.times ?? 1) : 1
    if (effect.kind === 'damage') {
      for (let hit = 0; hit < times; hit += 1) {
        next = dealToWild(next, heroDamage(effect.amount, next))
        if (next.outcome !== 'ongoing') break
      }
      continue
    }
    if (effect.kind === 'block') {
      next = { ...next, heroBlock: next.heroBlock + effect.amount }
      continue
    }
    if (effect.kind === 'draw') {
      next = drawCards(next, effect.amount, rng, config)
      continue
    }
    if (effect.kind === 'heal') {
      next = { ...next, heroHp: Math.min(next.heroMaxHp, next.heroHp + effect.amount) }
      continue
    }
    if (effect.kind === 'energy') {
      next = { ...next, cores: next.cores + effect.amount }
      continue
    }
    if (effect.kind === 'nextEnergy') {
      next = { ...next, nextEnergy: next.nextEnergy + effect.amount }
      continue
    }
    next = { ...next, strength: next.strength + effect.amount }
  }
  return next
}

function resolveHope(state: FightState): FightState {
  if (state.heroHp > 0 || state.outcome !== 'ongoing') return state
  if (state.hopes > 0) {
    return appendLog({ ...state, quiz: { kind: 'hope' } }, 'hope')
  }
  return appendLog({ ...state, outcome: 'defeat', quiz: null }, 'defeat')
}

export function startHeroTurn(state: FightState, rng: Rng, config: ClimbConfig = CLIMB_CONFIG): FightState {
  if (state.outcome !== 'ongoing' || state.quiz) return state
  const refreshed = {
    ...cloneState(state),
    heroBlock: 0,
    cores: config.CORES + state.nextEnergy,
    nextEnergy: 0,
  }
  return drawCards(refreshed, config.DRAW, rng, config)
}

function resolveIntent(state: FightState, intent: Intent): FightState {
  if (intent.kind === 'hit') {
    const times = intent.times ?? 1
    let next = state
    for (let hit = 0; hit < times; hit += 1) {
      next = dealToHero(next, wildDamage(intent.amount, next))
    }
    return next
  }
  if (intent.kind === 'hide') {
    return { ...state, wildBlock: state.wildBlock + intent.amount }
  }
  if (intent.kind === 'grow') {
    return { ...state, wildStrength: state.wildStrength + intent.amount }
  }
  if (intent.kind === 'trick') {
    if (intent.status === 'weak') return { ...state, weak: state.weak + intent.turns }
    return { ...state, heroVulnerable: state.heroVulnerable + intent.turns }
  }
  const times = intent.times ?? 1
  let next = state
  for (let hit = 0; hit < times; hit += 1) {
    next = dealToHero(next, wildDamage(intent.hit, next))
  }
  return { ...next, wildBlock: next.wildBlock + intent.block }
}

export function wildAct(state: FightState): FightState {
  if (state.outcome !== 'ongoing' || state.quiz) return state
  const pattern = state.wild.pattern
  if (pattern.length === 0) return state
  const intent = pattern[state.intentIndex % pattern.length]
  if (!intent) return state
  let next = resolveIntent({ ...state, wildBlock: 0 }, intent)
  next = {
    ...next,
    intentIndex: (state.intentIndex + 1) % pattern.length,
    vulnerable: Math.max(0, next.vulnerable - 1),
  }
  return appendLog(next, `wild:${intent.kind}`)
}

export function startFight(
  run: Pick<RunState, 'hearts' | 'maxHearts' | 'hopes' | 'deck' | 'floor'>,
  wild: WildDef,
  rng: Rng,
  config: ClimbConfig = CLIMB_CONFIG,
): FightState {
  const scaled = scaleWild(wild, run.floor, config)
  const seeded: FightState = {
    kind: scaled.tier === 'titan' ? 'titan' : 'fight',
    wild: scaled,
    wildHp: scaled.maxHp,
    wildBlock: 0,
    heroHp: run.hearts,
    heroMaxHp: run.maxHearts,
    heroBlock: 0,
    cores: 0,
    hand: [],
    draw: shuffle(
      rng,
      run.deck.map((card) => cloneCard(card)),
    ),
    discard: [],
    intentIndex: 0,
    weak: 0,
    vulnerable: 0,
    hopes: run.hopes,
    strength: 0,
    wildStrength: 0,
    nextEnergy: 0,
    heroVulnerable: 0,
    quiz: null,
    outcome: 'ongoing',
    log: [],
  }
  const opened = startHeroTurn(seeded, rng, config)
  if (opened.kind !== 'titan') return appendLog(opened, 'fight')
  return appendLog({ ...opened, quiz: { kind: 'titan' } }, 'titan-quiz')
}

export function canPlay(state: FightState, cardIid: string, content: CombatContent): boolean {
  if (state.outcome !== 'ongoing' || state.quiz) return false
  const played = instanceIn(state.hand, cardIid)
  if (!played) return false
  const def = cardDef(content, played.cardId)
  return !!def && state.cores >= def.cost
}

export function playCard(
  state: FightState,
  cardIid: string,
  content: CombatContent,
  rng: Rng,
  config: ClimbConfig = CLIMB_CONFIG,
): FightState {
  if (!canPlay(state, cardIid, content)) return state
  const played = instanceIn(state.hand, cardIid)
  const def = played ? cardDef(content, played.cardId) : undefined
  if (!played || !def) return state

  let next = cloneState(state)
  next = {
    ...next,
    cores: next.cores - def.cost,
    hand: next.hand.filter((card) => card.iid !== cardIid),
  }
  next = applyEffects(next, effectsOf(def, played.upgraded, false), rng, config)
  next = { ...next, discard: [...next.discard, cloneCard(played)] }
  next = appendLog(next, `play:${def.id}`)
  if (next.outcome !== 'ongoing') return next
  if (def.quiz) {
    return appendLog({ ...next, quiz: { kind: 'card', cardIid } }, 'card-quiz')
  }
  return next
}

export function resolveQuiz(
  state: FightState,
  kind: QuizKind,
  correct: boolean,
  content: CombatContent,
  rng: Rng,
  config: ClimbConfig = CLIMB_CONFIG,
): FightState {
  if (state.outcome !== 'ongoing' || state.quiz?.kind !== kind) return state
  let next = cloneState(state)
  next = { ...next, quiz: null }

  if (kind === 'titan') {
    if (correct) next = { ...next, vulnerable: next.vulnerable + 2 }
    return appendLog(next, correct ? 'titan-correct' : 'titan-wrong')
  }

  if (kind === 'card') {
    if (correct && state.quiz?.cardIid) {
      const played = instanceIn(next.discard, state.quiz.cardIid) ?? instanceIn(next.hand, state.quiz.cardIid)
      const def = played ? cardDef(content, played.cardId) : undefined
      if (played && def) {
        next = applyEffects(next, effectsOf(def, played.upgraded, true), rng, config)
      }
    }
    return appendLog(next, correct ? 'card-correct' : 'card-wrong')
  }

  if (!correct) {
    return appendLog({ ...next, outcome: 'defeat' }, 'defeat')
  }
  next = {
    ...next,
    heroHp: config.HOPE_HEARTS,
    hopes: Math.max(0, next.hopes - 1),
    heroBlock: 0,
  }
  return appendLog(startHeroTurn(next, rng, config), 'hope-correct')
}

export function endTurn(state: FightState, rng: Rng, config: ClimbConfig = CLIMB_CONFIG): FightState {
  if (state.outcome !== 'ongoing' || state.quiz) return state
  let next = cloneState(state)
  next = {
    ...next,
    weak: Math.max(0, next.weak - 1),
    heroVulnerable: Math.max(0, next.heroVulnerable - 1),
    discard: [...next.discard, ...next.hand],
    hand: [],
  }
  next = appendLog(next, 'end-turn')
  next = wildAct(next)
  if (next.outcome !== 'ongoing') return next
  next = resolveHope(next)
  if (next.quiz || next.outcome !== 'ongoing') return next
  return startHeroTurn(next, rng, config)
}
