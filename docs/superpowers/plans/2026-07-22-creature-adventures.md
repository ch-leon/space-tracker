# Creature Adventures ("Star Voyages") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completing all tasks in a time block charges an adventure; the creature departs to a chosen destination, stats freeze while away, and it returns with a deterministic story postcard + souvenir onto a per-child keepsake shelf.

**Architecture:** Pure derivation everywhere — an append-only `st_creature_adventures` log is the only new persisted state (plus a seen-postcard id list, which is UI state). Charges derive from `blockTaskCounts` minus today's departures; trip state from timestamps; story/souvenir deterministically from a seed fixed at departure (`hashStr`, no randomness at render). `lib/adventure.ts` is the TDD'd twin of `lib/creature.ts`; `computeStat` gains an optional away-intervals parameter for the stat freeze.

**Tech Stack:** React 18 + TypeScript, Vitest + RTL, existing design system (`CBDialog`, `CBSprite`, `cbPanel`, `CBDots`, `CBBurst`), `blockTaskCounts` from `lib/stars.ts`.

**Spec:** `docs/superpowers/specs/2026-07-22-creature-adventures-design.md`

---

## File map

| File | Action | Responsibility |
|---|---|---|
| `src/types.ts` | Modify | `CreatureAdventure`, `Souvenir`, `SouvenirRarity` types |
| `src/features/creature/destinations.ts` | Create | Static destination/story/souvenir catalog |
| `src/features/creature/destinations.test.ts` | Create | Registry integrity tests |
| `src/lib/adventure.ts` | Create | Charges, trip state, deterministic rewards, away intervals (TDD) |
| `src/lib/adventure.test.ts` | Create | TDD tests |
| `src/lib/creature.ts` | Modify | `computeStat`/`computeStats` gain optional away-intervals |
| `src/lib/creature.test.ts` | Modify | Freeze-math tests |
| `src/hooks/useCreature.ts` | Modify | Adventure log, `depart`, postcard-seen tracking |
| `src/hooks/useCreature.test.tsx` | Modify | Hook tests |
| `src/features/creature/AdventurePanel.tsx` | Create | Charge meter + send button + away state + countdown |
| `src/features/creature/DestinationPicker.tsx` | Create | Destination choice dialog |
| `src/features/creature/Postcard.tsx` | Create | Return moment dialog (story + souvenir reveal) |
| `src/features/creature/KeepsakeShelf.tsx` | Create | Souvenir collection grid |
| `src/features/creature/CreaturePage.tsx` | Modify | Integrate all of the above; hide care while away |
| `src/features/creature/CreaturePage.test.tsx` | Modify | Adventure flow tests |

Convention notes for the implementer:
- `blockTaskCounts(activities, completions, dayOfWeek, date, timeBlock, childId)` returns
  `{ total, done }` — already exists in `src/lib/stars.ts`.
- `TIME_BLOCKS` (`['MORNING','AFTERNOON','BEDTIME']`) and `TimeBlock` come from `src/types.ts`.
- `hashStr` from `src/lib/hash.ts`; `todayIso`/`dowOf` from `src/lib/date.ts`; `newId` from `src/lib/id.ts`.
- All new UI must reuse design-system primitives; colors only via `CB` tokens.

---

### Task 1: Types + destination catalog

**Files:**
- Modify: `src/types.ts` (after the `CreatureCareEvent` interface)
- Create: `src/features/creature/destinations.ts`
- Test: `src/features/creature/destinations.test.ts`

- [ ] **Step 1.1: Add types to `src/types.ts`**

Insert after the `CreatureCareEvent` interface:

```typescript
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
```

- [ ] **Step 1.2: Write the failing registry tests**

Create `src/features/creature/destinations.test.ts`:

```typescript
import { describe, expect, it } from 'vitest'
import { DESTINATIONS, destinationFor } from './destinations'

describe('destinations registry', () => {
  it('offers 5 destinations with unique keys and sane durations', () => {
    expect(DESTINATIONS).toHaveLength(5)
    const keys = DESTINATIONS.map((d) => d.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const d of DESTINATIONS) {
      expect(d.durationHours).toBeGreaterThanOrEqual(2)
      expect(d.durationHours).toBeLessThanOrEqual(8)
    }
  })

  it('every destination has ≥6 story templates that all use the {name} slot', () => {
    for (const d of DESTINATIONS) {
      expect(d.stories.length).toBeGreaterThanOrEqual(6)
      for (const s of d.stories) expect(s).toContain('{name}')
    }
  })

  it('every destination has souvenirs at every rarity, keys globally unique', () => {
    const allKeys: string[] = []
    for (const d of DESTINATIONS) {
      const rarities = new Set(d.souvenirs.map((s) => s.rarity))
      expect(rarities).toEqual(new Set(['common', 'uncommon', 'rare']))
      allKeys.push(...d.souvenirs.map((s) => s.key))
    }
    expect(new Set(allKeys).size).toBe(allKeys.length)
  })

  it('destinationFor falls back to the first destination for unknown keys', () => {
    expect(destinationFor('crystal-caves').key).toBe('crystal-caves')
    expect(destinationFor('nope').key).toBe(DESTINATIONS[0].key)
  })
})
```

- [ ] **Step 1.3: Run tests to verify they fail**

Run: `npm test -- src/features/creature/destinations.test.ts`
Expected: FAIL — cannot resolve `./destinations`.

- [ ] **Step 1.4: Write the catalog**

Create `src/features/creature/destinations.ts`:

```typescript
import { CB } from '../../design-system'
import type { Souvenir } from '../../types'

/**
 * Static adventure catalog — authored, kid-safe, in code (the rewards.ts/species.ts
 * pattern). Stories are short postcard lines with a {name} slot for the creature.
 */
export interface Destination {
  key: string
  name: string
  emoji: string
  /** CB palette accent for the destination's cards/scene. */
  color: string
  durationHours: number
  stories: readonly string[]
  souvenirs: readonly Souvenir[]
}

export const DESTINATIONS: readonly Destination[] = [
  {
    key: 'crystal-caves',
    name: 'Crystal Caves',
    emoji: '💎',
    color: CB.purple,
    durationHours: 2,
    stories: [
      '{name} squeezed through a gap and found a cavern that sang in echoes!',
      '{name} made friends with a glow-worm who lit the way home.',
      'Every wall sparkled! {name} tried to count the crystals and lost track at 100.',
      '{name} slid down a crystal chute — three times, because once was not enough.',
      'A drip-drip-drip turned out to be a tiny waterfall. {name} had a shower!',
      '{name} whispered a secret to the deepest cave, and the cave whispered it back.',
    ],
    souvenirs: [
      { key: 'cave-pebble', name: 'Singing Pebble', emoji: '🪨', flavor: 'Hums when you hold it to your ear.', rarity: 'common' },
      { key: 'glow-moss', name: 'Glow Moss', emoji: '🌿', flavor: 'Still glowing, somehow.', rarity: 'common' },
      { key: 'amethyst-shard', name: 'Amethyst Shard', emoji: '🔮', flavor: 'It caught the torchlight just right.', rarity: 'uncommon' },
      { key: 'geode-heart', name: 'Geode Heart', emoji: '💜', flavor: 'Cracked open — pure sparkle inside.', rarity: 'rare' },
    ],
  },
  {
    key: 'comet-fields',
    name: 'Comet Fields',
    emoji: '☄️',
    color: CB.blue,
    durationHours: 4,
    stories: [
      '{name} raced a comet and ALMOST won. Rematch tomorrow!',
      'The meteor shower tickled! {name} giggled the whole way through.',
      '{name} caught a falling star in a jam jar, then let it go — stars need to fly.',
      'Zero gravity means infinite somersaults. {name} did forty-two.',
      '{name} surfed a comet tail and got stardust in every fold of fur.',
      'A shooting star granted {name} a wish. It is a secret, but it involves snacks.',
    ],
    souvenirs: [
      { key: 'stardust-jar', name: 'Jar of Stardust', emoji: '✨', flavor: 'Shake it and it snows upward.', rarity: 'common' },
      { key: 'meteor-chip', name: 'Meteor Chip', emoji: '🌑', flavor: 'Still faintly warm.', rarity: 'common' },
      { key: 'comet-ribbon', name: 'Comet Ribbon', emoji: '🎗️', flavor: 'A strip of genuine comet tail.', rarity: 'uncommon' },
      { key: 'wish-spark', name: 'Wish Spark', emoji: '🌠', flavor: 'One wish, gently used.', rarity: 'rare' },
    ],
  },
  {
    key: 'robot-bazaar',
    name: 'Robot Bazaar',
    emoji: '🤖',
    color: CB.orange,
    durationHours: 4,
    stories: [
      '{name} haggled a rusty bot down from twelve bolts to three. Born trader!',
      'A tea-serving robot taught {name} the secret robot handshake.',
      '{name} got a tune-up at the polish stall and came out extra shiny.',
      'The gears-and-springs band let {name} play the triangle. Ding!',
      '{name} judged the annual Shiniest Antenna contest. Very serious business.',
      'A tiny sweeper-bot followed {name} around all day. New best friend.',
    ],
    souvenirs: [
      { key: 'brass-bolt', name: 'Lucky Brass Bolt', emoji: '🔩', flavor: 'Traded fair and square.', rarity: 'common' },
      { key: 'gear-charm', name: 'Gear Charm', emoji: '⚙️', flavor: 'Spins when nobody is looking.', rarity: 'common' },
      { key: 'circuit-ticket', name: 'Circuit Ticket', emoji: '🎫', flavor: 'Admits one (1) to the Bazaar, forever.', rarity: 'uncommon' },
      { key: 'heart-battery', name: 'Heart Battery', emoji: '🔋', flavor: 'Powered by good deeds, allegedly.', rarity: 'rare' },
    ],
  },
  {
    key: 'nebula-reef',
    name: 'Nebula Reef',
    emoji: '🪼',
    color: CB.pink,
    durationHours: 6,
    stories: [
      '{name} swam with cloud-jellyfish through a sea of seven colors.',
      'The reef turtles gave {name} a slow, stately tour. No rushing allowed.',
      '{name} found a current that loops forever and rode it eleven times.',
      'A choir of bubble-fish sang while {name} floated on a pink cloud.',
      '{name} helped a lost starfish find its constellation. Group hug!',
      'The nebula changed colors when {name} laughed. So {name} kept laughing.',
    ],
    souvenirs: [
      { key: 'cloud-shell', name: 'Cloud Shell', emoji: '🐚', flavor: 'Holds a tiny piece of nebula-sea.', rarity: 'common' },
      { key: 'bubble-pearl', name: 'Bubble Pearl', emoji: '🫧', flavor: 'Never pops. Tested extensively.', rarity: 'common' },
      { key: 'jelly-lantern', name: 'Jelly Lantern', emoji: '🏮', flavor: 'A gift from the cloud-jellyfish.', rarity: 'uncommon' },
      { key: 'seven-color-drop', name: 'Seven-Color Drop', emoji: '🌈', flavor: 'One drop of the whole reef.', rarity: 'rare' },
    ],
  },
  {
    key: 'moon-garden',
    name: 'Moon Garden',
    emoji: '🌙',
    color: CB.yellow,
    durationHours: 8,
    stories: [
      '{name} planted a moonflower and it bloomed by morning. Overnight magic!',
      'The garden gnomes of the Moon only wake at midnight. {name} kept watch.',
      '{name} napped in a crater hammock under three shooting stars.',
      'Moon rabbits showed {name} where the silver carrots grow.',
      '{name} watered the star-seedlings and two of them winked back.',
      'The Man in the Moon told {name} a bedtime story. It was about you!',
    ],
    souvenirs: [
      { key: 'moon-pebble', name: 'Moon Pebble', emoji: '🌕', flavor: 'Faintly glows at bedtime.', rarity: 'common' },
      { key: 'silver-carrot', name: 'Silver Carrot', emoji: '🥕', flavor: 'The moon rabbits insisted.', rarity: 'common' },
      { key: 'moonflower', name: 'Moonflower', emoji: '🌸', flavor: 'Blooms only in the dark.', rarity: 'uncommon' },
      { key: 'crater-crown', name: 'Crater Crown', emoji: '👑', flavor: 'For the bravest overnight explorer.', rarity: 'rare' },
    ],
  },
]

/** Lookup by key; unknown keys fall back to the first destination (defensive for old logs). */
export function destinationFor(key: string): Destination {
  return DESTINATIONS.find((d) => d.key === key) ?? DESTINATIONS[0]
}
```

- [ ] **Step 1.5: Run tests to verify they pass**

Run: `npm test -- src/features/creature/destinations.test.ts`
Expected: PASS.

- [ ] **Step 1.6: Commit**

```bash
git add src/types.ts src/features/creature/destinations.ts src/features/creature/destinations.test.ts
git commit -m "feat(creature): adventure types + authored destination catalog

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: `lib/adventure.ts` — pure adventure logic (TDD)

**Files:**
- Create: `src/lib/adventure.ts`
- Test: `src/lib/adventure.test.ts`

- [ ] **Step 2.1: Write the failing tests**

Create `src/lib/adventure.test.ts`:

```typescript
import { describe, expect, it } from 'vitest'
import {
  activeTrip,
  availableCharges,
  awayIntervalsFor,
  localDateOf,
  returnAtIso,
  souvenirFor,
  storyFor,
} from './adventure'
import { DESTINATIONS } from '../features/creature/destinations'
import type { Activity, Completion, CreatureAdventure } from '../types'

const T0 = '2026-07-22T08:00:00.000Z'
const hoursAfter = (iso: string, h: number) => new Date(Date.parse(iso) + h * 3_600_000).toISOString()

function adv(over: Partial<CreatureAdventure> = {}): CreatureAdventure {
  return { id: 'a1', creatureId: 'cr_1', destinationKey: 'crystal-caves', departedAt: T0, durationHours: 2, seed: 's1', ...over }
}

function task(over: Partial<Activity>): Activity {
  return {
    id: 'x',
    type: 'TASK',
    title: 't',
    timeBlock: 'MORNING',
    days: ['Wed'],
    icon: '⭐',
    stars: 5,
    assignees: ['c1'],
    ...over,
  } as Activity
}

const done = (activityId: string, date: string): Completion => ({ activityId, childId: 'c1', date })

describe('trip state', () => {
  it('activeTrip finds the in-flight adventure and ignores finished ones', () => {
    const trips = [adv({ id: 'old', departedAt: hoursAfter(T0, -5), durationHours: 2 }), adv({ id: 'now' })]
    expect(activeTrip(trips, 'cr_1', hoursAfter(T0, 1))?.id).toBe('now')
    expect(activeTrip(trips, 'cr_1', hoursAfter(T0, 3))).toBeUndefined()
    expect(activeTrip(trips, 'cr_OTHER', hoursAfter(T0, 1))).toBeUndefined()
  })

  it('returnAtIso is departure + duration', () => {
    expect(returnAtIso(adv())).toBe(hoursAfter(T0, 2))
  })
})

describe('availableCharges', () => {
  // 2026-07-22 is a Wednesday.
  const date = '2026-07-22'
  const dow = 'Wed'
  const activities = [
    task({ id: 'm1', timeBlock: 'MORNING' }),
    task({ id: 'm2', timeBlock: 'MORNING' }),
    task({ id: 'a1', timeBlock: 'AFTERNOON' }),
  ]

  it('is 0 when no block is fully complete', () => {
    const completions = [done('m1', date)] // m2 outstanding
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(0)
  })

  it('counts each fully completed block once', () => {
    const completions = [done('m1', date), done('m2', date), done('a1', date)]
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(2)
  })

  it('a block with zero assigned tasks never counts (BEDTIME here is empty)', () => {
    const completions = [done('m1', date), done('m2', date)]
    expect(availableCharges(activities, completions, 'c1', date, dow, [], 'cr_1')).toBe(1)
  })

  it("subtracts today's departures and floors at 0", () => {
    const completions = [done('m1', date), done('m2', date)]
    const departedToday = [adv({ departedAt: '2026-07-22T09:00:00.000Z' })]
    expect(availableCharges(activities, completions, 'c1', date, dow, departedToday, 'cr_1')).toBe(0)
    // Yesterday's departures don't count against today.
    const departedYesterday = [adv({ departedAt: '2026-07-21T09:00:00.000Z' })]
    expect(availableCharges(activities, completions, 'c1', date, dow, departedYesterday, 'cr_1')).toBe(1)
  })
})

describe('deterministic rewards', () => {
  const dest = DESTINATIONS[0]

  it('same seed → same story and souvenir; different seed can differ', () => {
    expect(storyFor(dest, 'seed-a', 'Blaze')).toBe(storyFor(dest, 'seed-a', 'Blaze'))
    expect(souvenirFor(dest, 'seed-a')).toBe(souvenirFor(dest, 'seed-a'))
  })

  it('story slots the creature name in', () => {
    const story = storyFor(dest, 'seed-a', 'Blaze')
    expect(story).toContain('Blaze')
    expect(story).not.toContain('{name}')
  })

  it('souvenir rarity distribution over many seeds is roughly 70/25/5', () => {
    const counts = { common: 0, uncommon: 0, rare: 0 }
    const n = 2000
    for (let i = 0; i < n; i++) counts[souvenirFor(dest, `seed-${i}`).rarity]++
    expect(counts.common / n).toBeGreaterThan(0.6)
    expect(counts.uncommon / n).toBeGreaterThan(0.15)
    expect(counts.rare / n).toBeGreaterThan(0.02)
    expect(counts.rare / n).toBeLessThan(0.1)
  })
})

describe('awayIntervalsFor', () => {
  it('maps a creature’s trips to ms intervals and ignores other creatures', () => {
    const trips = [adv(), adv({ id: 'x', creatureId: 'cr_OTHER' })]
    const intervals = awayIntervalsFor(trips, 'cr_1')
    expect(intervals).toEqual([{ fromMs: Date.parse(T0), toMs: Date.parse(T0) + 2 * 3_600_000 }])
  })
})

describe('localDateOf', () => {
  it('formats an ISO timestamp as a local YYYY-MM-DD', () => {
    const iso = new Date(2026, 6, 22, 9, 30).toISOString() // local 2026-07-22 09:30
    expect(localDateOf(iso)).toBe('2026-07-22')
  })
})
```

- [ ] **Step 2.2: Run tests to verify they fail**

Run: `npm test -- src/lib/adventure.test.ts`
Expected: FAIL — cannot resolve `./adventure`.

- [ ] **Step 2.3: Write the implementation**

Create `src/lib/adventure.ts`:

```typescript
// Pure adventure logic — the creature.ts twin. Charges, trip state, and rewards are all
// derived; the only stored fact is the append-only adventure log. Rewards derive
// deterministically from a seed fixed at departure (repo invariant: no randomness in
// render paths — hashStr only).

import { hashStr } from './hash'
import { blockTaskCounts } from './stars'
import type { Activity, Completion, CreatureAdventure, DayOfWeek, Souvenir } from '../types'
import { TIME_BLOCKS } from '../types'

export interface AwayInterval {
  fromMs: number
  toMs: number
}

/** Structural view of a destination's reward content — keeps lib/ free of feature
 * imports (Destination from features/creature/destinations.ts satisfies it). */
export interface AdventureContent {
  stories: readonly string[]
  souvenirs: readonly Souvenir[]
}

/** Local calendar date (YYYY-MM-DD) of an ISO timestamp — matches todayIso()'s locality. */
export function localDateOf(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function returnAtIso(adventure: CreatureAdventure): string {
  return new Date(Date.parse(adventure.departedAt) + adventure.durationHours * 3_600_000).toISOString()
}

/** The creature's in-flight adventure, if any (one at a time by construction). */
export function activeTrip(adventures: CreatureAdventure[], creatureId: string, nowIso: string): CreatureAdventure | undefined {
  const now = Date.parse(nowIso)
  return adventures.find((a) => a.creatureId === creatureId && now >= Date.parse(a.departedAt) && now < Date.parse(returnAtIso(a)))
}

/**
 * charges = (blocks 100% completed today) − (departures today), floored at 0.
 * A block with zero assigned tasks never counts. Expiry at midnight falls out of the
 * derivation: both terms are computed for `date` only.
 */
export function availableCharges(
  activities: Activity[],
  completions: Completion[],
  childId: string,
  date: string,
  dayOfWeek: DayOfWeek,
  adventures: CreatureAdventure[],
  creatureId: string,
): number {
  let completedBlocks = 0
  for (const block of TIME_BLOCKS) {
    const { total, done } = blockTaskCounts(activities, completions, dayOfWeek, date, block, childId)
    if (total > 0 && done === total) completedBlocks++
  }
  const departuresToday = adventures.filter((a) => a.creatureId === creatureId && localDateOf(a.departedAt) === date).length
  return Math.max(0, completedBlocks - departuresToday)
}

/** Deterministic story pick with the creature's name slotted in. */
export function storyFor(destination: AdventureContent, seed: string, creatureName: string): string {
  const template = destination.stories[hashStr(`${seed}:story`) % destination.stories.length]
  return template.replaceAll('{name}', creatureName)
}

/** Rarity weights: common 70 / uncommon 25 / rare 5. */
const RARITY_CUTOFFS: [number, Souvenir['rarity']][] = [
  [70, 'common'],
  [95, 'uncommon'],
  [100, 'rare'],
]

/** Deterministic souvenir pick: roll rarity first, then pick within that tier. */
export function souvenirFor(destination: AdventureContent, seed: string): Souvenir {
  const roll = hashStr(`${seed}:rarity`) % 100
  const rarity = RARITY_CUTOFFS.find(([cutoff]) => roll < cutoff)![1]
  const pool = destination.souvenirs.filter((s) => s.rarity === rarity)
  return pool[hashStr(`${seed}:souvenir`) % pool.length]
}

/** All of a creature's trips as ms intervals, for the care-stat freeze. */
export function awayIntervalsFor(adventures: CreatureAdventure[], creatureId: string): AwayInterval[] {
  return adventures
    .filter((a) => a.creatureId === creatureId)
    .map((a) => ({ fromMs: Date.parse(a.departedAt), toMs: Date.parse(returnAtIso(a)) }))
}
```

Also export `TIME_BLOCKS` usage requires it to exist in `src/types.ts` — it already does
(`export const TIME_BLOCKS: readonly TimeBlock[]`).

- [ ] **Step 2.4: Run tests to verify they pass**

Run: `npm test -- src/lib/adventure.test.ts`
Expected: PASS.

- [ ] **Step 2.5: Commit**

```bash
git add src/lib/adventure.ts src/lib/adventure.test.ts
git commit -m "feat(creature): pure adventure logic — charges, trip state, deterministic rewards (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: Stat freeze — `computeStat` away-intervals (TDD)

**Files:**
- Modify: `src/lib/creature.ts`
- Test: `src/lib/creature.test.ts`

- [ ] **Step 3.1: Write the failing tests**

Append to `src/lib/creature.test.ts` (inside the top-level describe structure, as new
blocks; reuse the existing `T0`, `hoursAfter`, `creature` helpers already in the file):

```typescript
describe('computeStat with away intervals (stat freeze)', () => {
  it('subtracts away time that overlaps the decay window', () => {
    // 12h elapsed, but 4h of it away → decays as if 8h passed: 100 - (100/24)*8 ≈ 67
    const away = [{ fromMs: Date.parse(hoursAfter(T0, 2)), toMs: Date.parse(hoursAfter(T0, 6)) }]
    expect(computeStat(T0, hoursAfter(T0, 12), 24, away)).toBeCloseTo(100 - (100 / 24) * 8, 5)
  })

  it('clips intervals extending past now (mid-trip freeze)', () => {
    // 4h elapsed, away from 2h onward (trip still running) → only 2h of decay
    const away = [{ fromMs: Date.parse(hoursAfter(T0, 2)), toMs: Date.parse(hoursAfter(T0, 8)) }]
    expect(computeStat(T0, hoursAfter(T0, 4), 24, away)).toBeCloseTo(100 - (100 / 24) * 2, 5)
  })

  it('ignores intervals entirely before the last care time', () => {
    const away = [{ fromMs: Date.parse(hoursAfter(T0, -5)), toMs: Date.parse(hoursAfter(T0, -1)) }]
    expect(computeStat(T0, hoursAfter(T0, 12), 24, away)).toBe(50)
  })
})

describe('computeStats passes away intervals through', () => {
  it('freezes all three stats during a trip', () => {
    const away = [{ fromMs: Date.parse(T0), toMs: Date.parse(hoursAfter(T0, 12)) }]
    const stats = computeStats(creature, [], hoursAfter(T0, 12), away)
    expect(stats.hunger).toBe(100)
    expect(stats.cleanliness).toBe(100)
    expect(stats.energy).toBe(100)
  })
})
```

Add `AwayInterval`-shaped literals inline as above — no import needed in the test.

- [ ] **Step 3.2: Run tests to verify they fail**

Run: `npm test -- src/lib/creature.test.ts`
Expected: FAIL — `computeStat` receives 4 args (TS error) / wrong values.

- [ ] **Step 3.3: Implement**

In `src/lib/creature.ts`, replace `computeStat` and `computeStats` with:

```typescript
export interface AwayInterval {
  fromMs: number
  toMs: number
}

/** Total hours of [fromIso, toIso] covered by away intervals (clipped to the window). */
function awayHoursBetween(fromMs: number, toMs: number, away: AwayInterval[]): number {
  let ms = 0
  for (const interval of away) {
    const overlap = Math.min(toMs, interval.toMs) - Math.max(fromMs, interval.fromMs)
    if (overlap > 0) ms += overlap
  }
  return ms / 3_600_000
}

/** Linear decay from 100 at `lastCaredAtIso` to 0 after `decayHours`, clamped both ends.
 * Time spent on an adventure (awayIntervals) does not count — stats freeze mid-trip. */
export function computeStat(lastCaredAtIso: string, nowIso: string, decayHours: number, awayIntervals: AwayInterval[] = []): number {
  const fromMs = Date.parse(lastCaredAtIso)
  const toMs = Date.parse(nowIso)
  const hoursSince = (toMs - fromMs) / 3_600_000 - awayHoursBetween(fromMs, toMs, awayIntervals)
  const value = STAT_MAX - (STAT_MAX / decayHours) * hoursSince
  return Math.max(0, Math.min(STAT_MAX, value))
}

/** All three stats, derived from the most recent matching care event (or createdAt). */
export function computeStats(
  creature: Creature,
  events: CreatureCareEvent[],
  nowIso: string,
  awayIntervals: AwayInterval[] = [],
): CreatureStats {
  const lastFor = (action: CareAction): string => {
    let last = creature.createdAt
    for (const e of events) {
      if (e.creatureId === creature.id && e.action === action && Date.parse(e.at) > Date.parse(last)) last = e.at
    }
    return last
  }
  return {
    hunger: computeStat(lastFor('feed'), nowIso, DECAY_HOURS.hunger, awayIntervals),
    cleanliness: computeStat(lastFor('clean'), nowIso, DECAY_HOURS.cleanliness, awayIntervals),
    energy: computeStat(lastFor('train'), nowIso, DECAY_HOURS.energy, awayIntervals),
  }
}
```

(Note: `lib/adventure.ts` also declares an `AwayInterval` — identical shape, structural
typing makes them interchangeable. Keep both declarations; neither lib may import the
other's feature-level types.)

- [ ] **Step 3.4: Run tests to verify they pass**

Run: `npm test -- src/lib/creature.test.ts`
Expected: PASS — new tests green, all pre-existing decay tests untouched and green
(default `[]` preserves old behavior).

- [ ] **Step 3.5: Commit**

```bash
git add src/lib/creature.ts src/lib/creature.test.ts
git commit -m "feat(creature): stat freeze — computeStat subtracts adventure away-time (TDD)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: `useCreature` — adventure log + depart + postcards (TDD)

**Files:**
- Modify: `src/hooks/useCreature.ts`
- Test: `src/hooks/useCreature.test.tsx`

- [ ] **Step 4.1: Write the failing tests**

Append to the `describe('useCreature', ...)` block in `src/hooks/useCreature.test.tsx`:

```typescript
  it('depart appends an adventure with the destination duration and a seed', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves')
    })
    const log = JSON.parse(localStorage.getItem('st_creature_adventures')!)
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ creatureId: creature.id, destinationKey: 'crystal-caves', durationHours: 2 })
    expect(log[0].seed).toBeTruthy()
    expect(result.current.activeTripFor(creature)).toBeDefined()
  })

  it('depart is a no-op while a trip is in flight', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves')
      result.current.depart(creature.id, 'comet-fields')
    })
    expect(JSON.parse(localStorage.getItem('st_creature_adventures')!)).toHaveLength(1)
  })

  it('stats freeze while the creature is away', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves') // 2h trip
    })
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000) // whole trip elapses
    })
    expect(result.current.statsFor(creature).hunger).toBe(100)
  })

  it('a finished trip surfaces as a pending postcard until marked seen', () => {
    const { result } = renderHook(() => useCreature())
    act(() => {
      result.current.adopt('c1', 'ember', 'Blaze')
    })
    const creature = result.current.creatureFor('c1')!
    act(() => {
      result.current.depart(creature.id, 'crystal-caves')
    })
    expect(result.current.pendingPostcardFor(creature)).toBeUndefined() // still away
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000 + 60_000)
    })
    const pending = result.current.pendingPostcardFor(creature)
    expect(pending).toBeDefined()
    act(() => {
      result.current.markPostcardSeen(pending!.id)
    })
    expect(result.current.pendingPostcardFor(creature)).toBeUndefined()
  })
```

(The `beforeEach` already sets fake timers + a fixed system time; the 30s tick keeps
`nowIso` current as timers advance.)

- [ ] **Step 4.2: Run tests to verify they fail**

Run: `npm test -- src/hooks/useCreature.test.tsx`
Expected: FAIL — `depart` / `activeTripFor` / `pendingPostcardFor` do not exist.

- [ ] **Step 4.3: Implement**

Replace `src/hooks/useCreature.ts` with:

```typescript
import { useCallback, useEffect, useState } from 'react'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { computeStats, type CreatureStats } from '../lib/creature'
import { activeTrip, awayIntervalsFor, returnAtIso } from '../lib/adventure'
import { destinationFor } from '../features/creature/destinations'
import type { CareAction, Creature, CreatureAdventure, CreatureCareEvent } from '../types'

/** How often on-screen stats/countdowns re-derive while the page is open. */
const TICK_MS = 30_000

/**
 * Creature ownership + care log + adventure log, on the usePersistentState seam
 * (BAK-141 swaps this for Supabase). Star spending is deliberately NOT here — pages
 * compose useStars().spendStars with logCare, mirroring how ShopPage buys rewards.
 */
export function useCreature() {
  const [creatures, setCreatures] = usePersistentState<Creature[]>('st_creatures', [])
  const [careEvents, setCareEvents] = usePersistentState<CreatureCareEvent[]>('st_creature_care', [])
  const [adventures, setAdventures] = usePersistentState<CreatureAdventure[]>('st_creature_adventures', [])
  // UI state, not economy: which return-postcards the child has already opened.
  const [seenPostcards, setSeenPostcards] = usePersistentState<string[]>('st_creature_postcards_seen', [])
  const [nowIso, setNowIso] = useState(() => new Date().toISOString())

  useEffect(() => {
    const id = setInterval(() => setNowIso(new Date().toISOString()), TICK_MS)
    return () => clearInterval(id)
  }, [])

  const creatureFor = useCallback((childId: string): Creature | undefined => creatures.find((c) => c.childId === childId), [creatures])

  /** One creature per child in v1 — a second adopt for the same child is a no-op. */
  const adopt = useCallback(
    (childId: string, speciesKey: string, name: string) => {
      setCreatures((prev) => {
        if (prev.some((c) => c.childId === childId)) return prev
        return [...prev, { id: newId('creature'), childId, speciesKey, name, createdAt: new Date().toISOString() }]
      })
    },
    [setCreatures],
  )

  /** Append a care event (restores its stat by construction — stats derive from events). */
  const logCare = useCallback(
    (creatureId: string, action: CareAction) => {
      const at = new Date().toISOString()
      setCareEvents((prev) => [...prev, { id: newId('care'), creatureId, action, at }])
      setNowIso(at) // reflect the restored stat immediately, not at the next tick
    },
    [setCareEvents],
  )

  /** Send the creature to a destination. No-op if a trip is already in flight —
   * charge availability is the PAGE's check (it has activities/completions). */
  const depart = useCallback(
    (creatureId: string, destinationKey: string) => {
      const at = new Date().toISOString()
      setAdventures((prev) => {
        if (activeTrip(prev, creatureId, at)) return prev
        const destination = destinationFor(destinationKey)
        return [
          ...prev,
          { id: newId('adventure'), creatureId, destinationKey: destination.key, departedAt: at, durationHours: destination.durationHours, seed: newId('seed') },
        ]
      })
      setNowIso(at)
    },
    [setAdventures],
  )

  const activeTripFor = useCallback(
    (creature: Creature): CreatureAdventure | undefined => activeTrip(adventures, creature.id, nowIso),
    [adventures, nowIso],
  )

  /** Most recent finished trip whose postcard hasn't been opened yet. */
  const pendingPostcardFor = useCallback(
    (creature: Creature): CreatureAdventure | undefined => {
      const now = Date.parse(nowIso)
      return adventures
        .filter((a) => a.creatureId === creature.id && Date.parse(returnAtIso(a)) <= now && !seenPostcards.includes(a.id))
        .sort((a, b) => Date.parse(b.departedAt) - Date.parse(a.departedAt))[0]
    },
    [adventures, seenPostcards, nowIso],
  )

  const markPostcardSeen = useCallback(
    (adventureId: string) => {
      setSeenPostcards((prev) => (prev.includes(adventureId) ? prev : [...prev, adventureId]))
    },
    [setSeenPostcards],
  )

  const statsFor = useCallback(
    (creature: Creature): CreatureStats => computeStats(creature, careEvents, nowIso, awayIntervalsFor(adventures, creature.id)),
    [careEvents, adventures, nowIso],
  )

  return { creatureFor, adopt, logCare, statsFor, depart, activeTripFor, pendingPostcardFor, markPostcardSeen, adventures, nowIso }
}
```

- [ ] **Step 4.4: Run tests to verify they pass**

Run: `npm test -- src/hooks/useCreature.test.tsx`
Expected: PASS (new + all pre-existing).

- [ ] **Step 4.5: Commit**

```bash
git add src/hooks/useCreature.ts src/hooks/useCreature.test.tsx
git commit -m "feat(creature): useCreature adventures — depart, trip state, postcards, stat freeze

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: DestinationPicker + Postcard + KeepsakeShelf components

**Files:**
- Create: `src/features/creature/DestinationPicker.tsx`
- Create: `src/features/creature/Postcard.tsx`
- Create: `src/features/creature/KeepsakeShelf.tsx`

These are presentational; behavior is tested through `CreaturePage` in Task 6 (their
only consumer).

- [ ] **Step 5.1: DestinationPicker**

Create `src/features/creature/DestinationPicker.tsx`:

```typescript
import { CB, CBDialog, CBDots, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { DESTINATIONS } from './destinations'

interface DestinationPickerProps {
  open: boolean
  creatureName: string
  onClose: () => void
  onPick: (destinationKey: string) => void
}

/** Comic-panel destination cards. Durations are shown in kid terms. */
export function DestinationPicker({ open, creatureName, onClose, onPick }: DestinationPickerProps) {
  return (
    <CBDialog open={open} label={`Where should ${creatureName} go?`} onClose={onClose} panelClassName="max-w-2xl">
      {(close) => (
        <div>
          <h2 className="mb-4 font-display text-3xl uppercase text-cb-ink">
            WHERE SHOULD <span className="text-cb-red">{creatureName}</span> GO?
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DESTINATIONS.map((d) => {
              const rot = ((hashStr(d.key) % 100) / 100 - 0.5) * 2
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => {
                    onPick(d.key)
                    close()
                  }}
                  className="relative flex items-center gap-3 p-4 text-left cb-lift"
                  style={{ ...cbPanel(), transform: `rotate(${rot}deg)` }}
                >
                  <div className="absolute inset-0 overflow-hidden">
                    <CBDots color={d.color} size={12} opacity={0.14} />
                  </div>
                  <span className="relative text-4xl">{d.emoji}</span>
                  <span className="relative">
                    <span className="block font-display text-xl uppercase text-cb-ink">{d.name}</span>
                    <span className="block font-body text-xs font-bold text-cb-mute">
                      back in about {d.durationHours} {d.durationHours === 1 ? 'hour' : 'hours'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </CBDialog>
  )
}
```

- [ ] **Step 5.2: Postcard**

Create `src/features/creature/Postcard.tsx`:

```typescript
import { CB, CBBurst, CBCaption, CBDialog, CBDots, cbPanel } from '../../design-system'
import { souvenirFor, storyFor } from '../../lib/adventure'
import { destinationFor } from './destinations'
import type { CreatureAdventure, SouvenirRarity } from '../../types'

interface PostcardProps {
  adventure: CreatureAdventure | undefined
  creatureName: string
  onClose: () => void
}

const RARITY_LABEL: Record<SouvenirRarity, string> = { common: 'FOUND!', uncommon: 'NICE FIND!', rare: 'RARE FIND!!' }
const RARITY_COLOR: Record<SouvenirRarity, string> = { common: CB.green, uncommon: CB.blue, rare: CB.yellow }

/** The return moment: story + souvenir reveal. Content derives from the trip's seed. */
export function Postcard({ adventure, creatureName, onClose }: PostcardProps) {
  const destination = adventure ? destinationFor(adventure.destinationKey) : undefined
  const souvenir = adventure && destination ? souvenirFor(destination, adventure.seed) : undefined
  return (
    <CBDialog open={Boolean(adventure)} label="Adventure postcard" onClose={onClose} panelClassName="max-w-lg">
      {(close) =>
        adventure && destination && souvenir ? (
          <div className="relative">
            <CBCaption color={destination.color} rot={-2}>
              {destination.emoji} POSTCARD FROM {destination.name.toUpperCase()}
            </CBCaption>
            <p className="my-4 font-body text-lg font-bold leading-snug text-cb-ink">{storyFor(destination, adventure.seed, creatureName)}</p>
            <div className="relative flex items-center gap-4 p-4" style={cbPanel({ background: CB.paperHi })}>
              <div className="absolute inset-0 overflow-hidden">
                <CBDots color={RARITY_COLOR[souvenir.rarity]} size={11} opacity={0.16} />
              </div>
              <span className="relative text-5xl">{souvenir.emoji}</span>
              <span className="relative">
                <span className="block font-display text-xl uppercase text-cb-ink">{souvenir.name}</span>
                <span className="block font-body text-xs font-bold text-cb-mute">{souvenir.flavor}</span>
              </span>
              <div className="absolute -right-3 -top-4">
                <CBBurst size={72} fill={RARITY_COLOR[souvenir.rarity]} text={RARITY_LABEL[souvenir.rarity]} textColor={CB.ink} rot={10} fontSize={11} slap />
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              className="mt-5 w-full border-[3.5px] border-cb-ink py-3 font-display text-xl tracking-wide cb-raise"
              style={{ background: CB.red, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}`, textShadow: `1.5px 1.5px 0 ${CB.ink}` }}
            >
              WELCOME HOME!
            </button>
          </div>
        ) : null
      }
    </CBDialog>
  )
}
```

- [ ] **Step 5.3: KeepsakeShelf**

Create `src/features/creature/KeepsakeShelf.tsx`:

```typescript
import { CB, CBCaption, cbPanel } from '../../design-system'
import { returnAtIso, souvenirFor } from '../../lib/adventure'
import { destinationFor } from './destinations'
import type { CreatureAdventure, Souvenir } from '../../types'

interface KeepsakeShelfProps {
  adventures: CreatureAdventure[]
  creatureId: string
  nowIso: string
}

/** Souvenirs from completed trips, grouped with ×N counts. Derived from the log. */
export function KeepsakeShelf({ adventures, creatureId, nowIso }: KeepsakeShelfProps) {
  const now = Date.parse(nowIso)
  const collected = new Map<string, { souvenir: Souvenir; count: number }>()
  for (const trip of adventures) {
    if (trip.creatureId !== creatureId || Date.parse(returnAtIso(trip)) > now) continue
    const souvenir = souvenirFor(destinationFor(trip.destinationKey), trip.seed)
    const entry = collected.get(souvenir.key)
    collected.set(souvenir.key, { souvenir, count: (entry?.count ?? 0) + 1 })
  }
  if (collected.size === 0) return null

  return (
    <div className="relative p-5" style={cbPanel()}>
      <CBCaption color={CB.pink} rot={-2}>
        ★ KEEPSAKE SHELF
      </CBCaption>
      <ul className="mt-3 flex flex-wrap gap-3">
        {[...collected.values()].map(({ souvenir, count }) => (
          <li
            key={souvenir.key}
            title={`${souvenir.name} — ${souvenir.flavor}`}
            className="flex flex-col items-center gap-0.5 border-[3px] border-cb-ink bg-cb-paper-hi px-3 py-2"
            style={souvenir.rarity === 'rare' ? { boxShadow: `3px 3px 0 0 ${CB.ink}`, background: CB.yellow } : undefined}
          >
            <span className="text-3xl">{souvenir.emoji}</span>
            <span className="font-body text-xs font-bold text-cb-ink">
              {souvenir.name}
              {count > 1 && <span className="text-cb-mute"> ×{count}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
```

- [ ] **Step 5.4: Typecheck + lint, then commit**

Run: `npm run typecheck && npm run lint`
Expected: clean.

```bash
git add src/features/creature/DestinationPicker.tsx src/features/creature/Postcard.tsx src/features/creature/KeepsakeShelf.tsx
git commit -m "feat(creature): destination picker, postcard, keepsake shelf components

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: CreaturePage integration (TDD)

**Files:**
- Modify: `src/features/creature/CreaturePage.tsx`
- Test: `src/features/creature/CreaturePage.test.tsx`

- [ ] **Step 6.1: Write the failing tests**

Append inside the `describe('CreaturePage', ...)` block of
`src/features/creature/CreaturePage.test.tsx`. The existing helpers (`seedChild`,
`seedStars`, `renderPage`) stay as they are; add one more helper next to them:

```typescript
function seedMorningBlockDone() {
  // One MORNING task for c1, completed today (2026-07-15 is a Wednesday in the mocked clock).
  const activity = {
    id: 'act1',
    type: 'TASK',
    title: 'Brush teeth',
    timeBlock: 'MORNING',
    days: ['Wed'],
    icon: '🪥',
    stars: 5,
    assignees: ['c1'],
  }
  localStorage.setItem('st_activities', JSON.stringify([activity]))
  localStorage.setItem('st_completions', JSON.stringify([{ activityId: 'act1', childId: 'c1', date: '2026-07-15' }]))
}

function seedCreature() {
  localStorage.setItem(
    'st_creatures',
    JSON.stringify([{ id: 'cr_1', childId: 'c1', speciesKey: 'ember', name: 'Blaze', createdAt: '2026-07-15T00:00:00.000Z' }]),
  )
}
```

New tests:

```typescript
  it('shows a charged adventure meter when a block is fully complete', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeEnabled()
    expect(screen.getByText(/1 adventure ready/i)).toBeInTheDocument()
  })

  it('adventure meter is disabled with no completed block', () => {
    seedStars(20)
    seedCreature()
    renderPage()
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeDisabled()
  })

  it('sending the creature departs it: away state, care hidden, adventure logged', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /SEND OFF/i }))
    fireEvent.click(screen.getByRole('button', { name: /Crystal Caves/i }))
    expect(JSON.parse(localStorage.getItem('st_creature_adventures')!)).toHaveLength(1)
    expect(screen.getByText(/ON AN ADVENTURE/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /FEED/i })).not.toBeInTheDocument()
    // Meter spent: no second send available.
    expect(screen.getByRole('button', { name: /SEND OFF/i })).toBeDisabled()
  })

  it('when the trip ends, the postcard shows and a souvenir lands on the shelf', () => {
    seedStars(20)
    seedCreature()
    seedMorningBlockDone()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /SEND OFF/i }))
    fireEvent.click(screen.getByRole('button', { name: /Crystal Caves/i }))
    act(() => {
      vi.advanceTimersByTime(2 * 3_600_000 + 60_000) // 2h trip + one tick
    })
    expect(screen.getByText(/POSTCARD FROM CRYSTAL CAVES/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /WELCOME HOME/i }))
    expect(screen.queryByText(/POSTCARD FROM/i)).not.toBeInTheDocument()
    expect(screen.getByText(/KEEPSAKE SHELF/i)).toBeInTheDocument()
    // Care actions are back.
    expect(screen.getByRole('button', { name: /FEED/i })).toBeInTheDocument()
  })
```

`act` is needed — re-add it to the RTL import at the top of the file:
`import { render, screen, fireEvent, act } from '@testing-library/react'`.

- [ ] **Step 6.2: Run tests to verify they fail**

Run: `npm test -- src/features/creature/CreaturePage.test.tsx`
Expected: FAIL — no SEND OFF button exists.

- [ ] **Step 6.3: Integrate into `CreaturePage.tsx`**

Apply these edits to `src/features/creature/CreaturePage.tsx`:

**(a) Imports** — extend the existing import block:

```typescript
import { availableCharges, returnAtIso } from '../../lib/adventure'
import { todayIso, dowOf } from '../../lib/date'
import { DestinationPicker } from './DestinationPicker'
import { Postcard } from './Postcard'
import { KeepsakeShelf } from './KeepsakeShelf'
import { destinationFor } from './destinations'
```

and widen the two existing lines:

```typescript
const { children: crew, activities, completions } = useFamily()
const { creatureFor, adopt, logCare, statsFor, depart, activeTripFor, pendingPostcardFor, markPostcardSeen, adventures, nowIso } = useCreature()
```

(If `useFamily` is already destructured differently, keep its other fields —
`activities` and `completions` are provided by `FamilyContext`.)

**(b) New state** — next to the existing `useState` calls:

```typescript
const [pickerOpen, setPickerOpen] = useState(false)
```

**(c) Derivations** — after the existing `const clipName = ...` line:

```typescript
const trip = activeTripFor(creature)
const postcard = pendingPostcardFor(creature)
const charges = availableCharges(activities, completions, hero.id, todayIso(), dowOf(), adventures, creature.id)
const canSend = charges > 0 && !trip
```

**(d) Away panel** — replace the sprite-panel JSX block (the `{/* Sprite panel — the
creature's comic frame */}` div) with a conditional:

```tsx
      {/* Sprite panel — the creature's comic frame (or the away scene mid-adventure) */}
      {trip ? (
        <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-8" style={cbPanel()}>
          <CBDots color={destinationFor(trip.destinationKey).color} size={12} opacity={0.14} />
          <div className="relative text-7xl">{destinationFor(trip.destinationKey).emoji}</div>
          <div className="relative font-display text-lg tracking-wide text-cb-ink">
            {creature.name} IS ON AN ADVENTURE!
          </div>
          <div className="relative font-body text-sm font-bold text-cb-mute">
            Exploring {destinationFor(trip.destinationKey).name} — back at{' '}
            {new Date(returnAtIso(trip)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </div>
        </div>
      ) : (
        <div className="relative flex flex-col items-center gap-2 overflow-hidden px-6 py-8" style={cbPanel()}>
          <CBDots color={species.color} size={12} opacity={0.14} />
          <div className="relative">
            <CBSprite clip={clipFor(species, clipName)} fallback={species.emoji} alt={`${creature.name} the ${species.name}, ${mood}`} scale={5} />
          </div>
          <div className="relative font-display text-lg tracking-wide" style={{ color: mood === 'happy' ? CB.green : CB.red }}>
            {MOOD_LABEL[mood]}
          </div>
        </div>
      )}
```

**(e) Adventure meter** — insert between the stat-bars panel and the actions row:

```tsx
      {/* Adventure meter — finish a whole time block to charge a voyage */}
      <div className="flex items-center justify-between gap-3 px-5 py-3" style={cbPanel()}>
        <span className="font-body text-sm font-bold text-cb-mute">
          {trip
            ? `${creature.name} is away adventuring…`
            : charges > 0
              ? `${charges} adventure${charges > 1 ? 's' : ''} ready!`
              : 'Finish all tasks in a time block to charge an adventure.'}
        </span>
        <button
          type="button"
          disabled={!canSend}
          onClick={() => setPickerOpen(true)}
          className="border-[3.5px] border-cb-ink px-4 py-2 font-display text-lg tracking-wide cb-raise disabled:opacity-40"
          style={{
            background: canSend ? CB.purple : CB.paper,
            color: canSend ? CB.paperHi : CB.mute,
            boxShadow: canSend ? `3px 3px 0 0 ${CB.ink}` : 'none',
            textShadow: canSend ? `1.5px 1.5px 0 ${CB.ink}` : 'none',
          }}
        >
          🚀 SEND OFF
        </button>
      </div>
```

**(f) Hide care while away** — wrap the existing actions row (the
`{/* Actions + star bank */}` div containing `ACTIONS.map`) in `{!trip && ( ... )}`.
Leave the star-bank chip below it always visible. Stat bars stay visible (frozen values).

**(g) Shelf + dialogs** — before the closing `</div>` of the page:

```tsx
      <KeepsakeShelf adventures={adventures} creatureId={creature.id} nowIso={nowIso} />

      <DestinationPicker
        open={pickerOpen}
        creatureName={creature.name}
        onClose={() => setPickerOpen(false)}
        onPick={(destinationKey) => {
          CBSound.play('whoosh')
          depart(creature.id, destinationKey)
        }}
      />

      <Postcard
        adventure={postcard}
        creatureName={creature.name}
        onClose={() => {
          if (postcard) {
            CBSound.play('tada')
            markPostcardSeen(postcard.id)
          }
        }}
      />
```


- [ ] **Step 6.4: Run tests to verify they pass**

Run: `npm test -- src/features/creature/CreaturePage.test.tsx`
Expected: PASS (new + the four pre-existing tests — care flows still work when home).

- [ ] **Step 6.5: Full suite**

Run: `npm test`
Expected: PASS across the board.

- [ ] **Step 6.6: Commit**

```bash
git add src/features/creature/CreaturePage.tsx src/features/creature/CreaturePage.test.tsx
git commit -m "feat(creature): adventures on the care screen — meter, away state, postcard, shelf

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: Full gate + browser pass

- [ ] **Step 7.1: Full local gate**

Run: `npm run typecheck && npm run lint && npm test && npm run build`
Expected: all green.

- [ ] **Step 7.2: Browser verification (dev server, driven — not asked of the user)**

1. Fresh profile with an adopted creature and no completed tasks: meter reads "Finish all
   tasks in a time block…", SEND OFF disabled.
2. Complete every Morning task in Quests → back to Creature: "1 adventure ready!", SEND
   OFF enabled.
3. Send to Crystal Caves: away scene (💎, "back at HH:MM"), care buttons gone, stat bars
   frozen (reload after a minute — values unchanged), SEND OFF disabled.
4. Simulate return (devtools: rewrite `st_creature_adventures[0].departedAt` 3h earlier;
   reload): postcard appears with story + souvenir; WELCOME HOME! dismisses it; shelf
   shows the souvenir; care buttons back; reload again — postcard does NOT reappear.
5. Determinism: note the souvenir, clear `st_creature_postcards_seen`, reload — same
   story, same souvenir (seed-derived).
6. No console errors.

- [ ] **Step 7.3: Commit any browser-pass fixes**

```bash
git add -A && git commit -m "fix(creature): adventures browser-pass fixes

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Out of scope (per spec)

- Multiple creatures / choosing which creature adventures; star payouts; destination
  unlocks; push notifications; AI story generation.
- SQL table + RLS tests for `creature_adventure` (BAK-141 adapter work).
