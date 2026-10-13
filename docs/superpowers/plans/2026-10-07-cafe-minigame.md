# Cafe Mini-Game Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port Little Counter (calm kids' cafe game) into Space Tracker as a fifth mini-app at `/cafe`, on the Cozy Pixel Workshop / MC chrome, paying 5 stars once per child per day, with new tap-and-wait cooking stations.

**Architecture:** Pure game rules live in `src/lib/cafe/` (no React, injected clock, TDD'd). The feature folder `src/features/cafe/` holds a Home → Shift → Summary screen machine (`CafePage`) plus small presentational components built only on `src/design-system` primitives. Stars flow through the existing `useStars().addBonusStars`, idempotency via an `st_cafe_wins` record exactly like Days.

**Tech Stack:** React 18 + TypeScript + Tailwind v4 + Vitest + React Testing Library. No new dependencies. No DB change.

**Spec:** `docs/superpowers/specs/2026-10-07-cafe-minigame-design.md`

**Baseline:** `npx vitest run` → 381 passed before Task 1.

---

## Conventions used in every task

- Run tests: `npx vitest run <path>` (single file) or `npx vitest run` (all).
- Typecheck: `npx tsc --noEmit`. Lint: `npx eslint .`
- Commit format: conventional + scope, body line `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Design-system rule: **no hex literals** in `src/features/cafe` or `src/lib/cafe`. Colours come from `MC` and `MC_BLOCKS` (`src/design-system/tokens.ts`). Panels use `mcPanel`. Controls are `rounded-xl` with a 2px `MC.ink` border, gold when selected.
- Tailwind utility classes available: `font-display` (Press Start 2P), `font-body` (Nunito), `bg-mc-*`, `text-mc-*`, `border-mc-*`, hover affordances `cb-raise` (flat controls), `cb-lift` (panels), `cb-bump` (circles), keyframes `cb-shake`, `cb-slap`. Task steps below that still name comic chrome were written before the skin retirement; the shipped cafe uses MC.
- Sound: `CBSound.play('pop' | 'unpop' | 'whoosh' | 'coin' | 'tick' | 'fanfare' | 'tada' | 'nope')` from `src/lib/audio.ts`. It already honours the global mute; never check `soundEnabled` yourself.

## File structure

```
src/lib/cafe/
  types.ts        IngredientId, Ingredient, GameMode, Ticket, PlateItem, StationId, SlotState…
  ingredients.ts  INGREDIENTS (11 incl. chips), getIngredient, STACK_ORDER
  tickets.ts      MATCH_TICKETS (15), RECIPE_TICKETS (15), SHIFT_LENGTH
  rules.ts        canAccept, isComplete, nextStepIndex, remainingCount, pickShift
  checkout.ts     DENOMINATIONS, sumMoney, isExact, shouldSoftReset, suggestChange, formatMoney
  stations.ts     STATIONS, stationFor, emptyStations, startCooking, tick, takeReady, progress
  unlocks.ts      unlockAfterShift, isUnlocked (pure, per-child record)
  *.test.ts

src/features/cafe/
  CafePage.tsx        screen machine + crew picker + stars + persistence (the only stateful file)
  HomeScreen.tsx      mode cards
  ShiftScreen.tsx     one shift: ticket, stations, plate, tray, serve, celebration, money round
  SummaryScreen.tsx   jar + stars burst + buttons
  TicketCard.tsx      order bubble (pictures / numbered / + price)
  Plate.tsx           the stack
  Tray.tsx            ingredient tiles
  StationsColumn.tsx  grill / toaster / fryer slots with cook rings
  CheckoutPanel.tsx   money round
  Celebration.tsx     between-customer burst
  CafePage.test.tsx
  noHex.test.ts
```

Touch points outside: `src/types.ts` (`MiniAppId`), `src/contexts/AppSettingsContext.tsx` (`ALL_MINI_APPS`), `src/features/shell/navItems.ts`, `src/features/family-hq/FamilyHqPage.tsx` (`MINI_APP_LABELS`), `src/App.tsx` (route), and two existing tests that enumerate mini-apps.

---

### Task 1: Register the `cafe` mini-app (nav, route, toggle, empty page)

**Files:**
- Modify: `src/types.ts:167`
- Modify: `src/contexts/AppSettingsContext.tsx:30`
- Modify: `src/features/shell/navItems.ts`
- Modify: `src/features/family-hq/FamilyHqPage.tsx:19`
- Modify: `src/App.tsx`
- Modify: `src/contexts/AppSettingsContext.test.tsx:27-35`
- Modify: `src/features/family-hq/FamilyHqPage.test.tsx:120-136`
- Create: `src/features/cafe/CafePage.tsx`
- Create: `src/features/cafe/CafePage.test.tsx`

- [ ] **Step 1: Write the failing page test**

```tsx
// src/features/cafe/CafePage.test.tsx
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { CafePage } from './CafePage'
import { AppProviders } from '../../contexts/AppProviders'
import type { Child } from '../../types'

const CHILD_A: Child = { id: 'kidA', name: 'Ava', avatar: 'data:,', color: '#2b6fd6' }
const CHILD_B: Child = { id: 'kidB', name: 'Bo', avatar: 'data:,', color: '#d6532b' }

function seed(children: Child[] = [CHILD_A, CHILD_B]) {
  localStorage.setItem('st_children', JSON.stringify(children))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
}

function renderPage() {
  return render(
    <AppProviders>
      <CafePage />
    </AppProviders>,
  )
}

beforeEach(() => {
  localStorage.clear()
})

describe('CafePage', () => {
  it('shows the crew picker with the first child selected', () => {
    seed()
    renderPage()
    expect(screen.getByRole('group', { name: /player/i })).toBeInTheDocument()
    expect(screen.getByTitle('Ava')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTitle('Bo')).toHaveAttribute('aria-pressed', 'false')
  })
})
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/features/cafe/CafePage.test.tsx`
Expected: FAIL — `Cannot find module './CafePage'`

- [ ] **Step 3: Create the minimal page**

```tsx
// src/features/cafe/CafePage.tsx
import { useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { CB, CBCaption, CBCrewDot } from '../../design-system'

export function CafePage() {
  const { children: crew } = useFamily()
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setPlayerId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            className="cb-bump"
          >
            <CBCrewDot child={c} size={36} ring={playerId === c.id ? CB.yellow : undefined} />
          </button>
        ))}
      </div>
      <CBCaption rot={-1.5}>LITTLE CAFE</CBCaption>
    </div>
  )
}
```

- [ ] **Step 4: Run the page test to verify it passes**

Run: `npx vitest run src/features/cafe/CafePage.test.tsx`
Expected: PASS (1 test)

- [ ] **Step 5: Register the id, nav, label and route**

`src/types.ts` line 167:
```ts
export type MiniAppId = 'quests' | 'focus' | 'days' | 'creature' | 'cafe'
```

`src/contexts/AppSettingsContext.tsx` line 30:
```ts
const ALL_MINI_APPS: MiniAppId[] = ['quests', 'focus', 'days', 'creature', 'cafe']
```

`src/features/shell/navItems.ts` — add inside `MINI_APP_NAV`:
```ts
  cafe: { id: 'cafe', label: 'Cafe', icon: '🍔', path: '/cafe' },
```

`src/features/family-hq/FamilyHqPage.tsx` line 19:
```ts
const MINI_APP_LABELS: Record<MiniAppId, string> = { quests: '🚀 Quests', focus: '⏱️ Focus', days: '🗓️ Days', creature: '🐾 Creature', cafe: '🍔 Cafe' }
```

`src/App.tsx` — import and route:
```tsx
import { CafePage } from './features/cafe/CafePage'
// …inside Shell children, after creature:
            { path: 'cafe', element: <CafePage /> },
```

- [ ] **Step 6: Update the two tests that enumerate mini-apps**

`src/contexts/AppSettingsContext.test.tsx` — after line 29 (`toggleMiniApp('creature')`) add:
```ts
    act(() => result.current.toggleMiniApp('cafe'))
```
so the next assertion `toEqual(['quests'])` still holds.

`src/features/family-hq/FamilyHqPage.test.tsx` — after line 133 (`click … /creature/i`) add:
```ts
    await user.click(screen.getByRole('button', { name: /cafe/i }))
```

- [ ] **Step 7: Run the whole suite + typecheck**

Run: `npx vitest run && npx tsc --noEmit`
Expected: 382 passed, tsc exit 0.

- [ ] **Step 8: Commit**

```bash
git add src/types.ts src/contexts/AppSettingsContext.tsx src/contexts/AppSettingsContext.test.tsx src/features/shell/navItems.ts src/features/family-hq/FamilyHqPage.tsx src/features/family-hq/FamilyHqPage.test.tsx src/App.tsx src/features/cafe/CafePage.tsx src/features/cafe/CafePage.test.tsx
git commit -m "feat(cafe): register cafe mini-app with nav, route and crew picker

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Domain types, ingredients, tickets

**Files:**
- Create: `src/lib/cafe/types.ts`
- Create: `src/lib/cafe/ingredients.ts`
- Create: `src/lib/cafe/tickets.ts`
- Create: `src/lib/cafe/ingredients.test.ts`
- Create: `src/lib/cafe/tickets.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/cafe/ingredients.test.ts
import { describe, expect, it } from 'vitest'
import { INGREDIENTS, getIngredient, STACK_ORDER } from './ingredients'

describe('ingredients', () => {
  it('has 11 ingredients with bun-bottom first and bun-top last', () => {
    expect(INGREDIENTS).toHaveLength(11)
    expect(INGREDIENTS[0].id).toBe('bun-bottom')
    expect(INGREDIENTS[INGREDIENTS.length - 1].id).toBe('bun-top')
  })

  it('every ingredient has a CB colour key, not a hex', () => {
    for (const ing of INGREDIENTS) expect(ing.color).not.toMatch(/^#/)
  })

  it('getIngredient throws on an unknown id', () => {
    expect(() => getIngredient('sock' as never)).toThrow(/Unknown ingredient/)
  })

  it('STACK_ORDER puts chips after the top bun so it sits beside, not inside', () => {
    expect(STACK_ORDER.get('chips')!).toBeGreaterThan(STACK_ORDER.get('bun-top')!)
  })

  it('cookable ingredients name their station', () => {
    expect(getIngredient('patty').station).toBe('grill')
    expect(getIngredient('bun-top').station).toBe('toaster')
    expect(getIngredient('bun-bottom').station).toBe('toaster')
    expect(getIngredient('chips').station).toBe('fryer')
    expect(getIngredient('cheese').station).toBeUndefined()
  })
})
```

```ts
// src/lib/cafe/tickets.test.ts
import { describe, expect, it } from 'vitest'
import { MATCH_TICKETS, RECIPE_TICKETS, SHIFT_LENGTH } from './tickets'
import { getIngredient } from './ingredients'

describe('tickets', () => {
  it('has 15 of each and a 5-customer shift', () => {
    expect(MATCH_TICKETS).toHaveLength(15)
    expect(RECIPE_TICKETS).toHaveLength(15)
    expect(SHIFT_LENGTH).toBe(5)
  })

  it('every ticket item is a real ingredient and every id is unique', () => {
    const ids = new Set<string>()
    for (const t of [...MATCH_TICKETS, ...RECIPE_TICKETS]) {
      expect(ids.has(t.id)).toBe(false)
      ids.add(t.id)
      for (const item of t.items) expect(() => getIngredient(item)).not.toThrow()
    }
  })

  it('every recipe ticket starts with the bottom bun and ends with the top bun', () => {
    for (const t of RECIPE_TICKETS) {
      expect(t.items[0]).toBe('bun-bottom')
      expect(t.items[t.items.length - 1]).toBe('bun-top')
    }
  })

  it('prices are whole dollars between 3 and 12', () => {
    for (const t of [...MATCH_TICKETS, ...RECIPE_TICKETS]) {
      expect(Number.isInteger(t.price)).toBe(true)
      expect(t.price).toBeGreaterThanOrEqual(3)
      expect(t.price).toBeLessThanOrEqual(12)
    }
  })

  it('at least three tickets per pool include chips', () => {
    expect(MATCH_TICKETS.filter((t) => t.items.includes('chips')).length).toBeGreaterThanOrEqual(3)
    expect(RECIPE_TICKETS.filter((t) => t.items.includes('chips')).length).toBeGreaterThanOrEqual(3)
  })
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/lib/cafe`
Expected: FAIL — modules not found.

- [ ] **Step 3: Write types**

```ts
// src/lib/cafe/types.ts
/** Shared domain types for the Cafe mini-game. Pure data, no React. */

export type IngredientId =
  | 'bun-bottom'
  | 'bun-top'
  | 'patty'
  | 'cheese'
  | 'lettuce'
  | 'tomato'
  | 'onion'
  | 'ketchup'
  | 'mustard'
  | 'pickle'
  | 'chips'

export type StationId = 'grill' | 'toaster' | 'fryer'

/** A key into the CB palette — never a raw hex. */
export type CBColorKey =
  | 'ink' | 'paper' | 'paperHi' | 'mute' | 'red' | 'blue' | 'yellow' | 'green' | 'pink' | 'purple' | 'orange'

export interface Ingredient {
  id: IngredientId
  /** Short name a grown-up can read aloud. */
  name: string
  emoji: string
  /** Fill of the layer drawn on the plate — a CB palette key. */
  color: CBColorKey
  /** Thickness of the layer on the plate, in px. */
  thickness: number
  /** Rounded like a bun top / bun bottom, a flat slab, or a side (drawn beside the stack). */
  shape: 'dome' | 'base' | 'slab' | 'side'
  /** If set, this item must be cooked at that station before it can go on the plate. */
  station?: StationId
}

export type GameMode = 'match' | 'recipe' | 'checkout'

/**
 * One customer order.
 *  - match    -> `items` is a bag, any order is fine
 *  - recipe   -> `items` is an ordered list of steps
 *  - checkout -> deals from the Match pool; `price` drives the money round
 */
export interface Ticket {
  id: string
  customer: string
  face: string
  items: IngredientId[]
  /** Whole dollars. */
  price: number
}

/** A layer sitting on the plate. `key` keeps React happy for duplicates. */
export interface PlateItem {
  key: string
  id: IngredientId
}

export interface StationDef {
  id: StationId
  label: string
  accepts: IngredientId[]
  cookMs: number
  slots: number
}

export type SlotState =
  | { kind: 'empty' }
  | { kind: 'cooking'; id: IngredientId; startedAt: number }
  | { kind: 'ready'; id: IngredientId }

export type StationsState = Record<StationId, SlotState[]>
```

- [ ] **Step 4: Write ingredients**

```ts
// src/lib/cafe/ingredients.ts
import type { Ingredient, IngredientId } from './types'

/**
 * Everything the cafe can stack. Tray order: bun parts first so the bottom bun is
 * always the easiest thing to find; chips last because it is a side, not a layer.
 */
export const INGREDIENTS: Ingredient[] = [
  { id: 'bun-bottom', name: 'Bottom Bun', emoji: '🍞', color: 'orange', thickness: 26, shape: 'base', station: 'toaster' },
  { id: 'patty', name: 'Patty', emoji: '🥩', color: 'mute', thickness: 26, shape: 'slab', station: 'grill' },
  { id: 'cheese', name: 'Cheese', emoji: '🧀', color: 'yellow', thickness: 16, shape: 'slab' },
  { id: 'lettuce', name: 'Lettuce', emoji: '🥬', color: 'green', thickness: 18, shape: 'slab' },
  { id: 'tomato', name: 'Tomato', emoji: '🍅', color: 'red', thickness: 18, shape: 'slab' },
  { id: 'onion', name: 'Onion', emoji: '🧅', color: 'pink', thickness: 14, shape: 'slab' },
  { id: 'pickle', name: 'Pickle', emoji: '🥒', color: 'green', thickness: 14, shape: 'slab' },
  { id: 'ketchup', name: 'Ketchup', emoji: '🍓', color: 'red', thickness: 12, shape: 'slab' },
  { id: 'mustard', name: 'Mustard', emoji: '🌽', color: 'yellow', thickness: 12, shape: 'slab' },
  { id: 'bun-top', name: 'Top Bun', emoji: '🥯', color: 'orange', thickness: 34, shape: 'dome', station: 'toaster' },
  { id: 'chips', name: 'Chips', emoji: '🍟', color: 'yellow', thickness: 40, shape: 'side', station: 'fryer' },
]

const BY_ID = new Map<IngredientId, Ingredient>(INGREDIENTS.map((i) => [i.id, i]))

export function getIngredient(id: IngredientId): Ingredient {
  const found = BY_ID.get(id)
  if (!found) throw new Error(`Unknown ingredient: ${id}`)
  return found
}

/** Where each ingredient belongs in a tidy burger, bottom to top; sides after the top bun. */
export const STACK_ORDER = new Map<IngredientId, number>(INGREDIENTS.map((ing, i) => [ing.id, i]))
```

- [ ] **Step 5: Write tickets**

```ts
// src/lib/cafe/tickets.ts
import type { Ticket } from './types'

/**
 * Match tickets. `items` is a bag — any build order counts. Ramps 3 → 8 items,
 * duplicates only near the end. m13–m15 add chips so the fryer has work.
 */
export const MATCH_TICKETS: Ticket[] = [
  { id: 'm1', customer: 'Pip', face: '🐻', price: 3, items: ['bun-bottom', 'patty', 'bun-top'] },
  { id: 'm2', customer: 'Nunu', face: '🐰', price: 4, items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
  { id: 'm3', customer: 'Bo', face: '🐨', price: 4, items: ['bun-bottom', 'patty', 'lettuce', 'bun-top'] },
  { id: 'm4', customer: 'Mimi', face: '🐱', price: 5, items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
  { id: 'm5', customer: 'Dozer', face: '🐶', price: 5, items: ['bun-bottom', 'patty', 'ketchup', 'bun-top'] },
  { id: 'm6', customer: 'Kiki', face: '🦊', price: 6, items: ['bun-bottom', 'patty', 'cheese', 'pickle', 'mustard', 'bun-top'] },
  { id: 'm7', customer: 'Otto', face: '🦉', price: 7, items: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'onion', 'bun-top'] },
  { id: 'm8', customer: 'Wally', face: '🐳', price: 8, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] },
  { id: 'm9', customer: 'Juno', face: '🐸', price: 9, items: ['bun-bottom', 'patty', 'cheese', 'lettuce', 'tomato', 'ketchup', 'bun-top'] },
  { id: 'm10', customer: 'Pepper', face: '🐷', price: 10, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'cheese', 'pickle', 'mustard', 'bun-top'] },
  { id: 'm11', customer: 'Sprout', face: '🐢', price: 6, items: ['bun-bottom', 'lettuce', 'tomato', 'onion', 'bun-top'] },
  { id: 'm12', customer: 'Bramble', face: '🦔', price: 7, items: ['bun-bottom', 'patty', 'mustard', 'pickle', 'pickle', 'bun-top'] },
  { id: 'm13', customer: 'Flick', face: '🐧', price: 5, items: ['bun-bottom', 'patty', 'bun-top', 'chips'] },
  { id: 'm14', customer: 'Moss', face: '🐮', price: 7, items: ['bun-bottom', 'patty', 'cheese', 'ketchup', 'bun-top', 'chips'] },
  { id: 'm15', customer: 'Tilly', face: '🐯', price: 9, items: ['bun-bottom', 'patty', 'lettuce', 'tomato', 'cheese', 'bun-top', 'chips'] },
]

/**
 * Recipe tickets. `items` is ORDERED, 3–6 steps, bottom bun first, top bun last,
 * chips (when present) after the top bun as the final step.
 */
export const RECIPE_TICKETS: Ticket[] = [
  { id: 'r1', customer: 'Pip', face: '🐻', price: 3, items: ['bun-bottom', 'patty', 'bun-top'] },
  { id: 'r2', customer: 'Nunu', face: '🐰', price: 3, items: ['bun-bottom', 'cheese', 'bun-top'] },
  { id: 'r3', customer: 'Bo', face: '🐨', price: 4, items: ['bun-bottom', 'ketchup', 'patty', 'bun-top'] },
  { id: 'r4', customer: 'Mimi', face: '🐱', price: 4, items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
  { id: 'r5', customer: 'Dozer', face: '🐶', price: 5, items: ['bun-bottom', 'lettuce', 'patty', 'bun-top'] },
  { id: 'r6', customer: 'Kiki', face: '🦊', price: 6, items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
  { id: 'r7', customer: 'Otto', face: '🦉', price: 7, items: ['bun-bottom', 'mustard', 'patty', 'pickle', 'bun-top'] },
  { id: 'r8', customer: 'Wally', face: '🐳', price: 7, items: ['bun-bottom', 'patty', 'onion', 'cheese', 'bun-top'] },
  { id: 'r9', customer: 'Juno', face: '🐸', price: 8, items: ['bun-bottom', 'ketchup', 'patty', 'lettuce', 'bun-top'] },
  { id: 'r10', customer: 'Pepper', face: '🐷', price: 9, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] },
  { id: 'r11', customer: 'Sprout', face: '🐢', price: 5, items: ['bun-bottom', 'tomato', 'lettuce', 'bun-top'] },
  { id: 'r12', customer: 'Bramble', face: '🦔', price: 8, items: ['bun-bottom', 'patty', 'mustard', 'onion', 'bun-top'] },
  { id: 'r13', customer: 'Flick', face: '🐧', price: 5, items: ['bun-bottom', 'patty', 'bun-top', 'chips'] },
  { id: 'r14', customer: 'Moss', face: '🐮', price: 7, items: ['bun-bottom', 'cheese', 'patty', 'bun-top', 'chips'] },
  { id: 'r15', customer: 'Tilly', face: '🐯', price: 10, items: ['bun-bottom', 'patty', 'tomato', 'cheese', 'bun-top', 'chips'] },
]

/** How many customers are in one shift. */
export const SHIFT_LENGTH = 5
```

Note for r13–r15: the recipe test asserts the *last* item is `bun-top`. Chips breaks that. **Change the test** instead of the data — the rule is "bun-bottom first; bun-top last among *layers*":

```ts
  it('every recipe ticket starts with the bottom bun and its last layer is the top bun', () => {
    for (const t of RECIPE_TICKETS) {
      expect(t.items[0]).toBe('bun-bottom')
      const layers = t.items.filter((id) => id !== 'chips')
      expect(layers[layers.length - 1]).toBe('bun-top')
    }
  })
```

- [ ] **Step 6: Run to verify they pass**

Run: `npx vitest run src/lib/cafe`
Expected: PASS (10 tests)

- [ ] **Step 7: Commit**

```bash
git add src/lib/cafe
git commit -m "feat(cafe): domain types, ingredients incl. chips, 30 tickets

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: Rules (port) — canAccept / isComplete / remainingCount / pickShift

**Files:**
- Create: `src/lib/cafe/rules.ts`
- Create: `src/lib/cafe/rules.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/cafe/rules.test.ts
import { describe, expect, it } from 'vitest'
import { canAccept, isComplete, nextStepIndex, pickShift, remainingCount } from './rules'
import type { Ticket } from './types'

const MATCH: Ticket = { id: 't', customer: 'Pip', face: '🐻', price: 5, items: ['bun-bottom', 'patty', 'patty', 'cheese', 'bun-top'] }
const RECIPE: Ticket = { id: 'r', customer: 'Pip', face: '🐻', price: 4, items: ['bun-bottom', 'ketchup', 'patty', 'bun-top'] }

describe('canAccept', () => {
  it('match: accepts while the plate still needs one, in any order', () => {
    expect(canAccept('match', MATCH, [], 'bun-top')).toBe(true)
    expect(canAccept('match', MATCH, ['patty'], 'patty')).toBe(true)
    expect(canAccept('match', MATCH, ['patty', 'patty'], 'patty')).toBe(false)
    expect(canAccept('match', MATCH, [], 'lettuce')).toBe(false)
  })

  it('checkout behaves like match', () => {
    expect(canAccept('checkout', MATCH, [], 'cheese')).toBe(true)
    expect(canAccept('checkout', MATCH, ['cheese'], 'cheese')).toBe(false)
  })

  it('recipe: accepts only the very next step', () => {
    expect(canAccept('recipe', RECIPE, [], 'bun-bottom')).toBe(true)
    expect(canAccept('recipe', RECIPE, [], 'ketchup')).toBe(false)
    expect(canAccept('recipe', RECIPE, ['bun-bottom'], 'ketchup')).toBe(true)
    expect(canAccept('recipe', RECIPE, ['bun-bottom', 'ketchup', 'patty', 'bun-top'], 'cheese')).toBe(false)
  })
})

describe('isComplete', () => {
  it('match: same multiset, any order', () => {
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'patty', 'bun-bottom'])).toBe(true)
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'bun-bottom'])).toBe(false)
    expect(isComplete('match', MATCH, ['bun-top', 'cheese', 'patty', 'patty', 'bun-bottom', 'pickle'])).toBe(false)
  })

  it('recipe: exact sequence', () => {
    expect(isComplete('recipe', RECIPE, ['bun-bottom', 'ketchup', 'patty', 'bun-top'])).toBe(true)
    expect(isComplete('recipe', RECIPE, ['bun-bottom', 'patty', 'ketchup', 'bun-top'])).toBe(false)
  })
})

describe('nextStepIndex / remainingCount', () => {
  it('nextStepIndex is the plate length, clamped to the ticket', () => {
    expect(nextStepIndex(RECIPE, [])).toBe(0)
    expect(nextStepIndex(RECIPE, ['bun-bottom', 'ketchup'])).toBe(2)
    expect(nextStepIndex(RECIPE, ['a', 'b', 'c', 'd', 'e'] as never)).toBe(4)
  })

  it('remainingCount counts what the ticket still wants', () => {
    expect(remainingCount(MATCH, [], 'patty')).toBe(2)
    expect(remainingCount(MATCH, ['patty'], 'patty')).toBe(1)
    expect(remainingCount(MATCH, ['patty', 'patty'], 'patty')).toBe(0)
    expect(remainingCount(MATCH, [], 'lettuce')).toBe(0)
  })
})

describe('pickShift', () => {
  const pool: Ticket[] = [
    { ...MATCH, id: 'a', items: ['bun-bottom', 'patty', 'cheese', 'bun-top'] },
    { ...MATCH, id: 'b', items: ['bun-bottom', 'patty', 'bun-top'] },
    { ...MATCH, id: 'c', items: ['bun-bottom', 'patty', 'cheese', 'tomato', 'bun-top'] },
    { ...MATCH, id: 'd', items: ['bun-bottom', 'bun-top'] },
  ]

  it('returns n distinct tickets sorted shortest-first', () => {
    const rng = () => 0.5
    const shift = pickShift(pool, 3, rng)
    expect(shift).toHaveLength(3)
    expect(new Set(shift.map((t) => t.id)).size).toBe(3)
    for (let i = 1; i < shift.length; i++) expect(shift[i].items.length).toBeGreaterThanOrEqual(shift[i - 1].items.length)
  })

  it('never returns more than the pool has', () => {
    expect(pickShift(pool, 10, () => 0.1)).toHaveLength(4)
  })

  it('does not mutate the pool', () => {
    const before = pool.map((t) => t.id)
    pickShift(pool, 2, () => 0.9)
    expect(pool.map((t) => t.id)).toEqual(before)
  })
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/cafe/rules.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/cafe/rules.ts
import type { GameMode, IngredientId, Ticket } from './types'

function countOf(items: readonly IngredientId[], id: IngredientId): number {
  let n = 0
  for (const item of items) if (item === id) n++
  return n
}

/**
 * Can this ingredient go on the plate right now?
 *  Match / Checkout — yes while the plate still needs one of these, any order.
 *  Recipe           — yes only if it is the very next step.
 * A `false` is never a failure; the caller just bounces the tile.
 */
export function canAccept(mode: GameMode, ticket: Ticket, plate: readonly IngredientId[], candidate: IngredientId): boolean {
  if (mode === 'recipe') return ticket.items[plate.length] === candidate
  return countOf(plate, candidate) < countOf(ticket.items, candidate)
}

/** Does the plate match the ticket? Drives the Serve button, nothing else. */
export function isComplete(mode: GameMode, ticket: Ticket, plate: readonly IngredientId[]): boolean {
  if (plate.length !== ticket.items.length) return false
  if (mode === 'recipe') return ticket.items.every((id, i) => plate[i] === id)
  return ticket.items.every((id) => countOf(ticket.items, id) === countOf(plate, id))
}

/** Index of the recipe step the player is up to (Recipe mode only). */
export function nextStepIndex(ticket: Ticket, plate: readonly IngredientId[]): number {
  return Math.min(plate.length, ticket.items.length)
}

/** In Match mode, how many of this ingredient are still wanted (never negative). */
export function remainingCount(ticket: Ticket, plate: readonly IngredientId[], id: IngredientId): number {
  return Math.max(0, countOf(ticket.items, id) - countOf(plate, id))
}

/**
 * Pick the customers who turn up today: a random handful from the pool, then sorted
 * shortest-ticket-first so every shift ramps up gently. `rng` is injectable for tests.
 */
export function pickShift(pool: readonly Ticket[], n: number, rng: () => number = Math.random): Ticket[] {
  const copy = [...pool]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, n).sort((a, b) => a.items.length - b.items.length)
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/cafe/rules.test.ts`
Expected: PASS (10 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/cafe/rules.ts src/lib/cafe/rules.test.ts
git commit -m "feat(cafe): port pure build rules with injectable rng

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Checkout maths (port)

**Files:**
- Create: `src/lib/cafe/checkout.ts`
- Create: `src/lib/cafe/checkout.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/cafe/checkout.test.ts
import { describe, expect, it } from 'vitest'
import { DENOMINATIONS, formatMoney, getDenomination, isExact, shouldSoftReset, suggestChange, sumMoney } from './checkout'

describe('checkout maths', () => {
  it('has AUD-style play money smallest first with CB colour keys', () => {
    expect(DENOMINATIONS.map((d) => d.value)).toEqual([1, 2, 5, 10])
    expect(DENOMINATIONS.map((d) => d.kind)).toEqual(['coin', 'coin', 'note', 'note'])
    for (const d of DENOMINATIONS) expect(d.color).not.toMatch(/^#/)
  })

  it('sumMoney adds the pile', () => {
    expect(sumMoney([])).toBe(0)
    expect(sumMoney([2, 2, 1])).toBe(5)
  })

  it('isExact / shouldSoftReset', () => {
    expect(isExact([5], 5)).toBe(true)
    expect(isExact([2, 2], 5)).toBe(false)
    expect(shouldSoftReset([5, 1], 5)).toBe(true)
    expect(shouldSoftReset([5], 5)).toBe(false)
  })

  it('suggestChange gives the fewest pieces, smallest first', () => {
    expect(suggestChange(3)).toEqual([1, 2])
    expect(suggestChange(7)).toEqual([2, 5])
    expect(suggestChange(10)).toEqual([10])
    expect(sumMoney(suggestChange(9))).toBe(9)
  })

  it('formatMoney and getDenomination', () => {
    expect(formatMoney(7)).toBe('$7')
    expect(getDenomination(5).label).toBe('$5')
    expect(() => getDenomination(3)).toThrow(/Unknown denomination/)
  })
})
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/cafe/checkout.test.ts` → FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/cafe/checkout.ts
import type { CBColorKey } from './types'

/**
 * CHECKOUT — the maths layer. Pure, no React.
 *  - Runs AFTER a correct serve, never instead of one.
 *  - Whole dollars only. Play money is AUD-style: $1/$2 coins, $5/$10 notes.
 *  - Over the total is NOT a fail: `shouldSoftReset` says when to sweep the pile.
 */
export type DenominationKind = 'coin' | 'note'

export interface Denomination {
  value: number
  label: string
  kind: DenominationKind
  color: CBColorKey
}

/** Smallest first, so the tray reads left to right. */
export const DENOMINATIONS: Denomination[] = [
  { value: 1, label: '$1', kind: 'coin', color: 'yellow' },
  { value: 2, label: '$2', kind: 'coin', color: 'orange' },
  { value: 5, label: '$5', kind: 'note', color: 'pink' },
  { value: 10, label: '$10', kind: 'note', color: 'blue' },
]

const BY_VALUE = new Map(DENOMINATIONS.map((d) => [d.value, d]))

export function getDenomination(value: number): Denomination {
  const found = BY_VALUE.get(value)
  if (!found) throw new Error(`Unknown denomination: ${value}`)
  return found
}

export function sumMoney(picked: readonly number[]): number {
  return picked.reduce((total, value) => total + value, 0)
}

/** Exactly right — the only state that enables Pay. */
export function isExact(picked: readonly number[], price: number): boolean {
  return sumMoney(picked) === price
}

/** Gone past the price: sweep the pile and start over, kindly. */
export function shouldSoftReset(picked: readonly number[], price: number): boolean {
  return sumMoney(picked) > price
}

/** A worked example offered after a sweep, smallest piece first. */
export function suggestChange(price: number): number[] {
  const pile: number[] = []
  let left = price
  for (const { value } of [...DENOMINATIONS].sort((a, b) => b.value - a.value)) {
    while (left >= value) {
      pile.push(value)
      left -= value
    }
  }
  return pile.reverse()
}

export function formatMoney(dollars: number): string {
  return `$${dollars}`
}
```

- [ ] **Step 4: Run to verify pass** → `npx vitest run src/lib/cafe/checkout.test.ts` PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/cafe/checkout.ts src/lib/cafe/checkout.test.ts
git commit -m "feat(cafe): port checkout maths onto CB palette

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: Stations state machine (new, injected clock)

**Files:**
- Create: `src/lib/cafe/stations.ts`
- Create: `src/lib/cafe/stations.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/cafe/stations.test.ts
import { describe, expect, it } from 'vitest'
import { STATIONS, anyCooking, emptyStations, progress, startCooking, stationFor, takeReady, tick } from './stations'

describe('station defs', () => {
  it('grill has 2 slots, toaster and fryer 1; all cook between 1 and 6 seconds', () => {
    expect(STATIONS.grill.slots).toBe(2)
    expect(STATIONS.toaster.slots).toBe(1)
    expect(STATIONS.fryer.slots).toBe(1)
    for (const def of Object.values(STATIONS)) {
      expect(def.cookMs).toBeGreaterThanOrEqual(1000)
      expect(def.cookMs).toBeLessThanOrEqual(6000)
    }
  })

  it('stationFor maps cookables and returns undefined for the rest', () => {
    expect(stationFor('patty')?.id).toBe('grill')
    expect(stationFor('bun-top')?.id).toBe('toaster')
    expect(stationFor('chips')?.id).toBe('fryer')
    expect(stationFor('cheese')).toBeUndefined()
  })

  it('emptyStations has the right slot counts, all empty', () => {
    const s = emptyStations()
    expect(s.grill).toHaveLength(2)
    expect(s.toaster).toHaveLength(1)
    expect(s.fryer).toHaveLength(1)
    expect(s.grill.every((slot) => slot.kind === 'empty')).toBe(true)
  })
})

describe('startCooking', () => {
  it('fills the first empty slot with a cooking entry stamped now', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 1000)!
    expect(s.grill[0]).toEqual({ kind: 'cooking', id: 'patty', startedAt: 1000 })
    expect(s.grill[1].kind).toBe('empty')
  })

  it('uses the next free slot, then returns null when full', () => {
    let s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    s = startCooking(s, 'grill', 'patty', 10)!
    expect(s.grill[1]).toEqual({ kind: 'cooking', id: 'patty', startedAt: 10 })
    expect(startCooking(s, 'grill', 'patty', 20)).toBeNull()
  })

  it('refuses an ingredient the station does not accept', () => {
    expect(startCooking(emptyStations(), 'grill', 'cheese', 0)).toBeNull()
    expect(startCooking(emptyStations(), 'fryer', 'patty', 0)).toBeNull()
  })

  it('does not mutate its input', () => {
    const before = emptyStations()
    startCooking(before, 'toaster', 'bun-top', 0)
    expect(before.toaster[0].kind).toBe('empty')
  })
})

describe('tick', () => {
  it('promotes cooking → ready once cookMs has elapsed, leaves others alone', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    const early = tick(s, STATIONS.grill.cookMs - 1)
    expect(early.grill[0].kind).toBe('cooking')
    const done = tick(s, STATIONS.grill.cookMs)
    expect(done.grill[0]).toEqual({ kind: 'ready', id: 'patty' })
  })

  it('is idempotent and returns the same reference when nothing changes', () => {
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    const once = tick(s, 99999)
    const twice = tick(once, 99999)
    expect(twice).toBe(once)
    expect(tick(emptyStations(), 5)).toEqual(emptyStations())
  })
})

describe('takeReady', () => {
  it('returns the item and empties the slot', () => {
    const s = tick(startCooking(emptyStations(), 'fryer', 'chips', 0)!, 99999)
    const taken = takeReady(s, 'fryer', 0)!
    expect(taken.id).toBe('chips')
    expect(taken.stations.fryer[0].kind).toBe('empty')
  })

  it('returns null for an empty or still-cooking slot', () => {
    expect(takeReady(emptyStations(), 'grill', 0)).toBeNull()
    const cooking = startCooking(emptyStations(), 'grill', 'patty', 0)!
    expect(takeReady(cooking, 'grill', 0)).toBeNull()
  })
})

describe('progress / anyCooking', () => {
  it('progress is 0..1 clamped for cooking, 1 for ready, 0 for empty', () => {
    const def = STATIONS.grill
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 0 }, def, def.cookMs / 2)).toBeCloseTo(0.5)
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 0 }, def, def.cookMs * 3)).toBe(1)
    expect(progress({ kind: 'cooking', id: 'patty', startedAt: 100 }, def, 50)).toBe(0)
    expect(progress({ kind: 'ready', id: 'patty' }, def, 0)).toBe(1)
    expect(progress({ kind: 'empty' }, def, 0)).toBe(0)
  })

  it('anyCooking is true only while a slot is cooking', () => {
    expect(anyCooking(emptyStations())).toBe(false)
    const s = startCooking(emptyStations(), 'grill', 'patty', 0)!
    expect(anyCooking(s)).toBe(true)
    expect(anyCooking(tick(s, 99999))).toBe(false)
  })
})
```

- [ ] **Step 2: Run to verify failure** → `npx vitest run src/lib/cafe/stations.test.ts` FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/cafe/stations.ts
import type { IngredientId, SlotState, StationDef, StationId, StationsState } from './types'
import { getIngredient } from './ingredients'

/**
 * Cooking stations. Everything here is pure and takes `now` as a parameter so tests
 * use a fixed clock and the UI derives progress from timestamps (a backgrounded tab
 * resumes correct). Nothing ever burns: a ready slot waits forever.
 */
export const STATIONS: Record<StationId, StationDef> = {
  grill: { id: 'grill', label: 'GRILL', accepts: ['patty'], cookMs: 3000, slots: 2 },
  toaster: { id: 'toaster', label: 'TOASTER', accepts: ['bun-bottom', 'bun-top'], cookMs: 2000, slots: 1 },
  fryer: { id: 'fryer', label: 'FRYER', accepts: ['chips'], cookMs: 4000, slots: 1 },
}

export const STATION_IDS: StationId[] = ['grill', 'toaster', 'fryer']

export function stationFor(id: IngredientId): StationDef | undefined {
  const sid = getIngredient(id).station
  return sid ? STATIONS[sid] : undefined
}

export function emptyStations(): StationsState {
  return {
    grill: Array.from({ length: STATIONS.grill.slots }, () => ({ kind: 'empty' as const })),
    toaster: Array.from({ length: STATIONS.toaster.slots }, () => ({ kind: 'empty' as const })),
    fryer: Array.from({ length: STATIONS.fryer.slots }, () => ({ kind: 'empty' as const })),
  }
}

/** Put `id` on `stationId` at time `now`. Null when the station is full or won't take it. */
export function startCooking(stations: StationsState, stationId: StationId, id: IngredientId, now: number): StationsState | null {
  const def = STATIONS[stationId]
  if (!def.accepts.includes(id)) return null
  const slots = stations[stationId]
  const free = slots.findIndex((s) => s.kind === 'empty')
  if (free === -1) return null
  const next = slots.slice()
  next[free] = { kind: 'cooking', id, startedAt: now }
  return { ...stations, [stationId]: next }
}

/** Promote any cooking slot whose time is up. Returns the same reference if nothing changed. */
export function tick(stations: StationsState, now: number): StationsState {
  let changed = false
  const out = { ...stations }
  for (const sid of STATION_IDS) {
    const def = STATIONS[sid]
    const slots = stations[sid]
    let nextSlots: SlotState[] | null = null
    slots.forEach((slot, i) => {
      if (slot.kind === 'cooking' && now - slot.startedAt >= def.cookMs) {
        if (!nextSlots) nextSlots = slots.slice()
        nextSlots[i] = { kind: 'ready', id: slot.id }
      }
    })
    if (nextSlots) {
      out[sid] = nextSlots
      changed = true
    }
  }
  return changed ? out : stations
}

/** Take a ready item off a slot. Null if the slot is empty or still cooking. */
export function takeReady(stations: StationsState, stationId: StationId, slot: number): { stations: StationsState; id: IngredientId } | null {
  const current = stations[stationId][slot]
  if (!current || current.kind !== 'ready') return null
  const next = stations[stationId].slice()
  next[slot] = { kind: 'empty' }
  return { stations: { ...stations, [stationId]: next }, id: current.id }
}

/** 0..1 fill for the cook ring. */
export function progress(slot: SlotState, def: StationDef, now: number): number {
  if (slot.kind === 'empty') return 0
  if (slot.kind === 'ready') return 1
  return Math.min(1, Math.max(0, (now - slot.startedAt) / def.cookMs))
}

export function anyCooking(stations: StationsState): boolean {
  return STATION_IDS.some((sid) => stations[sid].some((s) => s.kind === 'cooking'))
}
```

- [ ] **Step 4: Run to verify pass** → `npx vitest run src/lib/cafe/stations.test.ts` PASS (12 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/cafe/stations.ts src/lib/cafe/stations.test.ts
git commit -m "feat(cafe): pure cooking-station state machine with injected clock

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Unlocks (pure, per child)

**Files:**
- Create: `src/lib/cafe/unlocks.ts`
- Create: `src/lib/cafe/unlocks.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
// src/lib/cafe/unlocks.test.ts
import { describe, expect, it } from 'vitest'
import { isUnlocked, unlockAfterShift, newlyUnlocked, type UnlockRecord } from './unlocks'

describe('unlocks', () => {
  it('match is always open; recipe and checkout start locked', () => {
    const rec: UnlockRecord = {}
    expect(isUnlocked(rec, 'kidA', 'match')).toBe(true)
    expect(isUnlocked(rec, 'kidA', 'recipe')).toBe(false)
    expect(isUnlocked(rec, 'kidA', 'checkout')).toBe(false)
  })

  it('finishing match opens recipe, finishing recipe opens checkout — per child', () => {
    let rec: UnlockRecord = {}
    rec = unlockAfterShift(rec, 'kidA', 'match')
    expect(isUnlocked(rec, 'kidA', 'recipe')).toBe(true)
    expect(isUnlocked(rec, 'kidB', 'recipe')).toBe(false)
    rec = unlockAfterShift(rec, 'kidA', 'recipe')
    expect(isUnlocked(rec, 'kidA', 'checkout')).toBe(true)
  })

  it('finishing checkout opens nothing new; nothing ever re-locks', () => {
    let rec: UnlockRecord = { kidA: ['recipe', 'checkout'] }
    rec = unlockAfterShift(rec, 'kidA', 'checkout')
    expect(rec.kidA).toEqual(['recipe', 'checkout'])
    rec = unlockAfterShift(rec, 'kidA', 'match')
    expect(rec.kidA).toEqual(['recipe', 'checkout'])
  })

  it('newlyUnlocked reports the mode a shift just opened, or null', () => {
    expect(newlyUnlocked({}, 'kidA', 'match')).toBe('recipe')
    expect(newlyUnlocked({ kidA: ['recipe'] }, 'kidA', 'match')).toBeNull()
    expect(newlyUnlocked({ kidA: ['recipe'] }, 'kidA', 'recipe')).toBe('checkout')
    expect(newlyUnlocked({}, 'kidA', 'checkout')).toBeNull()
  })
})
```

- [ ] **Step 2: Run to verify failure** → FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
// src/lib/cafe/unlocks.ts
import type { GameMode } from './types'

/** childId → modes opened beyond Match. Match is implicit and always open. */
export type UnlockRecord = Record<string, GameMode[]>

const NEXT: Partial<Record<GameMode, GameMode>> = { match: 'recipe', recipe: 'checkout' }

export function isUnlocked(rec: UnlockRecord, childId: string, mode: GameMode): boolean {
  if (mode === 'match') return true
  return (rec[childId] ?? []).includes(mode)
}

/** The mode this shift would open for the child, or null if none / already open. */
export function newlyUnlocked(rec: UnlockRecord, childId: string, finished: GameMode): GameMode | null {
  const next = NEXT[finished]
  if (!next) return null
  return isUnlocked(rec, childId, next) ? null : next
}

/** Finishing a shift opens the next mode along. Never re-locks. Returns a new record. */
export function unlockAfterShift(rec: UnlockRecord, childId: string, finished: GameMode): UnlockRecord {
  const opened = newlyUnlocked(rec, childId, finished)
  if (!opened) return rec
  return { ...rec, [childId]: [...(rec[childId] ?? []), opened] }
}
```

- [ ] **Step 4: Run to verify pass** → PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/cafe/unlocks.ts src/lib/cafe/unlocks.test.ts
git commit -m "feat(cafe): per-child mode unlocks

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Home screen + screen machine (Match only, no shift yet)

**Files:**
- Create: `src/features/cafe/HomeScreen.tsx`
- Modify: `src/features/cafe/CafePage.tsx`
- Modify: `src/features/cafe/CafePage.test.tsx`

- [ ] **Step 1: Add failing tests**

Append inside `describe('CafePage')`:

```tsx
  it('home shows three mode cards; only Match is open for a fresh child', () => {
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /match mode/i })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: /checkout mode, locked/i })).toHaveAttribute('aria-disabled', 'true')
  })

  it('unlocks are per child', () => {
    localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidB: ['recipe'] }))
    seed()
    renderPage()
    expect(screen.getByRole('button', { name: /recipe mode, locked/i })).toBeInTheDocument()
    fireEvent.click(screen.getByTitle('Bo'))
    expect(screen.getByRole('button', { name: /recipe mode\./i })).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('tapping a locked card does nothing', () => {
    seed()
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /recipe mode, locked/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument() // still on home
  })
```

Add `fireEvent` to the RTL import.

- [ ] **Step 2: Run to verify failure** → `npx vitest run src/features/cafe/CafePage.test.tsx` FAIL (no mode cards).

- [ ] **Step 3: Write HomeScreen**

```tsx
// src/features/cafe/HomeScreen.tsx
import type { GameMode } from '../../lib/cafe/types'
import { CB, CBCaption, CBDots, cbPanel } from '../../design-system'
import { rotationFor } from '../../lib/hash'

interface Props {
  isOpen: (mode: GameMode) => boolean
  onPick: (mode: GameMode) => void
}

interface ModeInfo {
  mode: GameMode
  icon: string
  name: string
  desc: string
  lockedHint: string
  fill: string
}

const MODES: ModeInfo[] = [
  { mode: 'match', icon: '🍔', name: 'Match', desc: 'Build the order. Any order you like!', lockedHint: '', fill: CB.yellow },
  { mode: 'recipe', icon: '🔢', name: 'Recipe', desc: 'Follow the steps, 1, 2, 3…', lockedHint: 'Finish a Match shift to open this', fill: CB.green },
  { mode: 'checkout', icon: '💰', name: 'Checkout', desc: 'Build it, then count out the coins.', lockedHint: 'Finish a Recipe shift to open this', fill: CB.pink },
]

/** Home and mode select are one screen: one tap to start playing. */
export function HomeScreen({ isOpen, onPick }: Props) {
  return (
    <div className="flex flex-col items-center gap-4">
      <CBCaption rot={-1.5}>LITTLE CAFE</CBCaption>
      <p className="font-body text-sm font-bold text-cb-mute">A calm little cafe. No clocks, no rush.</p>

      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
        {MODES.map((m) => {
          const open = isOpen(m.mode)
          return (
            <button
              key={m.mode}
              type="button"
              onClick={() => open && onPick(m.mode)}
              aria-disabled={!open}
              aria-label={open ? `${m.name} mode. ${m.desc}` : `${m.name} mode, locked. ${m.lockedHint}`}
              className="cb-lift cb-pop flex min-h-[120px] flex-col items-center justify-center gap-2 p-4 text-center"
              style={cbPanel({
                background: open ? m.fill : CB.paper,
                transform: `rotate(${rotationFor(m.mode, 2)}deg)`,
                opacity: open ? 1 : 0.75,
              })}
            >
              {open && <CBDots />}
              <span className="relative text-4xl" aria-hidden="true">{open ? m.icon : '🔒'}</span>
              <span className="relative font-display text-xl">{m.name.toUpperCase()}</span>
              <span className="relative font-body text-xs font-bold text-cb-ink">{open ? m.desc : m.lockedHint}</span>
            </button>
          )
        })}
      </div>

      <p className="font-body text-xs font-bold text-cb-mute">Five customers a shift. Everybody leaves happy.</p>
    </div>
  )
}
```

- [ ] **Step 4: Wire the screen machine in CafePage**

Replace `src/features/cafe/CafePage.tsx` with:

```tsx
// src/features/cafe/CafePage.tsx
import { useCallback, useState } from 'react'
import { useFamily } from '../../contexts/FamilyContext'
import { usePersistentState } from '../../lib/storage'
import { CB, CBCrewDot } from '../../design-system'
import type { GameMode } from '../../lib/cafe/types'
import { isUnlocked, type UnlockRecord } from '../../lib/cafe/unlocks'
import { HomeScreen } from './HomeScreen'

type Screen = 'home' | 'shift' | 'summary'

export function CafePage() {
  const { children: crew } = useFamily()
  const [playerId, setPlayerId] = useState<string | null>(crew[0]?.id ?? null)
  const [unlocks] = usePersistentState<UnlockRecord>('st_cafe_unlocks', {})
  const [screen, setScreen] = useState<Screen>('home')
  const [mode, setMode] = useState<GameMode>('match')

  const isOpen = useCallback((m: GameMode) => (playerId ? isUnlocked(unlocks, playerId, m) : m === 'match'), [playerId, unlocks])

  const startMode = useCallback((next: GameMode) => {
    setMode(next)
    setScreen('shift')
  }, [])

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Player">
        <span className="font-body text-sm font-bold">Playing as:</span>
        {crew.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setPlayerId(c.id)}
            aria-pressed={playerId === c.id}
            title={c.name}
            className="cb-bump"
          >
            <CBCrewDot child={c} size={36} ring={playerId === c.id ? CB.yellow : undefined} />
          </button>
        ))}
      </div>

      {screen === 'home' && <HomeScreen isOpen={isOpen} onPick={startMode} />}
      {screen === 'shift' && <p className="font-display">SHIFT: {mode.toUpperCase()}</p>}
    </div>
  )
}
```

- [ ] **Step 5: Run to verify pass** → `npx vitest run src/features/cafe/CafePage.test.tsx` PASS (4 tests)

- [ ] **Step 6: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): home screen with per-child mode cards

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Tray, Plate, TicketCard, Celebration (presentational)

**Files:**
- Create: `src/features/cafe/Tray.tsx`
- Create: `src/features/cafe/Plate.tsx`
- Create: `src/features/cafe/TicketCard.tsx`
- Create: `src/features/cafe/Celebration.tsx`
- Create: `src/features/cafe/cafeColors.ts`

No new tests this task: these are pure presentation and get covered through `ShiftScreen` in Task 9. Keep every prop explicit.

- [ ] **Step 1: Colour helper**

```ts
// src/features/cafe/cafeColors.ts
import { CB } from '../../design-system'
import type { CBColorKey } from '../../lib/cafe/types'

/** Resolve a palette key from lib/cafe data to the actual CB token. */
export function cbColor(key: CBColorKey): string {
  return CB[key]
}
```

- [ ] **Step 2: Tray**

```tsx
// src/features/cafe/Tray.tsx
import type { IngredientId } from '../../lib/cafe/types'
import { INGREDIENTS } from '../../lib/cafe/ingredients'
import { CB } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import { cbColor } from './cafeColors'

interface Props {
  onPick: (id: IngredientId) => void
  /** The tile to wobble, plus a token so the same tile can wobble twice. */
  nudge: { id: IngredientId; token: number } | null
}

/** Every tile stays tappable at all times — a wrong tap wobbles, never greys out. */
export function Tray({ onPick, nudge }: Props) {
  return (
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Ingredient tray">
      {INGREDIENTS.map((ing) => {
        const nudged = nudge?.id === ing.id
        return (
          <button
            key={nudged ? `${ing.id}-n${nudge.token}` : ing.id}
            type="button"
            onClick={() => onPick(ing.id)}
            aria-label={`Add ${ing.name}`}
            className={`cb-raise relative flex h-16 w-16 flex-col items-center justify-center gap-0.5 border-[3px] border-cb-ink font-body text-[10px] font-bold text-cb-ink ${nudged ? 'animate-[cb-shake_0.5s]' : ''}`}
            style={{ background: cbColor(ing.color), transform: `rotate(${rotationFor(ing.id, 2)}deg)` }}
          >
            <span className="text-2xl" aria-hidden="true">{ing.emoji}</span>
            {ing.name.toUpperCase()}
            {ing.station && (
              <span
                aria-hidden="true"
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-[2px] border-cb-ink text-[11px]"
                style={{ background: CB.orange }}
              >
                🔥
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 3: Plate**

```tsx
// src/features/cafe/Plate.tsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PlateItem } from '../../lib/cafe/types'
import { STACK_ORDER, getIngredient } from '../../lib/cafe/ingredients'
import { CB, cbPanel } from '../../design-system'
import { cbColor } from './cafeColors'

interface Props {
  items: PlateItem[]
  /** Match/Checkout: tidy the stack into burger order. Recipe keeps literal order. */
  autoStack: boolean
  onRemove: (key: string) => void
}

const MIN_SCALE = 0.5

/** The stack in the middle. Sides (chips) sit beside the burger, not in it. */
export function Plate({ items, autoStack, onRemove }: Props) {
  const areaRef = useRef<HTMLDivElement>(null)
  const scalerRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  const fit = useCallback(() => {
    const area = areaRef.current
    const scaler = scalerRef.current
    if (!area || !scaler) return
    const available = area.clientHeight
    const natural = scaler.offsetHeight
    if (!available || !natural) return
    setScale(Math.min(1, Math.max(MIN_SCALE, (available - 8) / natural)))
  }, [])

  useLayoutEffect(fit, [fit, items.length])

  useEffect(() => {
    const area = areaRef.current
    if (!area || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(area)
    return () => observer.disconnect()
  }, [fit])

  const ordered = autoStack ? [...items].sort((a, b) => (STACK_ORDER.get(a.id) ?? 0) - (STACK_ORDER.get(b.id) ?? 0)) : items
  const layers = ordered.filter((i) => getIngredient(i.id).shape !== 'side')
  const sides = ordered.filter((i) => getIngredient(i.id).shape === 'side')

  return (
    <div ref={areaRef} className="relative flex min-h-[220px] flex-1 items-end justify-center" style={cbPanel({ padding: 12, background: CB.blue })}>
      <div ref={scalerRef} className="flex items-end gap-4" style={{ transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
        <div className="flex flex-col-reverse items-center" role="list" aria-label="Plate">
          {layers.map((item) => {
            const ing = getIngredient(item.id)
            const radius = ing.shape === 'dome' ? '50% 50% 6px 6px / 100% 100% 6px 6px' : ing.shape === 'base' ? '6px 6px 50% 50% / 6px 6px 60% 60%' : 0
            return (
              <span
                key={item.key}
                role="listitem"
                className="relative flex w-36 items-center justify-center border-[3px] border-cb-ink"
                style={{ background: cbColor(ing.color), height: ing.thickness, borderRadius: radius, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
              >
                <span className="text-sm" aria-hidden="true">{ing.emoji}</span>
                <button
                  type="button"
                  className="absolute inset-0 -inset-x-4 opacity-0 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-cb-blue"
                  onClick={() => onRemove(item.key)}
                  aria-label={`Take off the ${ing.name}`}
                />
              </span>
            )
          })}
        </div>
        {sides.map((item) => {
          const ing = getIngredient(item.id)
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onRemove(item.key)}
              aria-label={`Take off the ${ing.name}`}
              className="flex h-16 w-14 items-center justify-center border-[3px] border-cb-ink text-3xl"
              style={{ background: cbColor(ing.color), boxShadow: `3px 3px 0 0 ${CB.ink}` }}
            >
              {ing.emoji}
            </button>
          )
        })}
      </div>
      {items.length === 0 && (
        <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-body text-sm font-bold text-cb-paper-hi">
          Tap food below to start building 👇
        </p>
      )}
    </div>
  )
}
```

- [ ] **Step 4: TicketCard**

```tsx
// src/features/cafe/TicketCard.tsx
import type { GameMode, IngredientId, Ticket } from '../../lib/cafe/types'
import { getIngredient } from '../../lib/cafe/ingredients'
import { nextStepIndex, remainingCount } from '../../lib/cafe/rules'
import { formatMoney } from '../../lib/cafe/checkout'
import { CB, CBBubble, CBBurst } from '../../design-system'

interface Props {
  mode: GameMode
  ticket: Ticket
  plate: IngredientId[]
  customerNumber: number
  customerTotal: number
  happy: boolean
}

function groupItems(items: IngredientId[]): { id: IngredientId; total: number }[] {
  const order: IngredientId[] = []
  const totals = new Map<IngredientId, number>()
  for (const id of items) {
    if (!totals.has(id)) order.push(id)
    totals.set(id, (totals.get(id) ?? 0) + 1)
  }
  return order.map((id) => ({ id, total: totals.get(id) ?? 0 }))
}

/** The big readable order. Pictures first; names are for a grown-up reading along. */
export function TicketCard({ mode, ticket, plate, customerNumber, customerTotal, happy }: Props) {
  const stepIndex = nextStepIndex(ticket, plate)
  return (
    <section aria-label={`Order for ${ticket.customer}`} className="flex items-start gap-3">
      <div
        className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3.5px] border-cb-ink text-3xl ${happy ? 'animate-[cb-slap_0.3s]' : ''}`}
        style={{ background: CB.yellow }}
        aria-hidden="true"
      >
        {ticket.face}
      </div>
      <CBBubble tail="bl" style={{ flex: 1 }}>
        <div className="flex items-center justify-between gap-2">
          <span>
            <b>{ticket.customer}</b> would like…
          </span>
          <span className="text-xs text-cb-mute">
            Customer {customerNumber} of {customerTotal}
          </span>
        </div>

        {mode === 'recipe' ? (
          <ol className="mt-2 flex flex-wrap gap-2">
            {ticket.items.map((id, i) => {
              const ing = getIngredient(id)
              const done = i < stepIndex
              const current = i === stepIndex
              return (
                <li
                  key={`${id}-${i}`}
                  className={`flex items-center gap-1 border-[3px] border-cb-ink px-2 py-1 ${done ? 'opacity-50' : ''}`}
                  style={{ background: current ? CB.yellow : CB.paperHi }}
                  aria-current={current ? 'step' : undefined}
                >
                  <span className="font-display">{i + 1}</span>
                  <span aria-hidden="true">{ing.emoji}</span>
                  {ing.station && <span aria-hidden="true">🔥</span>}
                  <span className="text-xs">{ing.name}</span>
                  {done && <span aria-hidden="true">✓</span>}
                </li>
              )
            })}
          </ol>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {groupItems(ticket.items).map(({ id, total }) => {
              const ing = getIngredient(id)
              const left = remainingCount(ticket, plate, id)
              return (
                <li
                  key={id}
                  aria-label={`${total} ${ing.name}${left === 0 ? ', done' : ''}`}
                  className={`relative flex h-12 w-12 items-center justify-center border-[3px] border-cb-ink text-2xl ${left === 0 ? 'opacity-50' : ''}`}
                  style={{ background: CB.paperHi }}
                >
                  <span aria-hidden="true">{ing.emoji}</span>
                  {total > 1 && (
                    <span aria-hidden="true" className="absolute -right-2 -top-2 border-[2px] border-cb-ink px-1 font-display text-xs" style={{ background: CB.yellow }}>
                      ×{total}
                    </span>
                  )}
                  {left === 0 && <span aria-hidden="true" className="absolute -bottom-2 -right-2 font-display text-cb-green">✓</span>}
                </li>
              )
            })}
          </ul>
        )}

        <p className="mt-2 text-xs text-cb-mute">
          {mode === 'recipe' ? 'Add them in order, 1 first! 🔢' : mode === 'checkout' ? 'Build it first — then count out the money!' : 'Any order you like!'}
        </p>
      </CBBubble>
      {mode === 'checkout' && (
        <div aria-label={`Costs ${ticket.price} dollars`}>
          <CBBurst size={64} fill={CB.green} textColor={CB.ink} text={formatMoney(ticket.price)} fontSize={18} rot={8} />
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 5: Celebration**

```tsx
// src/features/cafe/Celebration.tsx
import { CB, CBBurst } from '../../design-system'

interface Props {
  face: string
  customer: string
  text?: string
  note?: string
}

/** The soft "well done" between customers. Dismisses itself; nobody taps through praise. */
export function Celebration({ face, customer, text = 'YUM!\nTHANK YOU!', note }: Props) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
      <span className="text-6xl animate-[cb-slap_0.3s]" aria-hidden="true">{face}</span>
      <CBBurst size={130} fill={CB.yellow} textColor={CB.ink} text={text} fontSize={16} rot={-5} slap />
      {note && <span className="font-body text-sm font-bold">{note}</span>}
      <span className="sr-only">{customer} is happy with their order.</span>
    </div>
  )
}
```

- [ ] **Step 6: Typecheck + lint**

Run: `npx tsc --noEmit && npx eslint src/features/cafe`
Expected: exit 0. (Fix any unused-import complaints inline.)

- [ ] **Step 7: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): Comic Book tray, plate, ticket and celebration components

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: ShiftScreen — Match mode end to end (no stations yet)

**Files:**
- Create: `src/features/cafe/ShiftScreen.tsx`
- Modify: `src/features/cafe/CafePage.tsx`
- Modify: `src/features/cafe/CafePage.test.tsx`

For this task only, cookable items go straight to the plate. Task 10 adds the station detour. To keep tests deterministic, `ShiftScreen` takes a `rng` prop that `CafePage` leaves undefined in prod and tests set to a constant via a dealt-tickets override.

- [ ] **Step 1: Add failing tests**

Add at top of the test file after `renderPage`:

```tsx
import { CBSound } from '../../lib/audio'
vi.mock('../../lib/audio', () => ({ CBSound: { enabled: true, play: vi.fn() } }))

function startMatch() {
  fireEvent.click(screen.getByRole('button', { name: /match mode/i }))
}
/** Adds an ingredient to the plate. Task 10 teaches this to cook first when needed. */
function addToPlate(name: string) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^add ${name}$`, 'i') }))
}
```

Add `vi, afterEach` to the vitest import and `act` to the RTL import. Switch the top-level hooks to fake timers now (Task 10's cook rings need them, and Days does the same):

```tsx
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 9, 7, 10, 0, 0))
})
afterEach(() => {
  vi.useRealTimers()
})
```

Append tests:

```tsx
  it('match shift: serve is disabled until the plate matches, then serve advances', () => {
    seed()
    renderPage()
    startMatch()
    expect(screen.getByRole('button', { name: /keep building/i })).toBeDisabled()
    // Pip (m1, 3 items) is first in the mocked deal.
    addToPlate('bottom bun')
    addToPlate('patty')
    addToPlate('top bun')
    expect(screen.getByRole('button', { name: /serve it/i })).toBeEnabled()
  })

  it('a wrong tap wobbles the tile and adds nothing', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /add onion/i }))
    expect(screen.queryByRole('button', { name: /take off the onion/i })).not.toBeInTheDocument()
    expect(CBSound.play).toHaveBeenCalledWith('unpop')
  })

  it('undo and tapping a layer both remove it', () => {
    seed()
    renderPage()
    startMatch()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /take off the patty/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
    addToPlate('patty')
    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
  })

  it('home button returns to the mode picker', () => {
    seed()
    renderPage()
    startMatch()
    fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
    expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument()
  })
```

The first-customer assumption holds because `pickShift` sorts shortest-first and Pip (`m1`, 3 items) is the only 3-item Match ticket **only if dealt**. To make it deterministic, `CafePage` must seed the shift from a fixed pool in tests. Do this: `ShiftScreen` accepts `tickets: Ticket[]`; `CafePage` builds them with `pickShift(pool, SHIFT_LENGTH)` at shift start. In the test file, mock `pickShift` to return a fixed deal:

```tsx
vi.mock('../../lib/cafe/rules', async () => {
  const actual = await vi.importActual<typeof import('../../lib/cafe/rules')>('../../lib/cafe/rules')
  return { ...actual, pickShift: (pool: Ticket[], n: number) => pool.slice(0, n) }
})
import type { Ticket } from '../../lib/cafe/types'
```

With `pool.slice(0, 5)`, Match deals m1–m5 (Pip first, 3 items). Recipe deals r1–r5.

- [ ] **Step 2: Run to verify failure** → FAIL (no shift UI).

- [ ] **Step 3: Write ShiftScreen (Match/Recipe build loop, no stations, no money yet)**

```tsx
// src/features/cafe/ShiftScreen.tsx
import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameMode, IngredientId, PlateItem, Ticket } from '../../lib/cafe/types'
import { canAccept, isComplete } from '../../lib/cafe/rules'
import { CBSound } from '../../lib/audio'
import { CB } from '../../design-system'
import { TicketCard } from './TicketCard'
import { Plate } from './Plate'
import { Tray } from './Tray'
import { Celebration } from './Celebration'

interface Props {
  mode: GameMode
  tickets: Ticket[]
  onExit: () => void
  /** Called once every customer is served (and paid, in Checkout). `earned` is dollars. */
  onFinish: (served: number, earned: number) => void
}

const CELEBRATION_MS = 1600

export function ShiftScreen({ mode, tickets, onExit, onFinish }: Props) {
  const [index, setIndex] = useState(0)
  const [plate, setPlate] = useState<PlateItem[]>([])
  const [nudge, setNudge] = useState<{ id: IngredientId; token: number } | null>(null)
  const [celebrating, setCelebrating] = useState(false)
  const [earned] = useState(0)
  const keyCounter = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const ticket = tickets[index]
  const plateIds = plate.map((p) => p.id)
  const complete = isComplete(mode, ticket, plateIds)
  const busy = celebrating

  const advance = useCallback(
    (takings: number) => {
      setPlate([])
      if (index + 1 >= tickets.length) onFinish(tickets.length, takings)
      else setIndex((i) => i + 1)
    },
    [index, onFinish, tickets.length],
  )

  const placeOnPlate = useCallback(
    (id: IngredientId): boolean => {
      if (!canAccept(mode, ticket, plateIds, id)) {
        setNudge({ id, token: Date.now() })
        CBSound.play('unpop')
        after(500, () => setNudge(null))
        return false
      }
      keyCounter.current += 1
      setPlate((prev) => [...prev, { key: `k${keyCounter.current}`, id }])
      CBSound.play('pop')
      return true
    },
    [after, mode, plateIds, ticket],
  )

  const handlePick = useCallback(
    (id: IngredientId) => {
      if (busy) return
      placeOnPlate(id)
    },
    [busy, placeOnPlate],
  )

  const handleRemove = useCallback((key: string) => {
    if (busy) return
    setPlate((prev) => prev.filter((item) => item.key !== key))
  }, [busy])

  const handleUndo = useCallback(() => {
    if (busy) return
    setPlate((prev) => prev.slice(0, -1))
  }, [busy])

  const handleServe = useCallback(() => {
    if (!complete || busy) return
    setCelebrating(true)
    CBSound.play('tada')
    after(CELEBRATION_MS, () => {
      setCelebrating(false)
      advance(earned)
    })
  }, [advance, after, busy, complete, earned])

  return (
    <div className="relative flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onExit} aria-label="Back to the front door" className="cb-raise border-[3px] border-cb-ink bg-cb-paper-hi px-3 py-2 text-xl">
          🏠
        </button>
        <div className="flex flex-1 justify-center gap-1" aria-label={`Customer ${index + 1} of ${tickets.length}`}>
          {tickets.map((t, i) => (
            <span key={t.id} aria-hidden="true" className="h-3 w-3 rounded-full border-[2px] border-cb-ink" style={{ background: i < index ? CB.green : CB.paperHi }} />
          ))}
        </div>
        <span className="font-display text-sm" aria-label={`Tip jar: ${index} coins`}>
          🫙 {index}
        </span>
      </div>

      <TicketCard mode={mode} ticket={ticket} plate={plateIds} customerNumber={index + 1} customerTotal={tickets.length} happy={celebrating} />

      <Plate items={plate} autoStack={mode !== 'recipe'} onRemove={handleRemove} />

      <div className="flex items-stretch gap-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={plate.length === 0}
          aria-label="Undo: take off the top thing"
          className="cb-raise w-16 border-[3px] border-cb-ink bg-cb-paper-hi font-display text-2xl disabled:opacity-40"
        >
          ↶
        </button>
        <button
          type="button"
          onClick={handleServe}
          disabled={!complete}
          className="cb-raise flex-1 border-[3.5px] border-cb-ink py-3 font-display text-xl disabled:opacity-60"
          style={{ background: complete ? CB.green : CB.paper }}
        >
          {complete ? 'SERVE IT! 🛎️' : 'KEEP BUILDING…'}
        </button>
      </div>

      <Tray onPick={handlePick} nudge={nudge} />

      {celebrating && <Celebration face={ticket.face} />}
    </div>
  )
}
```

- [ ] **Step 4: Wire into CafePage**

In `CafePage.tsx` add imports and a shift-key remount:

```tsx
import { useMemo } from 'react' // merge into the existing react import
import { pickShift } from '../../lib/cafe/rules'
import { MATCH_TICKETS, RECIPE_TICKETS, SHIFT_LENGTH } from '../../lib/cafe/tickets'
import { ShiftScreen } from './ShiftScreen'
```

State and handlers (inside the component, after `mode`):

```tsx
  const [shiftKey, setShiftKey] = useState(0)
  const tickets = useMemo(
    () => pickShift(mode === 'recipe' ? RECIPE_TICKETS : MATCH_TICKETS, SHIFT_LENGTH),
    // shiftKey is the deliberate re-deal trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, shiftKey],
  )
  const goHome = useCallback(() => setScreen('home'), [])
  const finishShift = useCallback((_served: number, _earned: number) => {
    setScreen('home') // Task 11 replaces this with the summary
  }, [])
```

Update `startMode` to bump the key:

```tsx
  const startMode = useCallback((next: GameMode) => {
    setMode(next)
    setShiftKey((k) => k + 1)
    setScreen('shift')
  }, [])
```

Replace the placeholder shift render:

```tsx
      {screen === 'shift' && <ShiftScreen key={shiftKey} mode={mode} tickets={tickets} onExit={goHome} onFinish={finishShift} />}
```

- [ ] **Step 5: Run to verify pass** → `npx vitest run src/features/cafe/CafePage.test.tsx` PASS (8 tests). Then `npx tsc --noEmit`.

- [ ] **Step 6: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): shift screen with build, serve, undo and celebration

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: Stations column wired into the shift

**Files:**
- Create: `src/features/cafe/StationsColumn.tsx`
- Modify: `src/features/cafe/ShiftScreen.tsx`
- Modify: `src/features/cafe/CafePage.test.tsx`

- [ ] **Step 1: Add failing tests**

First, teach the Task 9 helper to cook. Replace `addToPlate` with:

```tsx
const COOK_MS: Record<string, number> = { patty: 3000, 'bottom bun': 2000, 'top bun': 2000, chips: 4000 }

/** Adds an ingredient to the plate, cooking it at its station first when it needs it. */
function addToPlate(name: string) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^add ${name}$`, 'i') }))
  const cook = COOK_MS[name]
  if (cook === undefined) return
  act(() => {
    vi.advanceTimersByTime(cook + 100)
  })
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`${name} ready`, 'i') }))
}
```

The Task 9 tests keep passing unchanged. Then append:

```tsx
  describe('stations', () => {
    it('tapping a cookable tile puts it on its station, not the plate', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, cooking patty/i })).toBeInTheDocument()
    })

    it('a cooking slot becomes ready after its cook time and tapping it plates the item', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      act(() => {
        vi.advanceTimersByTime(3100)
      })
      const ready = screen.getByRole('button', { name: /grill slot 1, patty ready/i })
      fireEvent.click(ready)
      expect(screen.getByRole('button', { name: /take off the patty/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, empty/i })).toBeInTheDocument()
    })

    it('a full station nudges instead of accepting a third patty', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      vi.mocked(CBSound.play).mockClear()
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      expect(CBSound.play).toHaveBeenCalledWith('unpop')
      expect(screen.getAllByRole('button', { name: /grill slot \d, cooking patty/i })).toHaveLength(2)
    })

    it('a ready item the plate does not want yet stays on the station (recipe)', () => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /recipe mode\./i }))
      // r1 = bun-bottom, patty, bun-top. Cook a patty first; the recipe wants the bun first.
      fireEvent.click(screen.getByRole('button', { name: /add patty/i }))
      act(() => {
        vi.advanceTimersByTime(3100)
      })
      fireEvent.click(screen.getByRole('button', { name: /grill slot 1, patty ready/i }))
      expect(screen.queryByRole('button', { name: /take off the patty/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: /grill slot 1, patty ready/i })).toBeInTheDocument()
    })

    it('leaving the shift clears the stations', () => {
      seed()
      renderPage()
      startMatch()
      fireEvent.click(screen.getByRole('button', { name: /add chips/i }))
      fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
      startMatch()
      expect(screen.getByRole('button', { name: /fryer slot 1, empty/i })).toBeInTheDocument()
    })
  })
```

- [ ] **Step 2: Run to verify failure** → FAIL (no station buttons; the Task 9 serve/undo tests also fail until cooking exists — expected).

- [ ] **Step 3: StationsColumn**

```tsx
// src/features/cafe/StationsColumn.tsx
import type { StationId, StationsState } from '../../lib/cafe/types'
import { STATIONS, STATION_IDS, progress } from '../../lib/cafe/stations'
import { getIngredient } from '../../lib/cafe/ingredients'
import { CB, cbPanel } from '../../design-system'

interface Props {
  stations: StationsState
  now: number
  onTakeReady: (stationId: StationId, slot: number) => void
}

const RING = 44
const R = (RING - 6) / 2
const CIRC = 2 * Math.PI * R

/** Grill / toaster / fryer with a fill ring per slot. Ready slots wait forever. */
export function StationsColumn({ stations, now, onTakeReady }: Props) {
  return (
    <div className="flex flex-row gap-2 sm:flex-col" role="group" aria-label="Cooking stations">
      {STATION_IDS.map((sid) => {
        const def = STATIONS[sid]
        return (
          <div key={sid} className="flex flex-col items-center gap-1 p-2" style={cbPanel({ background: CB.paperHi, padding: 8 })}>
            <span className="font-display text-xs">{def.label}</span>
            <div className="flex gap-2">
              {stations[sid].map((slot, i) => {
                const pct = progress(slot, def, now)
                const label =
                  slot.kind === 'empty'
                    ? `${def.label.toLowerCase()} slot ${i + 1}, empty`
                    : slot.kind === 'cooking'
                      ? `${def.label.toLowerCase()} slot ${i + 1}, cooking ${getIngredient(slot.id).name.toLowerCase()}`
                      : `${def.label.toLowerCase()} slot ${i + 1}, ${getIngredient(slot.id).name.toLowerCase()} ready`
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={label}
                    disabled={slot.kind === 'empty'}
                    onClick={() => slot.kind === 'ready' && onTakeReady(sid, i)}
                    className={`relative flex h-12 w-12 items-center justify-center ${slot.kind === 'ready' ? 'cb-bump animate-[cb-slap_0.3s]' : ''}`}
                  >
                    <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`} aria-hidden="true" className="absolute inset-0 m-auto -rotate-90">
                      <circle cx={RING / 2} cy={RING / 2} r={R} fill={slot.kind === 'empty' ? CB.paper : CB.paperHi} stroke={CB.ink} strokeWidth={3.5} />
                      {slot.kind !== 'empty' && (
                        <circle
                          cx={RING / 2}
                          cy={RING / 2}
                          r={R}
                          fill="none"
                          stroke={slot.kind === 'ready' ? CB.green : CB.orange}
                          strokeWidth={5}
                          strokeDasharray={CIRC}
                          strokeDashoffset={CIRC * (1 - pct)}
                          strokeLinecap="butt"
                        />
                      )}
                    </svg>
                    <span className="relative text-xl" aria-hidden="true">
                      {slot.kind === 'empty' ? '' : getIngredient(slot.id).emoji}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 4: Wire stations into ShiftScreen**

Add imports:

```tsx
import type { StationId, StationsState } from '../../lib/cafe/types'
import { STATION_IDS, anyCooking, emptyStations, startCooking, stationFor, takeReady, tick } from '../../lib/cafe/stations'
import { StationsColumn } from './StationsColumn'
```

Add state after `earned`:

```tsx
  const [stations, setStations] = useState<StationsState>(emptyStations)
  const [now, setNow] = useState(() => Date.now())
```

Add the clock loop after the `after` callback. `requestAnimationFrame` is not driven by fake timers, so fall back to a 100 ms interval; both are cheap and both stop when nothing cooks:

```tsx
  // Redraw rings while anything cooks. Progress is derived from timestamps, so a
  // backgrounded tab resumes correct; this loop only decides how often to repaint.
  useEffect(() => {
    if (!anyCooking(stations)) return
    const id = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      setStations((prev) => tick(prev, t))
    }, 100)
    return () => clearInterval(id)
  }, [stations])
```

Change `handlePick`:

```tsx
  const handlePick = useCallback(
    (id: IngredientId) => {
      if (busy) return
      const def = stationFor(id)
      if (!def) {
        placeOnPlate(id)
        return
      }
      const t = Date.now()
      const next = startCooking(stations, def.id, id, t)
      if (!next) {
        setNudge({ id, token: t })
        CBSound.play('unpop')
        after(500, () => setNudge(null))
        return
      }
      setNow(t)
      setStations(next)
      CBSound.play('pop')
    },
    [after, busy, placeOnPlate, stations],
  )

  // Cook-done cue: play `tick` whenever the number of ready slots goes UP (never on take).
  const readyCount = STATION_IDS.reduce((n, sid) => n + stations[sid].filter((s) => s.kind === 'ready').length, 0)
  const prevReady = useRef(0)
  useEffect(() => {
    if (readyCount > prevReady.current) CBSound.play('tick')
    prevReady.current = readyCount
  }, [readyCount])

  const handleTakeReady = useCallback(
    (stationId: StationId, slot: number) => {
      if (busy) return
      const taken = takeReady(stations, stationId, slot)
      if (!taken) return
      if (placeOnPlate(taken.id)) setStations(taken.stations)
    },
    [busy, placeOnPlate, stations],
  )
```

Note `placeOnPlate` already nudges via the *tray tile*; for a refused ready slot the tile wobbles, which is acceptable and matches the spec's "slot nudges" intent closely enough for v1.

Render: wrap the plate in a two-column row:

```tsx
      <div className="flex flex-col gap-3 sm:flex-row">
        <StationsColumn stations={stations} now={now} onTakeReady={handleTakeReady} />
        <Plate items={plate} autoStack={mode !== 'recipe'} onRemove={handleRemove} />
      </div>
```

Exit clears stations by virtue of unmount (ShiftScreen is keyed and remounts). Nothing extra needed; the test asserts the fresh mount is empty.

- [ ] **Step 5: Run to verify pass** → `npx vitest run src/features/cafe` PASS (13 tests). `npx tsc --noEmit` exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): cooking stations with timestamp-driven rings

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 11: Summary screen, stars, unlocks, wins record

**Files:**
- Create: `src/features/cafe/SummaryScreen.tsx`
- Modify: `src/features/cafe/CafePage.tsx`
- Modify: `src/features/cafe/CafePage.test.tsx`

- [ ] **Step 1: Add failing tests**

A helper that completes a whole Match shift with stations. Add to the test file:

```tsx
/** Serve m1..m5 (the mocked deal). Cooks what needs cooking, then serves. */
function serveWholeMatchShift() {
  const orders: string[][] = [
    ['bottom bun', 'patty', 'top bun'],
    ['bottom bun', 'patty', 'cheese', 'top bun'],
    ['bottom bun', 'patty', 'lettuce', 'top bun'],
    ['bottom bun', 'patty', 'ketchup', 'top bun'],
    ['bottom bun', 'patty', 'cheese', 'tomato', 'top bun'],
  ]
  for (const order of orders) {
    for (const name of order) addToPlate(name)
    fireEvent.click(screen.getByRole('button', { name: /serve it/i }))
    act(() => {
      vi.advanceTimersByTime(1700)
    })
  }
}
```

Note the mocked `pickShift` returns `pool.slice(0, 5)` **unsorted**; m1–m5 happen to be non-decreasing in length, so order is as listed.

Tests:

```tsx
  describe('end of shift', () => {
    it('finishing a match shift shows the summary, awards 5 stars once, unlocks recipe', () => {
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/you served 5/i)).toBeInTheDocument()
      expect(screen.getByText(/★ \+5/)).toBeInTheDocument()
      expect(screen.getByText(/recipe mode is open/i)).toBeInTheDocument()
      const stats = JSON.parse(localStorage.getItem('st_star_stats')!)
      expect(stats.totalStarsEarned).toBe(5)
      expect(JSON.parse(localStorage.getItem('st_cafe_wins')!)['2026-10-07']).toEqual(['kidA'])
      expect(JSON.parse(localStorage.getItem('st_cafe_unlocks')!)).toEqual({ kidA: ['recipe'] })
    })

    it('a second shift the same day is free play: no new stars, replay message', () => {
      localStorage.setItem('st_cafe_wins', JSON.stringify({ '2026-10-07': ['kidA'] }))
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/already earned today's cafe stars/i)).toBeInTheDocument()
      expect(screen.queryByText(/★ \+5/)).not.toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_star_stats')!).totalStarsEarned).toBe(0)
    })

    it('another child can still earn stars the same day', () => {
      localStorage.setItem('st_cafe_wins', JSON.stringify({ '2026-10-07': ['kidA'] }))
      seed()
      renderPage()
      fireEvent.click(screen.getByTitle('Bo'))
      startMatch()
      serveWholeMatchShift()
      expect(screen.getByText(/★ \+5/)).toBeInTheDocument()
      expect(JSON.parse(localStorage.getItem('st_cafe_wins')!)['2026-10-07']).toEqual(['kidA', 'kidB'])
    })

    it('summary buttons: another shift re-deals, back home returns to cards', () => {
      seed()
      renderPage()
      startMatch()
      serveWholeMatchShift()
      fireEvent.click(screen.getByRole('button', { name: /another shift/i }))
      expect(screen.getByRole('button', { name: /keep building/i })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /back to the front door/i }))
      expect(screen.getByRole('button', { name: /match mode/i })).toBeInTheDocument()
    })
  })
```

- [ ] **Step 2: Run to verify failure** → FAIL (no summary).

- [ ] **Step 3: SummaryScreen**

```tsx
// src/features/cafe/SummaryScreen.tsx
import { useEffect } from 'react'
import type { GameMode } from '../../lib/cafe/types'
import { CB, CBBurst, CBCaption, CBConfetti, CBDots, cbPanel } from '../../design-system'
import { CBSound } from '../../lib/audio'

interface Props {
  served: number
  /** Dollars taken this shift. Checkout only; 0 elsewhere. */
  earned: number
  mode: GameMode
  justUnlocked: GameMode | null
  /** Stars credited by this shift; 0 when today's cafe stars were already earned. */
  starsAwarded: number
  onPlayAgain: () => void
  onHome: () => void
}

const UNLOCK_TEXT: Record<GameMode, string> = {
  match: 'MATCH MODE IS OPEN! 🍔',
  recipe: 'RECIPE MODE IS OPEN! 🔢',
  checkout: 'CHECKOUT MODE IS OPEN! 💰',
}

/** End of shift: a full jar and a thank you. No stars out of five, no ranking. */
export function SummaryScreen({ served, earned, mode, justUnlocked, starsAwarded, onPlayAgain, onHome }: Props) {
  useEffect(() => {
    CBSound.play('fanfare')
  }, [])

  return (
    <div className="relative flex flex-col items-center gap-4 text-center">
      {starsAwarded > 0 && <CBConfetti />}
      <CBCaption rot={-2}>SHIFT OVER!</CBCaption>
      <h2 className="font-display text-3xl">YOU SERVED {served}!</h2>
      <p className="font-body text-sm font-bold text-cb-mute">Every single one left happy. 💛</p>

      <div className="relative flex h-40 w-32 flex-col-reverse items-center justify-start overflow-hidden" style={cbPanel({ background: CB.paperHi, padding: 0 })} role="img" aria-label={`A jar with ${served} tokens${earned > 0 ? ` and $${earned} in the till` : ''}`}>
        <div className="relative w-full" style={{ height: '100%', background: CB.yellow }}>
          <CBDots />
          <div className="absolute inset-0 flex flex-wrap content-end justify-center gap-1 p-2 text-2xl" aria-hidden="true">
            {Array.from({ length: served }, (_, i) => (
              <span key={i}>{earned > 0 && i % 2 === 1 ? '🪙' : '⭐️'}</span>
            ))}
          </div>
        </div>
      </div>
      {earned > 0 && <p className="font-display">💰 ${earned} IN THE TILL</p>}

      {starsAwarded > 0 ? (
        <CBBurst size={110} fill={CB.green} textColor={CB.ink} text={`AMAZING!\n★ +${starsAwarded}`} fontSize={16} rot={-4} slap />
      ) : (
        <>
          <CBBurst size={72} fill={CB.blue} textColor={CB.paperHi} text={'NICE\nSHIFT!'} fontSize={13} rot={3} />
          <p className="font-body text-xs text-cb-mute">(Already earned today's cafe stars — nice shift though!)</p>
        </>
      )}

      {justUnlocked && <CBCaption rot={2} color={CB.pink}>{UNLOCK_TEXT[justUnlocked]}</CBCaption>}

      <div className="flex gap-3">
        <button type="button" onClick={onPlayAgain} className="cb-raise border-[3.5px] border-cb-ink bg-cb-green px-4 py-3 font-display text-lg">
          ANOTHER SHIFT 🔁
        </button>
        <button type="button" onClick={onHome} aria-label="Back to the front door" className="cb-raise border-[3.5px] border-cb-ink bg-cb-paper-hi px-4 py-3 font-display text-lg">
          BACK HOME 🏠
        </button>
      </div>
      <span className="sr-only">{mode} shift complete</span>
    </div>
  )
}
```

- [ ] **Step 4: Wire stars + unlocks + wins in CafePage**

Imports to add:

```tsx
import { useStars } from '../../hooks/useStars'
import { dowOf, todayIso } from '../../lib/date'
import { newlyUnlocked, unlockAfterShift } from '../../lib/cafe/unlocks'
import { SummaryScreen } from './SummaryScreen'
```

Change the unlocks hook to destructure the setter: `const [unlocks, setUnlocks] = usePersistentState<UnlockRecord>('st_cafe_unlocks', {})`.

Add state + constant:

```tsx
const WIN_STARS = 5

  const stars = useStars()
  const [wins, setWins] = usePersistentState<Record<string, string[]>>('st_cafe_wins', {})
  const [summary, setSummary] = useState<{ served: number; earned: number; justUnlocked: GameMode | null; starsAwarded: number } | null>(null)
```

Replace `finishShift`:

```tsx
  const finishShift = useCallback(
    (served: number, earned: number) => {
      const date = todayIso()
      let starsAwarded = 0
      let justUnlocked: GameMode | null = null
      if (playerId) {
        const alreadyWon = (wins[date] ?? []).includes(playerId)
        if (!alreadyWon) {
          stars.addBonusStars(playerId, WIN_STARS, dowOf(), date)
          setWins((prev) => ({ ...prev, [date]: [...(prev[date] ?? []), playerId] }))
          starsAwarded = WIN_STARS
        }
        justUnlocked = newlyUnlocked(unlocks, playerId, mode)
        setUnlocks((prev) => unlockAfterShift(prev, playerId, mode))
      }
      setSummary({ served, earned, justUnlocked, starsAwarded })
      setScreen('summary')
    },
    [mode, playerId, setUnlocks, setWins, stars, unlocks, wins],
  )
```

Render:

```tsx
      {screen === 'summary' && summary && (
        <SummaryScreen
          served={summary.served}
          earned={summary.earned}
          mode={mode}
          justUnlocked={summary.justUnlocked}
          starsAwarded={summary.starsAwarded}
          onPlayAgain={() => startMode(mode)}
          onHome={goHome}
        />
      )}
```

- [ ] **Step 5: Run to verify pass** → `npx vitest run src/features/cafe` PASS (17 tests). `npx tsc --noEmit` exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): summary screen, daily-capped stars, per-child unlocks

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 12: Checkout mode — money round

**Files:**
- Create: `src/features/cafe/CheckoutPanel.tsx`
- Modify: `src/features/cafe/ShiftScreen.tsx`
- Modify: `src/features/cafe/CafePage.test.tsx`

- [ ] **Step 1: Add failing tests**

```tsx
  describe('checkout mode', () => {
    beforeEach(() => {
      localStorage.setItem('st_cafe_unlocks', JSON.stringify({ kidA: ['recipe', 'checkout'] }))
    })

    function buildAndServePip() {
      for (const name of ['bottom bun', 'patty', 'top bun']) addToPlate(name)
      fireEvent.click(screen.getByRole('button', { name: /serve it/i }))
      act(() => {
        vi.advanceTimersByTime(1700)
      })
    }

    it('after a correct serve the money round appears with the price; pay enables on exact', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip() // m1, $3
      expect(screen.getByText(/is paying/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /keep counting/i })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /add a \$1 coin/i }))
      expect(screen.getByRole('button', { name: /pay \$3/i })).toBeEnabled()
    })

    it('going over sweeps the pile and offers a hint', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$5 note/i }))
      expect(CBSound.play).toHaveBeenCalledWith('whoosh')
      act(() => {
        vi.advanceTimersByTime(800)
      })
      expect(screen.queryByRole('button', { name: /take back the \$5/i })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /show me a way/i }))
      expect(screen.getByTestId('cafe-hint-pile')).toHaveTextContent('$1$2')
    })

    it('paying banks the price and moves to the next customer', () => {
      seed()
      renderPage()
      fireEvent.click(screen.getByRole('button', { name: /checkout mode\./i }))
      buildAndServePip()
      fireEvent.click(screen.getByRole('button', { name: /add a \$2 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /add a \$1 coin/i }))
      fireEvent.click(screen.getByRole('button', { name: /pay \$3/i }))
      act(() => {
        vi.advanceTimersByTime(1700)
      })
      expect(screen.getByText(/customer 2 of 5/i)).toBeInTheDocument()
      expect(screen.getByLabelText(/tip jar: \$3/i)).toBeInTheDocument()
    })
  })
```

- [ ] **Step 2: Run to verify failure** → FAIL.

- [ ] **Step 3: CheckoutPanel**

```tsx
// src/features/cafe/CheckoutPanel.tsx
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ticket } from '../../lib/cafe/types'
import { DENOMINATIONS, formatMoney, getDenomination, isExact, shouldSoftReset, suggestChange, sumMoney } from '../../lib/cafe/checkout'
import { CBSound } from '../../lib/audio'
import { CB, CBBubble, CBBurst, cbPanel } from '../../design-system'
import { rotationFor } from '../../lib/hash'
import { Celebration } from './Celebration'
import { cbColor } from './cafeColors'

interface Props {
  ticket: Ticket
  onPaid: () => void
}

interface PickedMoney {
  key: string
  value: number
}

const SWEEP_MS = 700
const PAID_MS = 1600

/**
 * The money round. Only ever runs after a correct serve, so nothing here can take the
 * burger away. Over the price isn't a fail: wobble, whoosh, start again.
 */
export function CheckoutPanel({ ticket, onPaid }: Props) {
  const [picked, setPicked] = useState<PickedMoney[]>([])
  const [sweeping, setSweeping] = useState(false)
  const [sweptOnce, setSweptOnce] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [paid, setPaid] = useState(false)
  const keyCounter = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach(clearTimeout)
  }, [])

  const after = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const values = picked.map((p) => p.value)
  const total = sumMoney(values)
  const exact = isExact(values, ticket.price)

  const add = useCallback(
    (value: number) => {
      if (sweeping || paid) return
      keyCounter.current += 1
      const next = [...picked, { key: `m${keyCounter.current}`, value }]
      setPicked(next)
      if (shouldSoftReset(next.map((p) => p.value), ticket.price)) {
        CBSound.play('whoosh')
        setSweeping(true)
        after(SWEEP_MS, () => {
          setPicked([])
          setSweeping(false)
          setSweptOnce(true)
        })
        return
      }
      CBSound.play('coin')
    },
    [after, paid, picked, sweeping, ticket.price],
  )

  const remove = useCallback(
    (key: string) => {
      if (sweeping || paid) return
      setPicked((prev) => prev.filter((item) => item.key !== key))
      CBSound.play('unpop')
    },
    [paid, sweeping],
  )

  const pay = useCallback(() => {
    if (!exact || paid) return
    setPaid(true)
    CBSound.play('tada')
    after(PAID_MS, onPaid)
  }, [after, exact, onPaid, paid])

  const money = (value: number, key: string, onClick: (() => void) | undefined, ghost: boolean, labelPrefix: string) => {
    const den = getDenomination(value)
    const shape = den.kind === 'coin' ? 'h-14 w-14 rounded-full' : 'h-12 w-20'
    return (
      <button
        key={key}
        type="button"
        onClick={onClick}
        disabled={!onClick}
        aria-hidden={ghost || undefined}
        aria-label={ghost ? undefined : `${labelPrefix} ${den.label}${labelPrefix.startsWith('Add') ? ` ${den.kind}` : ''}`}
        className={`cb-raise flex items-center justify-center border-[3px] border-cb-ink font-display text-lg ${shape} ${ghost ? 'opacity-40' : ''}`}
        style={{ background: cbColor(den.color), transform: `rotate(${rotationFor(key, 4)}deg)` }}
      >
        {den.label}
      </button>
    )
  }

  return (
    <div className="flex flex-col gap-3" style={cbPanel({ position: 'absolute', inset: 0, zIndex: 10, padding: 12, background: CB.paper, overflowY: 'auto' })}>
      <div className="flex items-start gap-3">
        <span className="text-4xl" aria-hidden="true">{ticket.face}</span>
        <CBBubble tail="bl" style={{ flex: 1 }}>
          <b>{ticket.customer}</b> is paying…
        </CBBubble>
        <div aria-label={`The order costs ${ticket.price} dollars`}>
          <CBBurst size={64} fill={CB.green} textColor={CB.ink} text={formatMoney(ticket.price)} fontSize={18} rot={8} />
        </div>
      </div>

      <div
        className={`flex min-h-[96px] flex-wrap items-center justify-center gap-2 ${sweeping ? 'animate-[cb-shake_0.5s]' : ''}`}
        style={cbPanel({ background: CB.paperHi, padding: 8 })}
      >
        {picked.length === 0 && !sweeping && <p className="font-body text-sm font-bold text-cb-mute">Tap money below to make {formatMoney(ticket.price)} 👇</p>}
        {picked.map((item) => money(item.value, item.key, () => remove(item.key), false, 'Take back the'))}
      </div>

      <p className="text-center font-display text-lg" aria-live="polite">
        {sweeping ? 'WHOOPS, A BIT TOO MUCH — STARTING AGAIN!' : `YOU HAVE ${formatMoney(total)}${exact ? ' — EXACTLY RIGHT!' : ''}`}
      </p>

      {sweptOnce && !paid && (
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={() => setShowHint((v) => !v)} className="cb-raise border-[3px] border-cb-ink bg-cb-yellow px-3 py-1 font-display">
            {showHint ? 'THANKS! 👍' : 'SHOW ME A WAY 💡'}
          </button>
          {showHint && (
            <span data-testid="cafe-hint-pile" className="flex gap-2">
              {suggestChange(ticket.price).map((value, i) => money(value, `g${i}`, undefined, true, ''))}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3" role="group" aria-label="Play money">
        {DENOMINATIONS.map((den) => money(den.value, `t${den.value}`, () => add(den.value), false, 'Add a'))}
      </div>

      <button
        type="button"
        onClick={pay}
        disabled={!exact || paid}
        className="cb-raise border-[3.5px] border-cb-ink py-3 font-display text-xl disabled:opacity-60"
        style={{ background: exact ? CB.green : CB.paper }}
      >
        {exact ? `PAY ${formatMoney(ticket.price)} 💰` : 'KEEP COUNTING…'}
      </button>

      {paid && <Celebration face={ticket.face} text={'EXACTLY\nRIGHT!'} note={`${formatMoney(ticket.price)} — thank you!`} />}
    </div>
  )
}
```

- [ ] **Step 4: Wire the money round into ShiftScreen**

Imports: `import { CheckoutPanel } from './CheckoutPanel'`.

Change `const [earned] = useState(0)` → `const [earned, setEarned] = useState(0)` and add `const [money, setMoney] = useState(false)`. Change `const busy = celebrating` → `const busy = celebrating || money`.

Change `handleServe`'s timeout body:

```tsx
    after(CELEBRATION_MS, () => {
      setCelebrating(false)
      if (mode === 'checkout') {
        setMoney(true)
        return
      }
      advance(earned)
    })
```

and add `mode` to its deps. Add:

```tsx
  const handlePaid = useCallback(() => {
    const takings = earned + ticket.price
    setEarned(takings)
    setMoney(false)
    advance(takings)
  }, [advance, earned, ticket.price])
```

Tip jar label: change the topbar span to

```tsx
        <span className="font-display text-sm" aria-label={mode === 'checkout' ? `Tip jar: $${earned}` : `Tip jar: ${index} coins`}>
          🫙 {mode === 'checkout' ? `$${earned}` : index}
        </span>
```

Render at the end, after the celebration: `{money && <CheckoutPanel ticket={ticket} onPaid={handlePaid} />}`.

- [ ] **Step 5: Run to verify pass** → `npx vitest run src/features/cafe` PASS (20 tests). `npx tsc --noEmit` exit 0.

- [ ] **Step 6: Commit**

```bash
git add src/features/cafe
git commit -m "feat(cafe): checkout money round with soft reset and hint pile

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 13: No-hex guard + full suite + lint

**Files:**
- Create: `src/features/cafe/noHex.test.ts`

- [ ] **Step 1: Write the guard**

```ts
// src/features/cafe/noHex.test.ts
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p)
  }
  return out
}

describe('cafe design-system conformance', () => {
  it('uses no raw hex colours — everything comes from CB tokens', () => {
    const files = [...walk(join(__dirname)), ...walk(join(__dirname, '../../lib/cafe'))]
    expect(files.length).toBeGreaterThan(5)
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
    }
  })
})
```

- [ ] **Step 2: Run it** → `npx vitest run src/features/cafe/noHex.test.ts` PASS. If it fails, replace the offending literal with a `CB.*` token.

- [ ] **Step 3: Full gate**

Run: `npx vitest run && npx tsc --noEmit && npx eslint .`
Expected: all tests pass (baseline 381 + ~45 new), both exit 0.

- [ ] **Step 4: Commit**

```bash
git add src/features/cafe/noHex.test.ts
git commit -m "test(cafe): guard against raw hex in cafe feature and lib

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 14: Browser verification (iPad portrait + small phone + reduced motion)

**Files:** none unless layout fixes are needed (then `ShiftScreen.tsx` / `Plate.tsx`).

- [ ] **Step 1: Start the dev server** via `preview_start` (`.claude/launch.json` — add a `dev` entry `npm run dev` on port 5173 if missing) and navigate to `/cafe`. Sign in follows the existing local auth path (same as verifying Days).

- [ ] **Step 2: iPad portrait** — `resize_window` width 768 height 1024. Start Match. Confirm with `read_page` + screenshot: ticket, stations, plate, undo/serve, tray all visible with **no page scroll** (`document.documentElement.scrollHeight <= innerHeight` via `javascript_tool`). Tap a patty; watch the ring fill; collect; serve.

- [ ] **Step 3: Small phone** — `resize_window` width 320 height 568. Stations should wrap into a row above the plate. Every button ≥ 48px: `javascript_tool` → `[...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.width < 48 || r.height < 48) }).map(b => b.ariaLabel || b.textContent)` should return only the five progress pips (which are not buttons) → expect `[]`.

- [ ] **Step 4: Reduced motion** — `javascript_tool`: emulate via `matchMedia` is not controllable; instead confirm the global rule applies by checking a cafe element's computed `animationDuration` after toggling the OS setting is not possible headlessly. Accept: all animation is via `animate-[cb-*]` classes which the global `@media (prefers-reduced-motion: reduce)` block already clamps. Record this in the PR body as "inherits global reduced-motion clamp; no bespoke keyframes added".

- [ ] **Step 5: Console** — `read_console_messages onlyErrors` → expect none.

- [ ] **Step 6: Fix anything found**, re-run `npx vitest run src/features/cafe`, commit as `fix(cafe): …`.

---

### Task 15: PR

- [ ] **Step 1: Push and open**

```bash
git push -u origin claude/little-counter-improvements-6fbad4
gh pr create --title "feat(cafe): Little Counter cafe mini-game with cooking stations" --body-file - <<'EOF'
## What
Fifth mini-app at `/cafe`: a calm kids' cafe game ported from BAKERSLCB/little-counter, re-skinned to Comic Book, with new tap-and-wait cooking stations (grill ×2, toaster, fryer + chips).

Spec: `docs/superpowers/specs/2026-10-07-cafe-minigame-design.md`
Plan: `docs/superpowers/plans/2026-10-07-cafe-minigame.md`

## Rules kept
No timer pressure, no fail state, nothing burns, undo is one tap, no score. First finished shift per child per day pays 5 stars via `addBonusStars`; later shifts are free play. Per-child mode unlocks (Match → Recipe → Checkout).

## Verification
- `npx vitest run` → <N> passed
- `npx tsc --noEmit`, `npx eslint .` → exit 0
- Browser: iPad portrait 768×1024 and 320×568, no page scroll, all buttons ≥ 48px, no console errors
- Reduced motion: inherits global clamp; no bespoke keyframes added

## Not in this PR (spec "later list")
Rush mode, order generator, cafe progression, more dishes, voice, creature tie-in, Supabase persistence.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
```

- [ ] **Step 2:** Bind with `ccd_pr get_status` / `bind_pr`, read CI, then follow `.agent-loop/` merge policy (medium risk: UI + new mini-app, no DB). Append the digest entry with the `git revert` line on merge.
