import { describe, expect, it } from 'vitest'
import {
  canPlay,
  endTurn,
  playCard,
  resolveQuiz,
  scaleWild,
  startFight,
  type CombatContent,
  type FightState,
} from './combat'
import {
  CLIMB_CONFIG,
  CORES,
  DRAW,
  HAND_CAP,
  HOPE_HEARTS,
  WILD_DMG_SCALE,
  WILD_HP_SCALE,
  WILD_MIN_HIT,
  WILD_MIN_HP,
} from './config'
import { mulberry32 } from './rng'
import type { CardDef, CardInstance, Intent, RunState, WildDef } from './types'

function card(partial: Partial<CardDef> & Pick<CardDef, 'id' | 'effects'>): CardDef {
  return {
    name: partial.name ?? partial.id,
    icon: partial.icon ?? '⚔️',
    cost: partial.cost ?? 1,
    upgradedEffects: partial.upgradedEffects ?? partial.effects,
    ...partial,
  }
}

function instance(cardId: string, iid = cardId, upgraded = false): CardInstance {
  return { iid, cardId, upgraded }
}

function contentOf(cards: CardDef[]): CombatContent {
  return { cards }
}

function wild(partial: Partial<WildDef> = {}): WildDef {
  return {
    key: 'scrapmouse',
    name: 'Scrapmouse',
    emoji: '🐭',
    maxHp: 40,
    pattern: [{ kind: 'hide', amount: 4 }],
    tier: 'normal',
    ...partial,
  }
}

function run(partial: Partial<Pick<RunState, 'hearts' | 'maxHearts' | 'hopes' | 'deck' | 'floor'>> = {}): Pick<
  RunState,
  'hearts' | 'maxHearts' | 'hopes' | 'deck' | 'floor'
> {
  return {
    hearts: 30,
    maxHearts: 80,
    hopes: 2,
    deck: [instance('strike', 's1'), instance('guard', 'g1'), instance('strike', 's2'), instance('guard', 'g2'), instance('strike', 's3')],
    floor: 1,
    ...partial,
  }
}

const starterCards: CardDef[] = [
  card({ id: 'strike', cost: 1, effects: [{ kind: 'damage', amount: 6 }] }),
  card({ id: 'guard', cost: 1, effects: [{ kind: 'block', amount: 5 }] }),
  card({ id: 'pricey', cost: 4, effects: [{ kind: 'damage', amount: 20 }] }),
  card({
    id: 'crystal-carry',
    cost: 1,
    effects: [{ kind: 'damage', amount: 4 }],
    quiz: 'count-1',
    quizBonus: [{ kind: 'block', amount: 4 }],
    upgradedQuizBonus: [{ kind: 'block', amount: 6 }],
  }),
  card({ id: 'study', cost: 1, effects: [{ kind: 'draw', amount: 5 }] }),
  card({ id: 'nap', cost: 1, effects: [{ kind: 'heal', amount: 6 }] }),
  card({ id: 'spark', cost: 1, effects: [{ kind: 'energy', amount: 2 }] }),
  card({ id: 'core-spark', cost: 1, effects: [{ kind: 'nextEnergy', amount: 1 }] }),
  card({ id: 'flex', cost: 1, effects: [{ kind: 'strength', amount: 3 }] }),
  card({ id: 'jab', cost: 0, effects: [{ kind: 'damage', amount: 4 }] }),
]

const content = contentOf(starterCards)

function fight(options: {
  deck?: CardInstance[]
  wild?: Partial<WildDef>
  floor?: number
  hearts?: number
  hopes?: number
  seed?: number
} = {}): FightState {
  return startFight(
    run({
      deck: options.deck ?? [instance('strike', 's1'), instance('guard', 'g1'), instance('jab', 'j1')],
      floor: options.floor ?? 1,
      hearts: options.hearts ?? 30,
      hopes: options.hopes ?? 2,
    }),
    wild(options.wild),
    mulberry32(options.seed ?? 1),
  )
}

function withHand(state: FightState, hand: CardInstance[], extras: Partial<FightState> = {}): FightState {
  const handIds = new Set(hand.map((card) => card.iid))
  return {
    ...state,
    hand,
    draw: state.draw.filter((card) => !handIds.has(card.iid)),
    discard: state.discard.filter((card) => !handIds.has(card.iid)),
    ...extras,
  }
}

describe('Climb C2 scaleWild', () => {
  it('yields configured HP and damage minimums from C1 config', () => {
    const scaled = scaleWild(
      wild({
        maxHp: 1,
        pattern: [
          { kind: 'hit', amount: 1 },
          { kind: 'hit', amount: 1, times: 2 },
          { kind: 'hit-hide', hit: 1, block: 3 },
        ],
      }),
      0,
    )

    expect(scaled.maxHp).toBe(WILD_MIN_HP)
    expect(scaled.pattern[0]).toEqual({ kind: 'hit', amount: WILD_MIN_HIT })
    expect(scaled.pattern[1]).toEqual({ kind: 'hit', amount: WILD_MIN_HIT, times: 2 })
    expect(scaled.pattern[2]).toEqual({ kind: 'hit-hide', hit: WILD_MIN_HIT, block: 3 })
    expect(scaled.maxHp).toBe(CLIMB_CONFIG.WILD_MIN_HP)
  })

  it('applies HP and damage multipliers plus floor extras without changing non-damage intents', () => {
    const pattern: Intent[] = [
      { kind: 'hit', amount: 10 },
      { kind: 'hide', amount: 6 },
      { kind: 'grow', amount: 2 },
      { kind: 'trick', status: 'weak', turns: 1 },
    ]
    const normal = scaleWild(wild({ maxHp: 100, pattern, tier: 'normal' }), 3)
    const elite = scaleWild(wild({ maxHp: 100, pattern, tier: 'elite' }), 4)

    expect(normal.maxHp).toBe(Math.max(WILD_MIN_HP, Math.round((100 + Math.floor(3 / 3)) * WILD_HP_SCALE)))
    expect(elite.maxHp).toBe(Math.max(WILD_MIN_HP, Math.round((100 + Math.floor(4 / 2)) * WILD_HP_SCALE)))
    expect(normal.pattern[0]).toEqual({ kind: 'hit', amount: Math.max(WILD_MIN_HIT, Math.round(10 * WILD_DMG_SCALE)) })
    expect(normal.pattern[1]).toEqual({ kind: 'hide', amount: 6 })
    expect(normal.pattern[2]).toEqual({ kind: 'grow', amount: 2 })
    expect(normal.pattern[3]).toEqual({ kind: 'trick', status: 'weak', turns: 1 })
  })
})

describe('Climb C2 card play', () => {
  it('spends Cores for an affordable card and applies declared effects', () => {
    const started = withHand(fight({ deck: [instance('strike', 's1'), instance('guard', 'g1')] }), [instance('strike', 's1')])
    const afterStrike = playCard(started, 's1', content, mulberry32(2))

    expect(canPlay(started, 's1', content)).toBe(true)
    expect(afterStrike.cores).toBe(started.cores - 1)
    expect(afterStrike.wildHp).toBe(started.wildHp - 6)
    expect(afterStrike.hand.find((card) => card.iid === 's1')).toBeUndefined()
    expect(afterStrike.discard.some((card) => card.iid === 's1')).toBe(true)
    expect(started.cores).toBe(CORES)

    const guarded = playCard(
      withHand(afterStrike, [instance('guard', 'g1')], { cores: CORES }),
      'g1',
      content,
      mulberry32(3),
    )
    expect(guarded.heroBlock).toBe(5)

    const healed = playCard(
      withHand(started, [instance('nap', 'n1')], { heroHp: 10, cores: CORES }),
      'n1',
      content,
      mulberry32(4),
    )
    expect(healed.heroHp).toBe(16)

    const sparked = playCard(withHand(started, [instance('spark', 'e1')]), 'e1', content, mulberry32(5))
    expect(sparked.cores).toBe(started.cores - 1 + 2)

    const flexed = playCard(withHand(started, [instance('flex', 'f1'), instance('jab', 'j1')]), 'f1', content, mulberry32(6))
    const jabbed = playCard(flexed, 'j1', content, mulberry32(7))
    expect(jabbed.wildHp).toBe(flexed.wildHp - 7)
  })

  it('refuses unaffordable play as a no-op with unchanged Core count', () => {
    const started = withHand(fight({ deck: [instance('pricey', 'p1')] }), [instance('pricey', 'p1')])
    const refused = playCard(started, 'p1', content, mulberry32(8))

    expect(canPlay(started, 'p1', content)).toBe(false)
    expect(refused).toBe(started)
    expect(refused.cores).toBe(started.cores)
    expect(refused.wildHp).toBe(started.wildHp)
    expect(refused.hand).toEqual(started.hand)
  })
})

describe('Climb C2 block and statuses', () => {
  it('lets Block absorb damage then resets it on the hero turn', () => {
    const started = withHand(
      fight({
        wild: { pattern: [{ kind: 'hit', amount: 20 }], maxHp: 40 },
        deck: [instance('guard', 'g1')],
      }),
      [instance('guard', 'g1')],
    )
    const blocked = playCard(started, 'g1', content, mulberry32(9))
    expect(blocked.heroBlock).toBe(5)

    const afterWild = endTurn(blocked, mulberry32(10))
    const incoming = Math.max(WILD_MIN_HIT, Math.round(20 * WILD_DMG_SCALE))
    expect(afterWild.heroBlock).toBe(0)
    expect(afterWild.heroHp).toBe(blocked.heroHp - (incoming - 5))
  })

  it('applies Weak times 0.75 and Vulnerable times 1.5 and ticks them down', () => {
    const started = withHand(
      fight({
        wild: {
          maxHp: 80,
          pattern: [
            { kind: 'trick', status: 'weak', turns: 2 },
            { kind: 'hide', amount: 1 },
          ],
        },
        deck: [instance('jab', 'j1'), instance('jab', 'j2'), instance('jab', 'j3')],
      }),
      [instance('jab', 'j1')],
    )

    const afterTrick = endTurn(started, mulberry32(11))
    expect(afterTrick.weak).toBe(2)

    const weakHit = playCard(withHand(afterTrick, [instance('jab', 'j1')]), 'j1', content, mulberry32(12))
    expect(weakHit.wildHp).toBe(afterTrick.wildHp - Math.floor(4 * 0.75))

    const afterHeroTurn = endTurn(weakHit, mulberry32(13))
    expect(afterHeroTurn.weak).toBe(1)

    const titan = withHand(
      fight({
        wild: { key: 'origin-titan', name: 'Origin Titan', emoji: '🐲', tier: 'titan', maxHp: 80, pattern: [{ kind: 'hide', amount: 1 }] },
        deck: [instance('jab', 'j1')],
      }),
      [instance('jab', 'j1')],
    )
    expect(titan.quiz).toEqual({ kind: 'titan' })
    const exposed = resolveQuiz(titan, 'titan', true, content, mulberry32(14))
    expect(exposed.vulnerable).toBe(2)
    expect(exposed.quiz).toBeNull()

    const vulnHit = playCard(exposed, 'j1', content, mulberry32(15))
    expect(vulnHit.wildHp).toBe(exposed.wildHp - Math.floor(4 * 1.5))

    const afterWild = endTurn(vulnHit, mulberry32(16))
    expect(afterWild.vulnerable).toBe(1)
  })
})

describe('Climb C2 intents', () => {
  it('cycles wild intents in pattern order', () => {
    const pattern: Intent[] = [
      { kind: 'hide', amount: 3 },
      { kind: 'grow', amount: 2 },
      { kind: 'trick', status: 'vulnerable', turns: 1 },
    ]
    let state = fight({
      wild: { pattern, maxHp: 20 },
      deck: [instance('jab', 'j1')],
    })
    expect(state.intentIndex).toBe(0)

    state = endTurn(state, mulberry32(20))
    expect(state.intentIndex).toBe(1)
    expect(state.wildBlock).toBe(3)
    expect(state.wildStrength).toBe(0)

    state = endTurn(state, mulberry32(21))
    expect(state.intentIndex).toBe(2)
    expect(state.wildStrength).toBe(2)

    state = endTurn(state, mulberry32(22))
    expect(state.intentIndex).toBe(0)
    expect(state.heroVulnerable).toBe(1)
  })
})

describe('Climb C2 quizzes, hope, and outcomes', () => {
  it('applies Vulnerable 2 on a correct Titan quiz and makes no change when wrong', () => {
    const titan = fight({
      wild: { key: 'origin-titan', name: 'Origin Titan', emoji: '🐲', tier: 'titan', maxHp: 80, pattern: [{ kind: 'hide', amount: 2 }] },
    })
    expect(titan.kind).toBe('titan')
    expect(titan.quiz).toEqual({ kind: 'titan' })

    const wrong = resolveQuiz(titan, 'titan', false, content, mulberry32(30))
    expect(wrong.vulnerable).toBe(0)
    expect(wrong.quiz).toBeNull()
    expect(wrong.wildHp).toBe(titan.wildHp)
    expect(wrong.heroHp).toBe(titan.heroHp)

    const right = resolveQuiz(titan, 'titan', true, content, mulberry32(31))
    expect(right.vulnerable).toBe(2)
    expect(right.quiz).toBeNull()
  })

  it('opens a card quiz after the base effect and applies the bonus only when correct', () => {
    const started = withHand(fight({ deck: [instance('crystal-carry', 'q1')] }), [instance('crystal-carry', 'q1')])
    const asked = playCard(started, 'q1', content, mulberry32(32))
    expect(asked.wildHp).toBe(started.wildHp - 4)
    expect(asked.quiz).toEqual({ kind: 'card', cardIid: 'q1' })
    expect(asked.heroBlock).toBe(0)

    const missed = resolveQuiz(asked, 'card', false, content, mulberry32(33))
    expect(missed.heroBlock).toBe(0)
    expect(missed.quiz).toBeNull()

    const hit = resolveQuiz(asked, 'card', true, content, mulberry32(34))
    expect(hit.heroBlock).toBe(4)
    expect(hit.quiz).toBeNull()
  })

  it('enters hope quiz at 0 Hearts when hopes remain, restores Hearts on a correct hope, and starts a new turn', () => {
    const lethal = withHand(
      fight({
        hearts: 3,
        hopes: 2,
        wild: { pattern: [{ kind: 'hit', amount: 40 }], maxHp: 20 },
        deck: [instance('jab', 'j1')],
      }),
      [instance('jab', 'j1')],
    )
    const dying = endTurn(lethal, mulberry32(40))
    expect(dying.heroHp).toBe(0)
    expect(dying.quiz).toEqual({ kind: 'hope' })
    expect(dying.outcome).toBe('ongoing')
    expect(dying.hopes).toBe(2)

    const saved = resolveQuiz(dying, 'hope', true, content, mulberry32(41))
    expect(saved.heroHp).toBe(HOPE_HEARTS)
    expect(saved.hopes).toBe(1)
    expect(saved.quiz).toBeNull()
    expect(saved.cores).toBe(CORES)
    expect(saved.heroBlock).toBe(0)
    expect(saved.hand.length).toBeLessThanOrEqual(DRAW)
    expect(saved.outcome).toBe('ongoing')
  })

  it('yields defeat when hope is wrong or no hopes remain', () => {
    const lethal = withHand(
      fight({
        hearts: 2,
        hopes: 1,
        wild: { pattern: [{ kind: 'hit', amount: 40 }], maxHp: 20 },
        deck: [instance('jab', 'j1')],
      }),
      [instance('jab', 'j1')],
    )
    const dying = endTurn(lethal, mulberry32(42))
    const missed = resolveQuiz(dying, 'hope', false, content, mulberry32(43))
    expect(missed.outcome).toBe('defeat')
    expect(missed.quiz).toBeNull()

    const lastHope = withHand(
      fight({
        hearts: 2,
        hopes: 0,
        wild: { pattern: [{ kind: 'hit', amount: 40 }], maxHp: 20 },
        deck: [instance('jab', 'j1')],
      }),
      [instance('jab', 'j1')],
    )
    const fallen = endTurn(lastHope, mulberry32(44))
    expect(fallen.outcome).toBe('defeat')
    expect(fallen.quiz).toBeNull()
    expect(fallen.heroHp).toBe(0)
  })

  it('yields victory when the last wild is down', () => {
    const started = withHand(
      fight({
        wild: { maxHp: 8, pattern: [{ kind: 'hide', amount: 1 }] },
        deck: [instance('strike', 's1')],
      }),
      [instance('strike', 's1')],
      { wildHp: 5 },
    )
    const won = playCard(started, 's1', content, mulberry32(45))
    expect(won.wildHp).toBe(0)
    expect(won.outcome).toBe('victory')
  })
})

describe('Climb C2 draw pile', () => {
  it('reshuffles the discard when the draw pile is empty and never exceeds the hand cap', () => {
    const started = fight({ deck: [instance('study', 'd1'), instance('jab', 'j1'), instance('guard', 'g1')] })
    const primed: FightState = {
      ...started,
      cores: CORES,
      hand: [instance('study', 'd1')],
      draw: [],
      discard: [instance('jab', 'j1'), instance('guard', 'g1'), instance('strike', 's1')],
    }
    const drawn = playCard(primed, 'd1', content, mulberry32(50))
    expect(drawn.hand).toHaveLength(3)
    expect(drawn.hand.map((card) => card.iid).sort()).toEqual(['g1', 'j1', 's1'])
    expect(drawn.draw).toHaveLength(0)
    expect(drawn.discard.some((card) => card.iid === 'd1')).toBe(true)

    const capped: FightState = {
      ...started,
      cores: CORES,
      hand: [
        instance('study', 'd1'),
        ...Array.from({ length: 8 }, (_, index) => instance('jab', `keep-${index}`)),
      ],
      draw: [instance('strike', 's1'), instance('guard', 'g1'), instance('jab', 'j1')],
      discard: [],
    }
    const filled = playCard(capped, 'd1', content, mulberry32(51))
    expect(filled.hand).toHaveLength(HAND_CAP)
    expect(filled.hand.find((card) => card.iid === 'd1')).toBeUndefined()
    expect(filled.draw).toHaveLength(1)
  })

  it('applies nextEnergy on the following hero turn', () => {
    const started = withHand(
      fight({
        wild: { pattern: [{ kind: 'hide', amount: 1 }] },
        deck: [instance('core-spark', 'c1')],
      }),
      [instance('core-spark', 'c1')],
    )
    const banked = playCard(started, 'c1', content, mulberry32(52))
    expect(banked.nextEnergy).toBe(1)
    const next = endTurn(banked, mulberry32(53))
    expect(next.cores).toBe(CORES + 1)
    expect(next.nextEnergy).toBe(0)
  })
})
