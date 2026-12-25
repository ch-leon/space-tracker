import {
  addLayer,
  canStack,
  dealShift,
  getFood,
  priceOf,
  sayOrder,
  SHIFT_LENGTH,
  wantedIndex,
  type AnimalId,
  type Customer,
  type FoodId,
  type Held,
  type LayerId,
} from '../../lib/cafe/menu'
import { isExact, shouldSoftReset } from '../../lib/cafe/checkout'
import type { GameMode } from '../../lib/cafe/types'
import { SEATS } from './world/layout'

/**
 * Runs a shift: who comes in, what they want, and what each tap does. It draws nothing. The 3D
 * room is behind `CafeWorld`, so tests drive a real shift with a stand-in that never waits.
 */
export interface CafeWorld {
  /** Resolves when the customer is sitting down. */
  arrive(seat: number, animal: AnimalId): Promise<void>
  /** Resolves when the customer has flown away. */
  leave(seat: number): Promise<void>
  /** Resolves true on arrival, false if another tap sent the chef somewhere else first. */
  chefToStation(food: FoodId): Promise<boolean>
  chefToSeat(seat: number): Promise<boolean>
  chefHold(held: Held | null): void
  putOnTable(seat: number, index: number, food: Held): void
  /** Resolves when the food is gone. */
  eat(seat: number): Promise<void>
  react(seat: number, mood: 'happy' | 'no' | 'hello'): void
  cook(food: FoodId, state: 'idle' | 'cooking' | 'ready'): void
  openBench(animal: AnimalId): void
  stack(layers: readonly LayerId[], added: LayerId): void
  closeBench(): void
  party(animals: readonly AnimalId[]): void
  /** Everyone out, chef home, ready for a fresh shift. */
  reset(): void
  wait(ms: number): Promise<void>
}

export type SeatStage = 'empty' | 'coming' | 'waiting' | 'eating' | 'paying' | 'leaving'

export interface SeatState {
  stage: SeatStage
  customer: Customer | null
  given: readonly boolean[]
}

export interface GameState {
  phase: 'home' | 'shift' | 'party'
  mode: GameMode
  seats: readonly SeatState[]
  held: Held | null
  cooking: Readonly<Partial<Record<FoodId, 'cooking' | 'ready'>>>
  bench: { seat: number; animal: AnimalId; recipe: readonly LayerId[]; stack: readonly LayerId[]; done: boolean } | null
  till: { seat: number; animal: AnimalId; price: number; picked: readonly number[]; swept: boolean } | null
  served: readonly AnimalId[]
  /** The last thing that was not wanted, so its button can wobble. `n` changes every time. */
  nudge: { key: string; n: number }
  /** What just happened, for screen readers. */
  news: string
}

export interface GameHooks {
  say(text: string): void
  sound(cue: 'pop' | 'unpop' | 'tick' | 'coin' | 'tada' | 'fanfare' | 'whoosh'): void
  /** All five customers are served. */
  onFinish(mode: GameMode): void
}

export const COOK_MS = 3000

const EMPTY_SEAT: SeatState = { stage: 'empty', customer: null, given: [] }

function initial(): GameState {
  return {
    phase: 'home',
    mode: 'match',
    seats: SEATS.map(() => EMPTY_SEAT),
    held: null,
    cooking: {},
    bench: null,
    till: null,
    served: [],
    nudge: { key: '', n: 0 },
    news: '',
  }
}

/** Where the "tap here" arrow should point, for a child who has stopped. */
export function hintFor(state: GameState): string | null {
  if (state.phase !== 'shift') return null
  if (state.bench) {
    const next = state.bench.recipe.find((id, i) =>
      state.mode === 'recipe' ? i === state.bench?.stack.length : !state.bench?.stack.includes(id),
    )
    return next ? `layer-${next}` : null
  }
  if (state.till) return null
  const { held } = state
  if (held) {
    const at = state.seats.findIndex((s) => s.stage === 'waiting' && s.customer && wantedIndex(s.customer.order, s.given, held) >= 0)
    if (at >= 0) return `seat-${at}`
  }
  const paying = state.seats.findIndex((s) => s.stage === 'paying')
  if (paying >= 0) return `seat-${paying}`
  for (const seat of state.seats) {
    if (seat.stage !== 'waiting' || !seat.customer) continue
    const missing = seat.customer.order.find((_, i) => !seat.given[i])
    if (missing) return state.cooking[missing.food] === 'cooking' ? null : `station-${missing.food}`
  }
  return null
}

export class CafeGame {
  private state = initial()
  private listeners = new Set<() => void>()
  private queue: Customer[] = []
  /** Bumped when a shift starts or stops, so anything still walking or cooking lets go. */
  private run = 0

  constructor(
    private world: CafeWorld,
    private hooks: GameHooks,
    private rng: () => number = Math.random,
  ) {}

  getState = (): GameState => this.state

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private set(patch: Partial<GameState>): void {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((fn) => fn())
  }

  private setSeat(i: number, patch: Partial<SeatState>): void {
    this.set({ seats: this.state.seats.map((s, at) => (at === i ? { ...s, ...patch } : s)) })
  }

  private nudge(key: string): void {
    this.hooks.sound('unpop')
    this.set({ nudge: { key, n: this.state.nudge.n + 1 } })
  }

  private hold(held: Held | null): void {
    this.world.chefHold(held)
    this.set({ held })
  }

  start(mode: GameMode): void {
    this.run++
    this.world.reset()
    this.queue = dealShift(mode, this.rng)
    this.set({ ...initial(), phase: 'shift', mode })
    void this.welcome(0)
    // The first shift opens with one customer at a time to look at; the next walks in shortly after.
    void this.later(mode === 'match' ? 6000 : 2500, () => this.welcome(1))
    if (mode !== 'match') void this.later(7000, () => this.welcome(2))
  }

  home(): void {
    this.run++
    this.queue = []
    this.world.reset()
    this.set(initial())
  }

  private async later(ms: number, fn: () => unknown): Promise<void> {
    const run = this.run
    await this.world.wait(ms)
    if (run === this.run) fn()
  }

  private async welcome(i: number): Promise<void> {
    if (this.state.seats[i].stage !== 'empty') return
    const customer = this.queue.shift()
    if (!customer) return
    const run = this.run
    this.setSeat(i, { stage: 'coming', customer, given: customer.order.map(() => false) })
    await this.world.arrive(i, customer.animal)
    if (run !== this.run) return
    this.setSeat(i, { stage: 'waiting' })
    this.speakOrder(i)
  }

  private speakOrder(i: number): void {
    const { customer, given } = this.state.seats[i]
    if (!customer) return
    const text = sayOrder(customer.order.filter((_, at) => !given[at]))
    this.world.react(i, 'hello')
    this.hooks.say(text)
    this.set({ news: `The ${customer.animal} wants ${text}` })
  }

  private get busy(): boolean {
    return this.state.phase !== 'shift' || this.state.bench !== null || this.state.till !== null
  }

  async tapStation(food: FoodId): Promise<void> {
    if (this.busy) return
    const run = this.run
    // Cooking starts on the tap, not on arrival: the stove should answer a small finger at once.
    const { kind } = getFood(food)
    if (kind === 'cook' && !this.state.cooking[food]) void this.startCooking(food)
    if (!(await this.world.chefToStation(food)) || run !== this.run || this.busy) return
    if (kind === 'shelf') {
      this.hooks.sound('pop')
      this.hold({ food })
    } else if (kind === 'cook') {
      if (this.state.cooking[food] !== 'ready') return
      this.takeCooked(food)
    } else {
      this.openBench()
    }
  }

  private async startCooking(food: FoodId): Promise<void> {
    const run = this.run
    this.world.cook(food, 'cooking')
    this.hooks.sound('tick')
    this.set({ cooking: { ...this.state.cooking, [food]: 'cooking' } })
    await this.world.wait(COOK_MS)
    if (run !== this.run) return
    this.world.cook(food, 'ready')
    this.hooks.sound('tada')
    this.set({ cooking: { ...this.state.cooking, [food]: 'ready' }, news: `The ${getFood(food).word} are ready` })
  }

  private takeCooked(food: FoodId): void {
    const cooking = { ...this.state.cooking }
    delete cooking[food]
    this.world.cook(food, 'idle')
    this.hooks.sound('pop')
    this.set({ cooking })
    this.hold({ food })
  }

  private openBench(): void {
    const seat = this.state.seats.findIndex(
      (s) => s.stage === 'waiting' && s.customer?.order.some((item, i) => item.food === 'burger' && !s.given[i]),
    )
    const customer = this.state.seats[seat]?.customer
    const recipe = customer?.order.find((item) => item.food === 'burger')?.layers
    if (!customer || !recipe) {
      this.nudge('station-burger')
      return
    }
    this.hold(null)
    this.world.openBench(customer.animal)
    this.set({ bench: { seat, animal: customer.animal, recipe, stack: [], done: false } })
  }

  async tapLayer(layer: LayerId): Promise<void> {
    const { bench, mode } = this.state
    if (!bench || bench.done) return
    if (!canStack(mode, bench.recipe, bench.stack, layer)) {
      this.nudge(`layer-${layer}`)
      return
    }
    const stack = addLayer(mode, bench.recipe, bench.stack, layer)
    const done = stack.length === bench.recipe.length
    this.hooks.sound('pop')
    this.world.stack(stack, layer)
    this.set({ bench: { ...bench, stack, done } })
    if (!done) return
    const run = this.run
    this.hooks.sound('tada')
    await this.world.wait(1300)
    if (run !== this.run || !this.state.bench) return
    this.world.closeBench()
    this.set({ bench: null })
    this.hold({ food: 'burger', layers: bench.recipe })
  }

  leaveBench(): void {
    if (!this.state.bench || this.state.bench.done) return
    this.world.closeBench()
    this.set({ bench: null })
  }

  async tapSeat(i: number): Promise<void> {
    if (this.busy) return
    const stage = this.state.seats[i].stage
    if (stage === 'empty' || stage === 'coming' || stage === 'leaving') return
    if (stage === 'eating') {
      this.world.react(i, 'happy')
      return
    }
    if (stage === 'waiting' && !this.state.held) this.speakOrder(i)
    const run = this.run
    if (!(await this.world.chefToSeat(i)) || run !== this.run || this.busy) return
    const seat = this.state.seats[i]
    const customer = seat.customer
    if (!customer) return
    if (seat.stage === 'paying') {
      this.set({ till: { seat: i, animal: customer.animal, price: priceOf(customer.order), picked: [], swept: false } })
      return
    }
    const { held } = this.state
    if (seat.stage !== 'waiting' || !held) return
    const at = wantedIndex(customer.order, seat.given, held)
    if (at < 0) {
      this.world.react(i, 'no')
      this.nudge(`seat-${i}`)
      this.hooks.say(sayOrder(customer.order.filter((_, n) => !seat.given[n])))
      return
    }
    this.hold(null)
    this.world.putOnTable(i, at, held)
    this.hooks.sound('pop')
    const given = seat.given.map((g, n) => g || n === at)
    this.setSeat(i, { given })
    if (given.every(Boolean)) await this.feed(i, customer)
    else this.world.react(i, 'happy')
  }

  private async feed(i: number, customer: Customer): Promise<void> {
    const run = this.run
    this.setSeat(i, { stage: 'eating' })
    this.hooks.say('Yum! Thank you!')
    this.set({ news: `The ${customer.animal} is eating` })
    await this.world.eat(i)
    if (run !== this.run) return
    if (this.state.mode === 'checkout') this.setSeat(i, { stage: 'paying' })
    else await this.goodbye(i, customer)
  }

  tapCoin(value: number): void {
    const { till } = this.state
    if (!till || isExact(till.picked, till.price)) return
    const picked = [...till.picked, value]
    if (shouldSoftReset(picked, till.price)) {
      this.hooks.sound('whoosh')
      this.set({ till: { ...till, picked: [], swept: true }, news: 'A bit too many. Start the pile again.' })
      return
    }
    this.hooks.sound('coin')
    this.set({ till: { ...till, picked } })
    if (isExact(picked, till.price)) void this.paid(till.seat)
  }

  clearCoins(): void {
    const { till } = this.state
    if (!till || !till.picked.length || isExact(till.picked, till.price)) return
    this.hooks.sound('whoosh')
    this.set({ till: { ...till, picked: [] } })
  }

  private async paid(i: number): Promise<void> {
    const run = this.run
    this.hooks.sound('fanfare')
    await this.world.wait(1200)
    if (run !== this.run) return
    this.set({ till: null })
    const { customer } = this.state.seats[i]
    if (customer) await this.goodbye(i, customer)
  }

  private async goodbye(i: number, customer: Customer): Promise<void> {
    const run = this.run
    const served = [...this.state.served, customer.animal]
    this.setSeat(i, { stage: 'leaving' })
    this.set({ served })
    this.hooks.sound('coin')
    this.world.react(i, 'happy')
    await this.world.leave(i)
    if (run !== this.run) return
    this.setSeat(i, EMPTY_SEAT)
    // Read the count again: the other customers may have been served while this one walked out.
    if (this.state.served.length === SHIFT_LENGTH) await this.celebrate()
    else await this.welcome(i)
  }

  private async celebrate(): Promise<void> {
    const run = this.run
    // Two customers can leave together; only the last one out starts the party.
    if (this.state.seats.some((s) => s.stage !== 'empty') || this.state.phase === 'party') return
    this.hold(null)
    await this.world.wait(400)
    if (run !== this.run) return
    this.world.party(this.state.served)
    this.hooks.sound('fanfare')
    this.set({ phase: 'party' })
    this.hooks.onFinish(this.state.mode)
  }
}
