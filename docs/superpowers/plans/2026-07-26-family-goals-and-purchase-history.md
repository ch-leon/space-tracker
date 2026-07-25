# Family Goals & Purchase History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a family save pooled stars toward multiple concurrent goals, and show what has been redeemed from the Star Shop.

**Architecture:** All star spending moves into one append-only `StarSpend` list owned by a new `StarLedgerContext`, so `totalSpent` is the sum of a single collection and the star bank stays fully derived. Goals are `FamilyGoal` rows whose progress and status derive from `PLEDGE`-kind spends. A new `/goals` route renders open goal panels, a trophy shelf, and purchase history.

**Tech Stack:** React 18 + TypeScript + Vite, Tailwind v4, react-router-dom v6, Vitest + React Testing Library. State persists via `usePersistentState` (localStorage) — the seam Supabase replaces in BAK-141.

**Spec:** [`docs/superpowers/specs/2026-07-26-family-goals-and-purchase-history-design.md`](../specs/2026-07-26-family-goals-and-purchase-history-design.md)

---

## Orientation for the implementer

Read these before starting. They are the conventions this plan assumes.

- **`CLAUDE.md`** — the Comic Book design-token rules are not optional. All colour comes from
  the `CB` palette in `src/design-system/tokens.ts`; borders are `3.5px solid #15110d`;
  shadows are hard and non-blurred (`Npx Npx 0 0 ink`); no rounded corners except circles;
  per-item rotation is deterministic via `hashStr(id)`, never random.
- **Star balances are derived, never stored.** This plan's whole first stage exists to make
  that true of spending. Do not add a counter.
- **Design-system primitives** live in `src/design-system/` and are re-exported from its
  `index.ts`. Never re-inline their styles in feature code.
- **Tests** use `describe`/`it` from Vitest with globals enabled. Pure logic is TDD'd
  strictly. Component tests assert observable behaviour through roles and text, not
  internals.

Run a single test file with:

```bash
npx vitest run src/lib/goals.test.ts
```

Run everything required before a PR:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

---

## File Structure

### Stage 1 — Ledger

| File | Responsibility |
|---|---|
| `src/types.ts` (modify) | Add `FamilyGoal`, `GoalStatus`, `SpendKind`, `StarSpend`, `Pledge`; remove `Purchase`. |
| `src/lib/ledger.ts` (create) | Pure spend math + the legacy migration. No React, no storage. |
| `src/lib/ledger.test.ts` (create) | TDD for the above. |
| `src/contexts/StarLedgerContext.tsx` (create) | Owns the persisted `StarSpend` list; exposes derived `totalSpent` and the `add*`/`removePledge` writers. |
| `src/contexts/StarLedgerContext.test.tsx` (create) | Migration + writer behaviour. |
| `src/contexts/AppProviders.tsx` (create) | The provider tree, declared once for `App.tsx` and all tests. |
| `src/App.tsx` (modify) | Use `AppProviders`. |
| `src/hooks/useStars.ts` (modify) | Drop the stored spend counter; derive `available` from the ledger; rename `spendStars` → `canAfford`. |
| `src/features/shop/ShopPage.tsx` (modify) | Write purchases through the ledger instead of local state. |
| `src/features/creature/CreaturePage.tsx` (modify) | Write care spends through the ledger. |
| 9 existing `*.test.tsx` files (modify) | Swap hand-built provider trees for `AppProviders`. |

### Stage 2 — Goals

| File | Responsibility |
|---|---|
| `src/lib/goals.ts` (create) | Pure goal progress, status, contributions, pledge clamping, display ordering. |
| `src/lib/goals.test.ts` (create) | TDD for the above. |
| `src/contexts/StarLedgerContext.tsx` (modify) | Add goal storage + `saveGoal`/`deleteGoal`/`redeemGoal`/`openGoals`/`redeemedGoals`. |
| `src/data/emojis.ts` (modify) | Add `GOAL_EMOJI_PALETTE` (prizes, not routines). |
| `src/features/shell/navItems.ts` (modify) | Add `GOALS_NAV` and `'goals'` to the id union. |
| `src/features/shell/Shell.tsx` (modify) | Slot Goals before Shop. |
| `src/App.tsx` (modify) | Register the `/goals` route. |
| `src/features/goals/GoalsPage.tsx` (create) | Orchestration: header, open goals, trophy shelf, history. |
| `src/features/goals/GoalPanel.tsx` (create) | One goal: stamp, progress rail, crew dots, parent controls. |
| `src/features/goals/PledgeControl.tsx` (create) | Two-step pledge with hero-face commit. |
| `src/features/goals/GoalEditorModal.tsx` (create) | Parent-mode goal form. |
| Matching `*.test.tsx` (create) | Behaviour tests per component. |

### Stage 3 — History

| File | Responsibility |
|---|---|
| `src/features/goals/PurchaseHistory.tsx` (create) | Reverse-chronological family spend log. |
| `src/features/goals/PurchaseHistory.test.tsx` (create) | Ordering, reward joining, unknown-ref fallback. |
| `CONTEXT.md`, `docs/PRD.md` (modify) | Glossary + user stories. |

---

# Stage 1 — Ledger refactor

**No user-visible change.** Success means the star bank total is byte-identical before and after, creature care still costs stars, and spending is derived.

---

### Task 1: Add the ledger and goal types

Additive only — `Purchase` stays until Task 5 removes its last consumer, so this commit stays green.

**Files:**
- Modify: `src/types.ts`

- [ ] **Step 1: Add the new types**

In `src/types.ts`, find the existing `Purchase` interface:

```ts
export interface Purchase {
  id: string
  rewardId: string
  cost: number
  date: string
}
```

Leave it in place and add directly below it:

```ts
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
  /** PLEDGE only — which hero contributed. */
  childId?: string
}

/** A PLEDGE-kind spend, with `childId` narrowed to always-present. */
export type Pledge = StarSpend & { kind: 'PLEDGE'; childId: string }
```

- [ ] **Step 2: Verify it typechecks**

Run: `npm run typecheck`
Expected: exits 0, no output.

- [ ] **Step 3: Commit**

```bash
git add src/types.ts
git commit -m "feat(types): add FamilyGoal, StarSpend and Pledge types

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: Pure spend math and the legacy migration

**Files:**
- Create: `src/lib/ledger.ts`
- Test: `src/lib/ledger.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/ledger.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { StarSpend } from '../types'
import { LEGACY_REF_ID, migrateLegacySpends, pledgesOf, spendsOfKind, sumSpends } from './ledger'

const spend = (over: Partial<StarSpend> = {}): StarSpend => ({
  id: 's1',
  kind: 'PURCHASE',
  refId: 'movie',
  cost: 10,
  date: '2026-07-01',
  ...over,
})

describe('sumSpends', () => {
  it('is 0 for no spends', () => {
    expect(sumSpends([])).toBe(0)
  })

  it('sums every kind together', () => {
    const spends = [
      spend({ id: 'a', kind: 'PURCHASE', cost: 25 }),
      spend({ id: 'b', kind: 'PLEDGE', cost: 10, childId: 'kid' }),
      spend({ id: 'c', kind: 'CARE', cost: 2 }),
    ]
    expect(sumSpends(spends)).toBe(37)
  })
})

describe('spendsOfKind', () => {
  it('filters to one kind, preserving order', () => {
    const spends = [
      spend({ id: 'a', kind: 'PURCHASE', refId: 'movie' }),
      spend({ id: 'b', kind: 'CARE', refId: 'feed' }),
      spend({ id: 'c', kind: 'PURCHASE', refId: 'toy' }),
    ]
    expect(spendsOfKind(spends, 'PURCHASE').map((s) => s.refId)).toEqual(['movie', 'toy'])
  })
})

describe('pledgesOf', () => {
  it('returns only PLEDGE rows that carry a childId', () => {
    const spends = [
      spend({ id: 'a', kind: 'PLEDGE', cost: 5, childId: 'kid' }),
      spend({ id: 'b', kind: 'PURCHASE', cost: 5 }),
      // Malformed: PLEDGE with no hero. Dropped rather than crashing a consumer.
      spend({ id: 'c', kind: 'PLEDGE', cost: 5 }),
    ]
    expect(pledgesOf(spends).map((p) => p.id)).toEqual(['a'])
  })
})

describe('migrateLegacySpends', () => {
  const makeId = () => 'generated'

  it('converts legacy purchase rows into PURCHASE spends', () => {
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 60, '2026-07-26', makeId)).toEqual([
      { id: 'p1', kind: 'PURCHASE', refId: 'movie', cost: 60, date: '2026-06-01' },
    ])
  })

  it('preserves spend that has no purchase row behind it', () => {
    // 60 of the 75 spent is accounted for; the missing 15 was historical creature care.
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    const result = migrateLegacySpends(legacy, 75, '2026-07-26', makeId)
    expect(result).toHaveLength(2)
    expect(result[1]).toEqual({
      id: 'generated',
      kind: 'PURCHASE',
      refId: LEGACY_REF_ID,
      cost: 15,
      date: '2026-07-26',
    })
    expect(sumSpends(result)).toBe(75)
  })

  it('adds no reconciliation row when the counter already matches', () => {
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 60, '2026-07-26', makeId)).toHaveLength(1)
  })

  it('adds no reconciliation row when the counter is somehow lower', () => {
    // Never expected, but must not invent a negative-cost row.
    const legacy = [{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]
    expect(migrateLegacySpends(legacy, 10, '2026-07-26', makeId)).toHaveLength(1)
  })

  it('handles a fresh install with nothing to migrate', () => {
    expect(migrateLegacySpends([], 0, '2026-07-26', makeId)).toEqual([])
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/ledger.test.ts`
Expected: FAIL — `Failed to resolve import "./ledger"`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/ledger.ts`:

```ts
import type { Pledge, SpendKind, StarSpend } from '../types'

/** `refId` marking the one-time reconciliation row written by the migration. */
export const LEGACY_REF_ID = 'legacy'

/** The pre-ledger purchase row shape, read once during migration. */
export interface LegacyPurchase {
  id: string
  rewardId: string
  cost: number
  date: string
}

/**
 * Total stars spent. The whole point of one spend list: this is a single sum, so adding a
 * new spend kind cannot leave a term out of it.
 */
export function sumSpends(spends: StarSpend[]): number {
  return spends.reduce((total, s) => total + s.cost, 0)
}

/** All spends of one kind, order preserved. */
export function spendsOfKind(spends: StarSpend[], kind: SpendKind): StarSpend[] {
  return spends.filter((s) => s.kind === kind)
}

/**
 * PLEDGE spends, narrowed so consumers get a guaranteed `childId`. A PLEDGE row without
 * one is malformed (only reachable via hand-edited storage) and is dropped rather than
 * handed to `contributionsByChild` as an `undefined` key.
 */
export function pledgesOf(spends: StarSpend[]): Pledge[] {
  return spends.filter((s): s is Pledge => s.kind === 'PLEDGE' && typeof s.childId === 'string')
}

/**
 * Converts pre-ledger state into the StarSpend list.
 *
 * `legacyTotalSpent` is the old `st_star_stats.totalStarsSpent` counter. Any excess over
 * the converted purchase rows is spend with no row behind it — historical creature care,
 * which never got its own record — and is preserved as a single reconciliation row so the
 * bank total cannot change across the upgrade.
 *
 * `makeId` is injected to keep this pure and its output assertable.
 */
export function migrateLegacySpends(
  purchases: LegacyPurchase[],
  legacyTotalSpent: number,
  today: string,
  makeId: () => string,
): StarSpend[] {
  const converted: StarSpend[] = purchases.map((p) => ({
    id: p.id,
    kind: 'PURCHASE',
    refId: p.rewardId,
    cost: p.cost,
    date: p.date,
  }))
  const excess = legacyTotalSpent - sumSpends(converted)
  if (excess <= 0) return converted
  return [...converted, { id: makeId(), kind: 'PURCHASE', refId: LEGACY_REF_ID, cost: excess, date: today }]
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/ledger.test.ts`
Expected: PASS — 9 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/ledger.ts src/lib/ledger.test.ts
git commit -m "feat(ledger): pure spend math and legacy spend migration

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 3: StarLedgerContext

Owns the persisted spend list. Goals arrive in Task 8.

**Files:**
- Create: `src/contexts/StarLedgerContext.tsx`
- Test: `src/contexts/StarLedgerContext.test.tsx`

- [ ] **Step 1: Write the failing tests**

Create `src/contexts/StarLedgerContext.test.tsx`:

```tsx
import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StarLedgerProvider, useStarLedger } from './StarLedgerContext'
import { LEGACY_REF_ID } from '../lib/ledger'

const wrapper = ({ children }: { children: ReactNode }) => <StarLedgerProvider>{children}</StarLedgerProvider>
const setup = () => renderHook(() => useStarLedger(), { wrapper })

beforeEach(() => localStorage.clear())

describe('StarLedgerProvider', () => {
  it('starts empty on a fresh install', () => {
    const { result } = setup()
    expect(result.current.spends).toEqual([])
    expect(result.current.totalSpent).toBe(0)
  })

  it('records a purchase and reflects it in totalSpent', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60))
    expect(result.current.totalSpent).toBe(60)
    expect(result.current.purchases).toHaveLength(1)
    expect(result.current.purchases[0]).toMatchObject({ kind: 'PURCHASE', refId: 'movie', cost: 60 })
  })

  it('records a pledge with its hero', () => {
    const { result } = setup()
    act(() => result.current.addPledge('goal1', 'kid', 10))
    expect(result.current.totalSpent).toBe(10)
    expect(result.current.pledges[0]).toMatchObject({ kind: 'PLEDGE', refId: 'goal1', childId: 'kid', cost: 10 })
  })

  it('records creature care as a spend', () => {
    const { result } = setup()
    act(() => result.current.addCareSpend('feed', 2))
    expect(result.current.totalSpent).toBe(2)
    expect(result.current.spends[0]).toMatchObject({ kind: 'CARE', refId: 'feed', cost: 2 })
  })

  it('sums all three kinds into one total', () => {
    const { result } = setup()
    act(() => result.current.addPurchase('movie', 60))
    act(() => result.current.addPledge('goal1', 'kid', 10))
    act(() => result.current.addCareSpend('train', 3))
    expect(result.current.totalSpent).toBe(73)
  })

  it('removePledge refunds exactly that pledge', () => {
    const { result } = setup()
    act(() => result.current.addPledge('goal1', 'kid', 10))
    act(() => result.current.addPledge('goal1', 'other', 25))
    const target = result.current.pledges[0].id
    act(() => result.current.removePledge(target))
    expect(result.current.totalSpent).toBe(25)
    expect(result.current.pledges).toHaveLength(1)
  })

  it('persists spends across a remount', () => {
    const first = setup()
    act(() => first.result.current.addPurchase('toy', 200))
    first.unmount()
    const second = setup()
    expect(second.result.current.totalSpent).toBe(200)
  })

  it('migrates legacy purchases and unaccounted spend, preserving the total', () => {
    localStorage.setItem(
      'st_purchases',
      JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]),
    )
    // 75 spent, only 60 with a row behind it: the missing 15 was creature care.
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    const { result } = setup()
    expect(result.current.totalSpent).toBe(75)
    expect(result.current.spends.some((s) => s.refId === LEGACY_REF_ID)).toBe(true)
  })

  it('does not migrate twice', () => {
    localStorage.setItem(
      'st_purchases',
      JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]),
    )
    localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 500, totalStarsSpent: 75 }))

    const first = setup()
    expect(first.result.current.totalSpent).toBe(75)
    first.unmount()

    const second = setup()
    expect(second.result.current.totalSpent).toBe(75)
  })

  it('throws a clear error when used outside its provider', () => {
    expect(() => renderHook(() => useStarLedger())).toThrow(/StarLedgerProvider/)
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/contexts/StarLedgerContext.test.tsx`
Expected: FAIL — `Failed to resolve import "./StarLedgerContext"`.

- [ ] **Step 3: Write the implementation**

Create `src/contexts/StarLedgerContext.tsx`:

```tsx
/* eslint-disable react-refresh/only-export-components -- context module exports a provider + hook by design */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import type { CareAction, Pledge, StarSpend } from '../types'
import { usePersistentState } from '../lib/storage'
import { newId } from '../lib/id'
import { todayIso } from '../lib/date'
import { migrateLegacySpends, pledgesOf, spendsOfKind, sumSpends, type LegacyPurchase } from '../lib/ledger'

export interface StarLedgerValue {
  /** Every spend, oldest first. */
  spends: StarSpend[]
  /** PLEDGE rows, narrowed so `childId` is guaranteed. */
  pledges: Pledge[]
  /** PURCHASE rows. */
  purchases: StarSpend[]
  /** Derived: sum of the one spend list. Never stored. */
  totalSpent: number
  addPurchase: (rewardId: string, cost: number) => void
  addPledge: (goalId: string, childId: string, stars: number) => void
  /** Creature feed/clean/train — keeps care inside the one ledger. */
  addCareSpend: (action: CareAction, cost: number) => void
  /** Parent-mode refund: removes the pledge, returning its stars to the bank. */
  removePledge: (id: string) => void
}

const SPENDS_KEY = 'st_star_spends'
const MIGRATED_KEY = 'st_ledger_migrated'

/**
 * Reads pre-ledger state once, on an install that has no spend list yet. `usePersistentState`
 * only calls this when `SPENDS_KEY` is absent; the flag makes that idempotency explicit
 * rather than emergent.
 */
function initialSpends(): StarSpend[] {
  try {
    if (localStorage.getItem(MIGRATED_KEY) === '1') return []
    const rawPurchases = localStorage.getItem('st_purchases')
    const rawStats = localStorage.getItem('st_star_stats')
    const purchases: LegacyPurchase[] = rawPurchases ? JSON.parse(rawPurchases) : []
    const legacySpent: number = rawStats ? (JSON.parse(rawStats).totalStarsSpent ?? 0) : 0
    const migrated = migrateLegacySpends(purchases, legacySpent, todayIso(), () => newId('spend'))
    localStorage.setItem(MIGRATED_KEY, '1')
    return migrated
  } catch {
    // Corrupt legacy state — start clean rather than blocking the app from loading.
    localStorage.setItem(MIGRATED_KEY, '1')
    return []
  }
}

const StarLedgerContext = createContext<StarLedgerValue | null>(null)

export function StarLedgerProvider({ children }: { children: ReactNode }) {
  const [spends, setSpends] = usePersistentState<StarSpend[]>(SPENDS_KEY, initialSpends)

  const append = useCallback(
    (spend: Omit<StarSpend, 'id' | 'date'>) => {
      setSpends((prev) => [...prev, { ...spend, id: newId('spend'), date: todayIso() }])
    },
    [setSpends],
  )

  const addPurchase = useCallback(
    (rewardId: string, cost: number) => append({ kind: 'PURCHASE', refId: rewardId, cost }),
    [append],
  )

  const addPledge = useCallback(
    (goalId: string, childId: string, stars: number) =>
      append({ kind: 'PLEDGE', refId: goalId, cost: stars, childId }),
    [append],
  )

  const addCareSpend = useCallback(
    (action: CareAction, cost: number) => append({ kind: 'CARE', refId: action, cost }),
    [append],
  )

  const removePledge = useCallback(
    (id: string) => setSpends((prev) => prev.filter((s) => !(s.id === id && s.kind === 'PLEDGE'))),
    [setSpends],
  )

  const value = useMemo<StarLedgerValue>(
    () => ({
      spends,
      pledges: pledgesOf(spends),
      purchases: spendsOfKind(spends, 'PURCHASE'),
      totalSpent: sumSpends(spends),
      addPurchase,
      addPledge,
      addCareSpend,
      removePledge,
    }),
    [spends, addPurchase, addPledge, addCareSpend, removePledge],
  )

  return <StarLedgerContext.Provider value={value}>{children}</StarLedgerContext.Provider>
}

export function useStarLedger(): StarLedgerValue {
  const value = useContext(StarLedgerContext)
  if (!value) throw new Error('useStarLedger must be used inside a StarLedgerProvider')
  return value
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/contexts/StarLedgerContext.test.tsx`
Expected: PASS — 10 tests.

- [ ] **Step 5: Commit**

```bash
git add src/contexts/StarLedgerContext.tsx src/contexts/StarLedgerContext.test.tsx
git commit -m "feat(ledger): StarLedgerContext owning the append-only spend list

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: AppProviders, wired into App and every test

The provider tree is currently rebuilt by hand in `App.tsx` and nine test files. Declaring it once means adding `StarLedgerProvider` — and any future provider — is a one-line change.

**Files:**
- Create: `src/contexts/AppProviders.tsx`
- Modify: `src/App.tsx`
- Modify: `src/features/quests/QuestsPage.test.tsx`, `src/features/shell/ParentModeControl.test.tsx`, `src/features/shell/Shell.test.tsx`, `src/features/focus/FocusPage.test.tsx`, `src/features/shop/ShopPage.test.tsx`, `src/features/creature/CreaturePage.test.tsx`, `src/features/days/DaysPage.test.tsx`, `src/features/family-hq/FamilyHqPage.test.tsx`, `src/hooks/useStars.test.tsx`

- [ ] **Step 1: Create the composed provider**

Create `src/contexts/AppProviders.tsx`:

```tsx
import type { ReactNode } from 'react'
import { AuthProvider } from './AuthContext'
import { FamilyProvider } from './FamilyContext'
import { StarLedgerProvider } from './StarLedgerContext'
import { AppSettingsProvider } from './AppSettingsContext'

/**
 * The app's context tree, declared once so `App.tsx` and every test render the same stack.
 * Order matters only in that `AppSettingsProvider` is innermost (it reads nothing from the
 * others, but keeps parent-mode state closest to the UI that gates on it).
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <FamilyProvider>
        <StarLedgerProvider>
          <AppSettingsProvider>{children}</AppSettingsProvider>
        </StarLedgerProvider>
      </FamilyProvider>
    </AuthProvider>
  )
}
```

- [ ] **Step 2: Use it in App.tsx**

In `src/App.tsx`, replace these four imports:

```tsx
import { AuthProvider } from './contexts/AuthContext'
import { FamilyProvider } from './contexts/FamilyContext'
import { AppSettingsProvider } from './contexts/AppSettingsContext'
```

with:

```tsx
import { AppProviders } from './contexts/AppProviders'
```

Then replace the `App` component body:

```tsx
export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
    </AppProviders>
  )
}
```

- [ ] **Step 3: Update every test's provider tree**

In each of the nine test files listed above, delete the local `Providers` component (and the
now-unused `AuthProvider` / `FamilyProvider` / `AppSettingsProvider` imports) and use
`AppProviders` instead. `AppSettingsContext`'s own `useAppSettings` import must stay where a
file uses it for the parent-mode harness.

For example, in `src/features/shop/ShopPage.test.tsx` the block:

```tsx
function renderPage() {
  const Providers = ({ children }: { children: ReactNode }) => (
    <AuthProvider>
      <FamilyProvider>
        <AppSettingsProvider>{children}</AppSettingsProvider>
      </FamilyProvider>
    </AuthProvider>
  )
  return render(
    <Providers>
      <ShopPage />
    </Providers>,
  )
}
```

becomes:

```tsx
function renderPage() {
  return render(
    <AppProviders>
      <ShopPage />
    </AppProviders>,
  )
}
```

`src/hooks/useStars.test.tsx` wraps only `FamilyProvider` today; change its wrapper to:

```tsx
const wrapper = ({ children }: { children: ReactNode }) => <AppProviders>{children}</AppProviders>
```

`src/contexts/AppSettingsContext.test.tsx` tests that provider in isolation — leave it alone.

- [ ] **Step 4: Run the full suite**

Run: `npm test`
Expected: PASS — same test count as before this task, no failures. The ledger provider is
inert at this point (nothing reads it yet), so behaviour is unchanged.

- [ ] **Step 5: Verify no stray provider trees remain**

Run: `grep -rn "AppSettingsProvider" src/ | grep -v "AppProviders.tsx" | grep -v "AppSettingsContext"`
Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add src/contexts/AppProviders.tsx src/App.tsx src/features src/hooks
git commit -m "refactor(contexts): declare the provider tree once in AppProviders

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 5: Flip spending onto the ledger

Atomic by necessity: `useStars` stops mutating a counter in the same change that both callers start writing to the ledger. Splitting it would ship a commit where spending silently does nothing.

`spendStars` is **renamed to `canAfford`** deliberately — it makes every unconverted call site a typecheck error instead of a silent free spend, which is exactly the bug this stage exists to prevent.

**Files:**
- Modify: `src/hooks/useStars.ts`
- Modify: `src/features/shop/ShopPage.tsx`
- Modify: `src/features/creature/CreaturePage.tsx`
- Modify: `src/types.ts` (remove `Purchase`)
- Test: `src/hooks/useStars.test.tsx`, `src/features/shop/ShopPage.test.tsx`, `src/features/creature/CreaturePage.test.tsx`

- [ ] **Step 1: Write the failing tests**

In `src/hooks/useStars.test.tsx`, first add the import:

```tsx
import { useStarLedger } from '../contexts/StarLedgerContext'
```

Then extend the existing `setup()` (currently returning `{ family, stars }`) to expose the
ledger as well:

```tsx
function setup() {
  return renderHook(
    () => {
      const family = useFamily()
      const stars = useStars()
      const ledger = useStarLedger()
      return { family, stars, ledger }
    },
    { wrapper },
  )
}
```

Now find the existing test named
`spendStars blocks overspend and otherwise deducts from available` and replace that whole
`it(...)` block with these three. They follow the file's established idiom: save
`SOLO_TASK`, complete it on `'2026-07-06'`, then read `totalStarsEarned`.

```tsx
  it('canAfford reports affordability without mutating the balance', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    expect(result.current.stars.canAfford(earned + 1)).toBe(false)
    expect(result.current.stars.canAfford(earned)).toBe(true)
    // Purely a guard — asking must never move the bank.
    expect(result.current.stars.available).toBe(earned)
  })

  it('derives available from the ledger, including creature care', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    act(() => result.current.ledger.addPurchase('movie', 10))
    expect(result.current.stars.available).toBe(earned - 10)

    act(() => result.current.ledger.addPledge('goal1', 'kid', 5))
    expect(result.current.stars.available).toBe(earned - 15)

    // The regression guard for the bug that motivated the one-list model: care must still
    // cost stars now that spendStars no longer mutates anything.
    act(() => result.current.ledger.addCareSpend('feed', 2))
    expect(result.current.stars.available).toBe(earned - 17)
  })

  it('returns pledged stars to the bank when a pledge is refunded', () => {
    const { result } = setup()
    act(() => result.current.family.saveActivity(SOLO_TASK))
    act(() => result.current.stars.toggleTaskCompletion('solo', 'kid', 'Mon', '2026-07-06'))
    const earned = result.current.stars.totalStarsEarned

    act(() => result.current.ledger.addPledge('goal1', 'kid', 25))
    const pledgeId = result.current.ledger.pledges[0].id
    act(() => result.current.ledger.removePledge(pledgeId))

    expect(result.current.stars.available).toBe(earned)
  })
```

> **Why the earned amount is read rather than hard-coded:** `'2026-07-06'` may or may not be
> a lucky day (gains ×1.5), so the task's 10 stars is not a fixed number. The existing tests
> in this file handle it the same way.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/hooks/useStars.test.tsx`
Expected: FAIL — `result.current.stars.canAfford is not a function`.

- [ ] **Step 3: Rewire useStars**

In `src/hooks/useStars.ts`:

Add the import:

```ts
import { useStarLedger } from '../contexts/StarLedgerContext'
```

Remove `totalStarsSpent` from the `StarStats` interface and from `INITIAL_STATS`, and update
the interface's leading comment — it no longer describes an incrementally-updated spend
counter:

```ts
interface StarStats {
  /** Lifetime earned. Spending is NOT here — it derives from StarLedgerContext's spend
   * list, so earned/spent can never drift apart. */
  totalStarsEarned: number
  completionHistory: Record<string, number>
  streakAwardedDates: Record<string, true>
  currentStreak: number
  longestStreak: number
  bonusByDate: Record<string, Record<string, number>>
}

const INITIAL_STATS: StarStats = {
  totalStarsEarned: 0,
  completionHistory: {},
  streakAwardedDates: {},
  currentStreak: 0,
  longestStreak: 0,
  bonusByDate: {},
}
```

Inside `useStars`, read the ledger just below the existing `useFamily()` line:

```ts
  const { totalSpent } = useStarLedger()
```

Replace the whole `spendStars` callback:

```ts
  /** Blocks the spend and returns false if the balance is insufficient. */
  const spendStars = useCallback(
    (cost: number): boolean => {
      if (availableStars(stats.totalStarsEarned, stats.totalStarsSpent) < cost) return false
      setStats((prev) => ({ ...prev, totalStarsSpent: prev.totalStarsSpent + cost }))
      return true
    },
    [stats, setStats],
  )
```

with:

```ts
  /**
   * Affordability guard only — it does NOT record the spend. Callers write the actual row
   * through StarLedgerContext (`addPurchase` / `addPledge` / `addCareSpend`), which is what
   * moves the balance. Named `canAfford` rather than `spendStars` so any unconverted caller
   * is a typecheck error instead of a silent free spend.
   */
  const canAfford = useCallback(
    (cost: number): boolean => availableStars(stats.totalStarsEarned, totalSpent) >= cost,
    [stats.totalStarsEarned, totalSpent],
  )
```

Then in the returned object, replace `spendStars,` with `canAfford,` and replace the
`available` line:

```ts
    available: availableStars(stats.totalStarsEarned, totalSpent),
```

- [ ] **Step 4: Rewire ShopPage**

In `src/features/shop/ShopPage.tsx`:

Remove these imports — the page no longer owns purchase storage or generates ids:

```tsx
import { usePersistentState } from '../../lib/storage'
import { todayIso } from '../../lib/date'
import { newId } from '../../lib/id'
```

and change the types import from `import type { Purchase, Reward } from '../../types'` to:

```tsx
import type { Reward } from '../../types'
```

Add:

```tsx
import { useStarLedger } from '../../contexts/StarLedgerContext'
```

Replace the purchases state line:

```tsx
  const [purchases, setPurchases] = usePersistentState<Purchase[]>('st_purchases', [])
```

with:

```tsx
  const { purchases, addPurchase } = useStarLedger()
```

Replace the `buy` function's body from `const alreadyOwned` through the end:

```tsx
  function buy(reward: Reward) {
    const alreadyOwned = reward.oneTime && purchases.some((p) => p.refId === reward.id)
    if (alreadyOwned) return
    if (stars.canAfford(reward.cost) && confirming !== reward.id) {
      CBSound.play('pop')
      setConfirming(reward.id)
      setTimeout(() => setConfirming((c) => (c === reward.id ? null : c)), 3000)
      return
    }
    setConfirming(null)
    if (!stars.canAfford(reward.cost)) {
      CBSound.play('nope')
      setDenied(reward.id)
      return
    }
    CBSound.play('coin')
    addPurchase(reward.id, reward.cost)
    setJustBought(reward.id)
    setTimeout(() => setJustBought((b) => (b === reward.id ? null : b)), 900)
  }
```

Finally, update the per-card counter — find:

```tsx
                const boughtCount = purchases.filter((p) => p.rewardId === reward.id).length
```

and change `p.rewardId` to `p.refId`:

```tsx
                const boughtCount = purchases.filter((p) => p.refId === reward.id).length
```

- [ ] **Step 5: Rewire CreaturePage**

In `src/features/creature/CreaturePage.tsx`, add the import:

```tsx
import { useStarLedger } from '../../contexts/StarLedgerContext'
```

Add near the other hook calls at the top of the component:

```tsx
  const { addCareSpend } = useStarLedger()
```

Then in the `care` function, replace:

```tsx
    if (!stars.spendStars(cost)) {
      CBSound.play('nope')
      setDenied(action)
      return
    }
    CBSound.play(ACTION_SOUND[action])
```

with:

```tsx
    if (!stars.canAfford(cost)) {
      CBSound.play('nope')
      setDenied(action)
      return
    }
    addCareSpend(action, cost)
    CBSound.play(ACTION_SOUND[action])
```

- [ ] **Step 6: Remove the dead Purchase type**

In `src/types.ts`, delete the now-unused interface:

```ts
export interface Purchase {
  id: string
  rewardId: string
  cost: number
  date: string
}
```

- [ ] **Step 7: Update the stale doc comment in useCreature**

`src/hooks/useCreature.ts` describes the old API in its header comment. Replace:

```ts
/**
 * Creature ownership + care log + adventure log, on the usePersistentState seam
 * (BAK-141 swaps this for Supabase). Star spending is deliberately NOT here — pages
 * compose useStars().spendStars with logCare, mirroring how ShopPage buys rewards.
 */
```

with:

```ts
/**
 * Creature ownership + care log + adventure log, on the usePersistentState seam
 * (BAK-141 swaps this for Supabase). Star spending is deliberately NOT here — pages
 * compose useStars().canAfford with StarLedgerContext's addCareSpend and logCare,
 * mirroring how ShopPage buys rewards.
 */
```

- [ ] **Step 8: Verify no unconverted spend sites remain**

Run: `grep -rn "spendStars" src/`
Expected: no output. A single leftover hit means a caller is still asking a function that no
longer exists — or worse, a comment implying the old contract.

Run: `grep -rn "st_purchases" src/`
Expected: only `src/contexts/StarLedgerContext.tsx` (which reads the legacy key for the
migration) and `src/contexts/StarLedgerContext.test.tsx`.

- [ ] **Step 9: Run typecheck and the full suite**

Run: `npm run typecheck`
Expected: exits 0.

Run: `npm test`
Expected: PASS. `ShopPage.test.tsx` seeds `totalStarsSpent: 0` in its `st_star_stats`
fixture (see its `seed()` helper) — that key is now ignored, so delete the line rather than
leaving a fixture implying a field that no longer exists. Check `CreaturePage.test.tsx` for
the same pattern.

- [ ] **Step 10: Commit**

```bash
git add src/hooks src/features src/types.ts
git commit -m "refactor(stars): derive spending from the ledger

spendStars becomes canAfford (guard only); ShopPage and CreaturePage
write their spends through StarLedgerContext. Renaming makes any missed
caller a typecheck error rather than a silent free spend.

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: Stage 1 verification checkpoint

- [ ] **Step 1: Run every required check**

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Expected: all four exit 0.

- [ ] **Step 2: Manually confirm the bank survives an upgrade**

Start the dev server (`npm run dev`), open the app, and in the browser console seed a
pre-ledger state, then reload:

```js
localStorage.setItem('st_purchases', JSON.stringify([{ id: 'p1', rewardId: 'movie', cost: 60, date: '2026-06-01' }]))
localStorage.setItem('st_star_stats', JSON.stringify({ totalStarsEarned: 300, totalStarsSpent: 75, completionHistory: {}, streakAwardedDates: {}, currentStreak: 0, longestStreak: 0, bonusByDate: {} }))
localStorage.removeItem('st_star_spends'); localStorage.removeItem('st_ledger_migrated'); location.reload()
```

Expected on `/shop`: STAR BANK reads **225** (300 − 75) and "75 spent so far".

- [ ] **Step 3: Record the output in the run's verification.md**

Per `.agent-loop/checks.yml`, paste the check output into
`.agent-loop/runs/<run-id>/verification.md`.

---

# Stage 2 — Family goals

---

### Task 7: Pure goal logic

**Files:**
- Create: `src/lib/goals.ts`
- Test: `src/lib/goals.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/goals.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { FamilyGoal, Pledge } from '../types'
import {
  PLEDGE_STEPS,
  clampPledge,
  contributionsByChild,
  goalProgress,
  partitionGoals,
  pledgeOptions,
  pledgedFor,
} from './goals'

const goal = (over: Partial<FamilyGoal> = {}): FamilyGoal => ({
  id: 'g1',
  title: 'Trampoline',
  icon: '🤸',
  cost: 100,
  createdAt: '2026-07-01T00:00:00.000Z',
  ...over,
})

const pledge = (over: Partial<Pledge> = {}): Pledge => ({
  id: 'p1',
  kind: 'PLEDGE',
  refId: 'g1',
  childId: 'leo',
  cost: 10,
  date: '2026-07-02',
  ...over,
})

describe('pledgedFor', () => {
  it('is 0 when nothing is pledged', () => {
    expect(pledgedFor([], 'g1')).toBe(0)
  })

  it('sums only this goal\'s pledges', () => {
    const pledges = [
      pledge({ id: 'a', refId: 'g1', cost: 10 }),
      pledge({ id: 'b', refId: 'g2', cost: 50 }),
      pledge({ id: 'c', refId: 'g1', cost: 25 }),
    ]
    expect(pledgedFor(pledges, 'g1')).toBe(35)
  })
})

describe('goalProgress', () => {
  it('is ACTIVE and 0% with no pledges', () => {
    expect(goalProgress(goal(), [])).toEqual({ pledged: 0, remaining: 100, pct: 0, status: 'ACTIVE' })
  })

  it('is ACTIVE part-way there', () => {
    expect(goalProgress(goal(), [pledge({ cost: 25 })])).toEqual({
      pledged: 25,
      remaining: 75,
      pct: 25,
      status: 'ACTIVE',
    })
  })

  it('is REACHED at exactly the cost', () => {
    const result = goalProgress(goal(), [pledge({ cost: 100 })])
    expect(result.status).toBe('REACHED')
    expect(result.remaining).toBe(0)
    expect(result.pct).toBe(100)
  })

  it('never reports negative remaining or over 100%', () => {
    const result = goalProgress(goal(), [pledge({ cost: 150 })])
    expect(result.remaining).toBe(0)
    expect(result.pct).toBe(100)
  })

  it('is REDEEMED once redeemedAt is stamped, regardless of pledges', () => {
    const redeemed = goal({ redeemedAt: '2026-07-20T00:00:00.000Z' })
    expect(goalProgress(redeemed, [pledge({ cost: 100 })]).status).toBe('REDEEMED')
    expect(goalProgress(redeemed, []).status).toBe('REDEEMED')
  })
})

describe('contributionsByChild', () => {
  it('is empty with no pledges', () => {
    expect(contributionsByChild([], 'g1')).toEqual({})
  })

  it('totals each hero separately and ignores other goals', () => {
    const pledges = [
      pledge({ id: 'a', childId: 'leo', cost: 10 }),
      pledge({ id: 'b', childId: 'mia', cost: 25 }),
      pledge({ id: 'c', childId: 'leo', cost: 5 }),
      pledge({ id: 'd', childId: 'leo', cost: 99, refId: 'g2' }),
    ]
    expect(contributionsByChild(pledges, 'g1')).toEqual({ leo: 15, mia: 25 })
  })
})

describe('clampPledge', () => {
  it('returns the step when nothing constrains it', () => {
    expect(clampPledge(10, 500, 500)).toBe(10)
  })

  it('is limited by available stars', () => {
    expect(clampPledge(50, 7, 500)).toBe(7)
  })

  it('is limited by what the goal still needs', () => {
    expect(clampPledge(50, 500, 3)).toBe(3)
  })

  it('is 0 rather than negative when the goal needs nothing', () => {
    expect(clampPledge(50, 500, 0)).toBe(0)
  })

  it('is 0 when the bank is empty', () => {
    expect(clampPledge(5, 0, 100)).toBe(0)
  })
})

describe('pledgeOptions', () => {
  it('offers every step when the bank and goal are large', () => {
    expect(pledgeOptions(1000, 1000)).toEqual([...PLEDGE_STEPS])
  })

  it('collapses steps that clamp to the same amount', () => {
    // With 3 left to go, every step clamps to 3 — offer it once, not four times.
    expect(pledgeOptions(500, 3)).toEqual([3])
  })

  it('is empty when nothing can be pledged', () => {
    expect(pledgeOptions(0, 100)).toEqual([])
    expect(pledgeOptions(100, 0)).toEqual([])
  })
})

describe('partitionGoals', () => {
  it('is empty for no goals', () => {
    expect(partitionGoals([], [])).toEqual({ open: [], redeemed: [] })
  })

  it('puts REACHED goals above ACTIVE ones', () => {
    const active = goal({ id: 'active', createdAt: '2026-07-01T00:00:00.000Z' })
    const reached = goal({ id: 'reached', createdAt: '2026-07-05T00:00:00.000Z' })
    const { open } = partitionGoals([active, reached], [pledge({ refId: 'reached', cost: 100 })])
    expect(open.map((g) => g.id)).toEqual(['reached', 'active'])
  })

  it('orders ACTIVE goals oldest first', () => {
    const newer = goal({ id: 'newer', createdAt: '2026-07-10T00:00:00.000Z' })
    const older = goal({ id: 'older', createdAt: '2026-07-01T00:00:00.000Z' })
    const { open } = partitionGoals([newer, older], [])
    expect(open.map((g) => g.id)).toEqual(['older', 'newer'])
  })

  it('does not reorder when a pledge lands short of the target', () => {
    const first = goal({ id: 'first', createdAt: '2026-07-01T00:00:00.000Z' })
    const second = goal({ id: 'second', createdAt: '2026-07-02T00:00:00.000Z' })
    const { open } = partitionGoals([first, second], [pledge({ refId: 'second', cost: 99 })])
    expect(open.map((g) => g.id)).toEqual(['first', 'second'])
  })

  it('separates redeemed goals, newest first', () => {
    const early = goal({ id: 'early', redeemedAt: '2026-07-05T00:00:00.000Z' })
    const late = goal({ id: 'late', redeemedAt: '2026-07-20T00:00:00.000Z' })
    const open = goal({ id: 'open' })
    const result = partitionGoals([early, late, open], [])
    expect(result.open.map((g) => g.id)).toEqual(['open'])
    expect(result.redeemed.map((g) => g.id)).toEqual(['late', 'early'])
  })
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/lib/goals.test.ts`
Expected: FAIL — `Failed to resolve import "./goals"`.

- [ ] **Step 3: Write the implementation**

Create `src/lib/goals.ts`:

```ts
import type { FamilyGoal, GoalStatus, Pledge } from '../types'
import { progressPercent } from './stars'

/** Tap amounts offered on a goal panel, before clamping. */
export const PLEDGE_STEPS: readonly number[] = [5, 10, 25, 50]

/** Total stars pledged to one goal. */
export function pledgedFor(pledges: Pledge[], goalId: string): number {
  return pledges.filter((p) => p.refId === goalId).reduce((sum, p) => sum + p.cost, 0)
}

/** Status from the two things that determine it. Never stored. */
export function goalStatus(goal: FamilyGoal, pledged: number): GoalStatus {
  if (goal.redeemedAt) return 'REDEEMED'
  return pledged >= goal.cost ? 'REACHED' : 'ACTIVE'
}

/** Everything a goal panel needs to render itself. */
export function goalProgress(
  goal: FamilyGoal,
  pledges: Pledge[],
): { pledged: number; remaining: number; pct: number; status: GoalStatus } {
  const pledged = pledgedFor(pledges, goal.id)
  return {
    pledged,
    remaining: Math.max(0, goal.cost - pledged),
    // Reuses the economy's own clamp rather than a second percentage implementation.
    pct: progressPercent(pledged, goal.cost),
    status: goalStatus(goal, pledged),
  }
}

/** childId -> stars pledged, for the crew contribution dots. */
export function contributionsByChild(pledges: Pledge[], goalId: string): Record<string, number> {
  return pledges
    .filter((p) => p.refId === goalId)
    .reduce<Record<string, number>>((acc, p) => {
      acc[p.childId] = (acc[p.childId] ?? 0) + p.cost
      return acc
    }, {})
}

/**
 * The amount a pledge tap actually commits. The single place overdraw and over-funding are
 * prevented — the UI must never compute this itself.
 */
export function clampPledge(step: number, available: number, remaining: number): number {
  return Math.max(0, Math.min(step, available, remaining))
}

/**
 * Distinct pledge amounts to offer for a goal. Steps that clamp to the same value collapse,
 * so 3★ remaining shows one `+★3` rather than four buttons that all commit 3.
 */
export function pledgeOptions(available: number, remaining: number): number[] {
  const amounts = PLEDGE_STEPS.map((step) => clampPledge(step, available, remaining)).filter((n) => n > 0)
  return [...new Set(amounts)]
}

/**
 * Splits goals into the page's display groups.
 *
 * Open goals put REACHED first so a finished goal cannot scroll out of sight while it waits
 * on a parent, then ACTIVE by `createdAt` ascending. Deliberately NOT ordered by progress:
 * a goal must never jump position because someone pledged to it.
 */
export function partitionGoals(
  goals: FamilyGoal[],
  pledges: Pledge[],
): { open: FamilyGoal[]; redeemed: FamilyGoal[] } {
  const rank = (g: FamilyGoal) => (goalStatus(g, pledgedFor(pledges, g.id)) === 'REACHED' ? 0 : 1)
  return {
    open: goals
      .filter((g) => !g.redeemedAt)
      .sort((a, b) => rank(a) - rank(b) || a.createdAt.localeCompare(b.createdAt)),
    redeemed: goals
      .filter((g) => g.redeemedAt)
      .sort((a, b) => (b.redeemedAt ?? '').localeCompare(a.redeemedAt ?? '')),
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/lib/goals.test.ts`
Expected: PASS — 22 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/goals.ts src/lib/goals.test.ts
git commit -m "feat(goals): pure goal progress, pledge clamping and display ordering

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 8: Goal storage in the ledger

**Files:**
- Modify: `src/contexts/StarLedgerContext.tsx`
- Test: `src/contexts/StarLedgerContext.test.tsx`

- [ ] **Step 1: Write the failing tests**

Append these tests inside the existing `describe('StarLedgerProvider', ...)` block in
`src/contexts/StarLedgerContext.test.tsx`:

```tsx
  it('saves a goal and exposes it as open', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    expect(result.current.openGoals.map((g) => g.title)).toEqual(['Trampoline'])
    expect(result.current.redeemedGoals).toEqual([])
  })

  it('supports several concurrent goals', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline', '2026-07-01T00:00:00.000Z')))
    act(() => result.current.saveGoal(makeGoal('g2', 'Zoo day', '2026-07-02T00:00:00.000Z')))
    expect(result.current.openGoals.map((g) => g.id)).toEqual(['g1', 'g2'])
  })

  it('upserts by id rather than duplicating', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.saveGoal({ ...makeGoal('g1', 'Big trampoline'), cost: 250 }))
    expect(result.current.openGoals).toHaveLength(1)
    expect(result.current.openGoals[0]).toMatchObject({ title: 'Big trampoline', cost: 250 })
  })

  it('redeemGoal moves it to the trophy shelf and keeps its pledges spent', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.redeemGoal('g1'))

    expect(result.current.openGoals).toEqual([])
    expect(result.current.redeemedGoals.map((g) => g.id)).toEqual(['g1'])
    expect(result.current.redeemedGoals[0].redeemedAt).toBeTruthy()
    expect(result.current.totalSpent).toBe(40)
  })

  it('deleteGoal refunds only its own pledges', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.saveGoal(makeGoal('g2', 'Zoo day')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.addPledge('g2', 'mia', 15))

    act(() => result.current.deleteGoal('g1'))

    expect(result.current.openGoals.map((g) => g.id)).toEqual(['g2'])
    expect(result.current.totalSpent).toBe(15)
  })

  it('refuses to delete a redeemed goal', () => {
    const { result } = setup()
    act(() => result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    act(() => result.current.addPledge('g1', 'leo', 40))
    act(() => result.current.redeemGoal('g1'))

    act(() => result.current.deleteGoal('g1'))

    // History is immutable — refunding a delivered reward would corrupt the bank.
    expect(result.current.redeemedGoals).toHaveLength(1)
    expect(result.current.totalSpent).toBe(40)
  })

  it('persists goals across a remount', () => {
    const first = setup()
    act(() => first.result.current.saveGoal(makeGoal('g1', 'Trampoline')))
    first.unmount()
    expect(setup().result.current.openGoals.map((g) => g.title)).toEqual(['Trampoline'])
  })
```

Add this helper above the `beforeEach` in the same file:

```tsx
const makeGoal = (id: string, title: string, createdAt = '2026-07-01T00:00:00.000Z'): FamilyGoal => ({
  id,
  title,
  icon: '🤸',
  cost: 100,
  createdAt,
})
```

Add `import type { FamilyGoal } from '../types'` to that file's imports.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/contexts/StarLedgerContext.test.tsx`
Expected: FAIL — `result.current.saveGoal is not a function`.

- [ ] **Step 3: Extend the context**

In `src/contexts/StarLedgerContext.tsx`:

Change the types import to include `FamilyGoal`:

```tsx
import type { CareAction, FamilyGoal, Pledge, StarSpend } from '../types'
```

Add the goals import:

```tsx
import { partitionGoals } from '../lib/goals'
```

Add these members to `StarLedgerValue`, above `addPurchase`:

```tsx
  /** Goals not yet redeemed, display-ordered: REACHED first, then ACTIVE by createdAt. */
  openGoals: FamilyGoal[]
  /** Redeemed goals, newest first — the trophy shelf. */
  redeemedGoals: FamilyGoal[]
```

and these below `removePledge`:

```tsx
  /** Upsert by id. */
  saveGoal: (goal: FamilyGoal) => void
  /** Drops the goal and refunds its pledges. No-op on a redeemed goal. */
  deleteGoal: (id: string) => void
  /** Stamps `redeemedAt`, archiving the goal to the trophy shelf. */
  redeemGoal: (id: string) => void
```

Add the storage key beside the others:

```tsx
const GOALS_KEY = 'st_family_goals'
```

Inside the provider, add the goals state below the spends state:

```tsx
  const [goals, setGoals] = usePersistentState<FamilyGoal[]>(GOALS_KEY, [])
```

Add the three writers below `removePledge`:

```tsx
  const saveGoal = useCallback(
    (goal: FamilyGoal) => {
      setGoals((prev) => (prev.some((g) => g.id === goal.id) ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal]))
    },
    [setGoals],
  )

  const deleteGoal = useCallback(
    (id: string) => {
      // Redeemed goals are history: refunding a delivered reward would corrupt the bank.
      if (goals.find((g) => g.id === id)?.redeemedAt) return
      setGoals((prev) => prev.filter((g) => g.id !== id))
      setSpends((prev) => prev.filter((s) => !(s.kind === 'PLEDGE' && s.refId === id)))
    },
    [goals, setGoals, setSpends],
  )

  const redeemGoal = useCallback(
    (id: string) => {
      const at = new Date().toISOString()
      setGoals((prev) => prev.map((g) => (g.id === id && !g.redeemedAt ? { ...g, redeemedAt: at } : g)))
    },
    [setGoals],
  )
```

Finally, extend the memo. Replace the whole `value` memo with:

```tsx
  const value = useMemo<StarLedgerValue>(() => {
    const pledges = pledgesOf(spends)
    const { open, redeemed } = partitionGoals(goals, pledges)
    return {
      spends,
      pledges,
      purchases: spendsOfKind(spends, 'PURCHASE'),
      totalSpent: sumSpends(spends),
      goals,
      openGoals: open,
      redeemedGoals: redeemed,
      addPurchase,
      addPledge,
      addCareSpend,
      removePledge,
      saveGoal,
      deleteGoal,
      redeemGoal,
    }
  }, [spends, goals, addPurchase, addPledge, addCareSpend, removePledge, saveGoal, deleteGoal, redeemGoal])
```

Add `goals: FamilyGoal[]` to the `StarLedgerValue` interface too (the raw list, above
`openGoals`), since the memo now returns it:

```tsx
  /** All goals, unordered. Prefer `openGoals` / `redeemedGoals` for display. */
  goals: FamilyGoal[]
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/contexts/StarLedgerContext.test.tsx`
Expected: PASS — 17 tests.

- [ ] **Step 5: Commit**

```bash
git add src/contexts/StarLedgerContext.tsx src/contexts/StarLedgerContext.test.tsx
git commit -m "feat(goals): goal storage, redeem and cascade-refund delete

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: Goals nav entry, route, and page shell

**Files:**
- Modify: `src/data/emojis.ts`
- Modify: `src/features/shell/navItems.ts`
- Modify: `src/features/shell/Shell.tsx`
- Modify: `src/features/shell/Shell.test.tsx`
- Modify: `src/App.tsx`
- Create: `src/features/goals/GoalsPage.tsx`
- Test: `src/features/goals/GoalsPage.test.tsx`

- [ ] **Step 1: Add a prize emoji palette**

The existing `EMOJI_PALETTE` is routine icons (toothbrush, homework). Goals are prizes, so
add a second curated list at the end of `src/data/emojis.ts`:

```ts
/** Curated prize emoji for the family-goal editor — rewards, not routines. */
export const GOAL_EMOJI_PALETTE: readonly string[] = [
  '🤸', '🎡', '🎢', '🎠', '🏕️', '🏖️', '🎪', '🎬', '🍿', '🎳',
  '🎮', '🕹️', '🧩', '🪁', '🛹', '🛼', '🚲', '🛴', '⛺', '🎣',
  '🐬', '🦁', '🦒', '🐧', '🏊', '⚽', '🏀', '🎾', '🎨', '🎸',
  '🧸', '🚀', '🔭', '🎂', '🍕', '🍦', '🎁', '🎈',
]
```

- [ ] **Step 2: Add the nav entry**

In `src/features/shell/navItems.ts`, widen the id union:

```ts
export interface NavItem {
  id: MiniAppId | 'goals' | 'shop' | 'family'
  label: string
  icon: string
  path: string
}
```

and add the export beside `SHOP_NAV`:

```ts
export const GOALS_NAV: NavItem = { id: 'goals', label: 'Goals', icon: '⭐', path: '/goals' }
```

- [ ] **Step 3: Slot it into the Shell**

In `src/features/shell/Shell.tsx`, change the import:

```tsx
import { FAMILY_NAV, GOALS_NAV, MINI_APP_NAV, SHOP_NAV, type NavItem } from './navItems'
```

and the nav list:

```tsx
  const navItems: NavItem[] = [...enabledMiniApps.map((id) => MINI_APP_NAV[id]), GOALS_NAV, SHOP_NAV, FAMILY_NAV]
```

- [ ] **Step 4: Update the Shell test's expected labels**

In `src/features/shell/Shell.test.tsx`, find:

```tsx
    for (const label of ['Quests', 'Focus', 'Days', 'Shop', 'Family']) {
```

and add `'Goals'`:

```tsx
    for (const label of ['Quests', 'Focus', 'Days', 'Goals', 'Shop', 'Family']) {
```

Update that test's name too, from `plus Shop and Family` to `plus Goals, Shop and Family`.

- [ ] **Step 5: Write the failing page test**

Create `src/features/goals/GoalsPage.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { GoalsPage } from './GoalsPage'
import { AppProviders } from '../../contexts/AppProviders'
import type { Child, FamilyGoal } from '../../types'

const CHILD: Child = { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' }

function seed(goals: FamilyGoal[] = []) {
  localStorage.setItem('st_children', JSON.stringify([CHILD]))
  localStorage.setItem('st_activities', JSON.stringify([]))
  localStorage.setItem('st_completions', JSON.stringify([]))
  localStorage.setItem('st_family_goals', JSON.stringify(goals))
  localStorage.setItem('st_star_spends', JSON.stringify([]))
  localStorage.setItem('st_ledger_migrated', '1')
}

const renderPage = () =>
  render(
    <AppProviders>
      <GoalsPage />
    </AppProviders>,
  )

beforeEach(() => localStorage.clear())

describe('GoalsPage', () => {
  it('invites a grown-up to set a goal when there are none', () => {
    seed()
    renderPage()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('shows the star bank', () => {
    seed()
    renderPage()
    expect(screen.getByText(/star bank/i)).toBeInTheDocument()
  })

  it('lists every open goal', () => {
    seed([
      { id: 'g1', title: 'Trampoline', icon: '🤸', cost: 100, createdAt: '2026-07-01T00:00:00.000Z' },
      { id: 'g2', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-02T00:00:00.000Z' },
    ])
    renderPage()
    expect(screen.getByText('Trampoline')).toBeInTheDocument()
    expect(screen.getByText('Zoo day')).toBeInTheDocument()
  })

  it('shows redeemed goals on the trophy shelf, not among open goals', () => {
    seed([
      {
        id: 'g1',
        title: 'Old trampoline',
        icon: '🤸',
        cost: 100,
        createdAt: '2026-07-01T00:00:00.000Z',
        redeemedAt: '2026-07-10T00:00:00.000Z',
      },
    ])
    renderPage()
    expect(screen.getByText(/trophy shelf/i)).toBeInTheDocument()
    expect(screen.getByText('Old trampoline')).toBeInTheDocument()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `npx vitest run src/features/goals/GoalsPage.test.tsx`
Expected: FAIL — `Failed to resolve import "./GoalsPage"`.

- [ ] **Step 7: Write the page**

Create `src/features/goals/GoalsPage.tsx`. `GoalPanel` arrives in Task 10 — for now each
goal renders its title so the ordering and partitioning are provable:

```tsx
import { useStars } from '../../hooks/useStars'
import { useStarLedger } from '../../contexts/StarLedgerContext'
import { pledgedFor } from '../../lib/goals'
import { CB, CBCaption, CBDots, cbPanel } from '../../design-system'

export function GoalsPage() {
  const stars = useStars()
  const { openGoals, redeemedGoals, pledges } = useStarLedger()

  const committed = openGoals.reduce((sum, g) => sum + pledgedFor(pledges, g.id), 0)

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-6">
        <div>
          <CBCaption color={CB.purple} rot={-2}>
            ⭐ FAMILY GOALS
          </CBCaption>
          <h1 className="font-display text-5xl uppercase leading-[0.9] text-cb-ink">
            SAVE UP <span className="text-cb-red">TOGETHER!</span>
          </h1>
        </div>
        <div
          className="relative flex items-center gap-3 overflow-hidden px-5 py-3"
          style={{ background: CB.purple, border: `4px solid ${CB.ink}`, boxShadow: `5px 5px 0 0 ${CB.ink}` }}
        >
          <CBDots color={CB.paperHi} size={11} opacity={0.18} />
          <div className="relative text-4xl">⭐</div>
          <div className="relative">
            <div className="font-display text-sm tracking-wide text-white">STAR BANK</div>
            <div className="font-display text-4xl leading-[0.9] text-white" style={{ textShadow: `3px 3px 0 ${CB.ink}` }}>
              {stars.available}
            </div>
            <div className="font-body text-xs font-bold text-white/85">★{committed} saved into goals</div>
          </div>
        </div>
      </div>

      {openGoals.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-6" style={cbPanel({ background: CB.paperHi })}>
          <span className="text-3xl">🎯</span>
          <span className="font-display text-2xl uppercase text-cb-ink">Ask a grown-up to set a family goal!</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {openGoals.map((goal) => (
            <div key={goal.id} style={cbPanel({ padding: 16 })}>
              <h3 className="font-display text-2xl uppercase leading-[0.95] text-cb-ink">{goal.title}</h3>
            </div>
          ))}
        </div>
      )}

      {redeemedGoals.length > 0 && (
        <section className="mt-9">
          <div className="mb-4 flex items-center gap-4">
            <CBCaption color={CB.yellow} rot={-2}>
              TROPHY SHELF
            </CBCaption>
            <div className="h-1 flex-1 bg-cb-ink" />
          </div>
          <div className="flex flex-wrap gap-3">
            {redeemedGoals.map((goal) => (
              <div key={goal.id} className="flex items-center gap-2 px-3 py-2" style={cbPanel({ background: CB.paperHi })}>
                <span className="text-2xl">{goal.icon}</span>
                <span className="font-display text-lg uppercase text-cb-ink">{goal.title}</span>
                <span className="font-display text-lg text-cb-green">✓</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
```

- [ ] **Step 8: Register the route**

In `src/App.tsx`, add the import:

```tsx
import { GoalsPage } from './features/goals/GoalsPage'
```

and the route, directly above the `shop` route:

```tsx
        { path: 'goals', element: <GoalsPage /> },
```

- [ ] **Step 9: Run the tests**

Run: `npx vitest run src/features/goals/GoalsPage.test.tsx src/features/shell/Shell.test.tsx`
Expected: PASS — 4 GoalsPage tests plus the existing Shell tests.

- [ ] **Step 10: Commit**

```bash
git add src/data/emojis.ts src/features/shell src/features/goals src/App.tsx
git commit -m "feat(goals): Goals nav entry, route and page shell

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: GoalPanel and PledgeControl

**Files:**
- Create: `src/features/goals/PledgeControl.tsx`
- Create: `src/features/goals/GoalPanel.tsx`
- Modify: `src/features/goals/GoalsPage.tsx`
- Test: `src/features/goals/PledgeControl.test.tsx`, `src/features/goals/GoalsPage.test.tsx`

- [ ] **Step 1: Write the failing PledgeControl test**

Create `src/features/goals/PledgeControl.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PledgeControl } from './PledgeControl'
import type { Child } from '../../types'

const CREW: Child[] = [
  { id: 'leo', name: 'Leo', avatar: 'data:,', color: '#2b6fd6' },
  { id: 'mia', name: 'Mia', avatar: 'data:,', color: '#ff7eb0' },
]

describe('PledgeControl', () => {
  it('offers each distinct amount', () => {
    render(<PledgeControl options={[5, 10]} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByRole('button', { name: /pledge 5 stars/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
  })

  it('says so when there is nothing to pledge', () => {
    render(<PledgeControl options={[]} crew={CREW} onPledge={vi.fn()} />)
    expect(screen.getByText(/no stars yet/i)).toBeInTheDocument()
  })

  it('asks who is pledging before committing anything', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl options={[10]} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))

    expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()
    expect(onPledge).not.toHaveBeenCalled()
  })

  it('commits with the tapped hero', async () => {
    const onPledge = vi.fn()
    render(<PledgeControl options={[10]} crew={CREW} onPledge={onPledge} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as mia/i }))

    expect(onPledge).toHaveBeenCalledWith('mia', 10)
  })

  it('returns to the amount buttons after committing', async () => {
    render(<PledgeControl options={[10]} crew={CREW} onPledge={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByRole('button', { name: /pledge 10 stars/i })).toBeInTheDocument()
  })

  it('disarms itself after 3 seconds', async () => {
    vi.useFakeTimers()
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
      render(<PledgeControl options={[10]} crew={CREW} onPledge={vi.fn()} />)

      await user.click(screen.getByRole('button', { name: /pledge 10 stars/i }))
      expect(screen.getByText(/who's pledging/i)).toBeInTheDocument()

      await vi.advanceTimersByTimeAsync(3000)
      expect(screen.queryByText(/who's pledging/i)).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/goals/PledgeControl.test.tsx`
Expected: FAIL — `Failed to resolve import "./PledgeControl"`.

- [ ] **Step 3: Write PledgeControl**

Create `src/features/goals/PledgeControl.tsx`:

```tsx
import { useEffect, useState } from 'react'
import { CB, CBCrewDot } from '../../design-system'
import type { Child } from '../../types'

/** How long an armed amount waits for a hero before cancelling itself. */
const ARM_TIMEOUT_MS = 3000

export interface PledgeControlProps {
  /** Distinct, already-clamped amounts from `pledgeOptions`. */
  options: number[]
  crew: Child[]
  onPledge: (childId: string, stars: number) => void
}

/**
 * Two-step pledge, mirroring the shop's two-tap confirm: tapping an amount arms it, then
 * tapping a hero face both confirms the spend and records who contributed. Two taps total —
 * the attribution is free, not extra friction.
 */
export function PledgeControl({ options, crew, onPledge }: PledgeControlProps) {
  const [armed, setArmed] = useState<number | null>(null)

  useEffect(() => {
    if (armed == null) return
    const timer = setTimeout(() => setArmed(null), ARM_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [armed])

  if (options.length === 0) {
    return <div className="font-display text-lg tracking-wide text-cb-mute">NO STARS YET</div>
  }

  if (armed != null) {
    return (
      <div>
        <div className="font-display text-sm tracking-wide text-cb-ink">WHO&apos;S PLEDGING ★{armed}?</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {crew.map((child) => (
            <button
              key={child.id}
              type="button"
              aria-label={`Pledge ${armed} stars as ${child.name}`}
              onClick={() => {
                onPledge(child.id, armed)
                setArmed(null)
              }}
              className="cb-interactive"
            >
              <CBCrewDot child={{ name: child.name, avatar: child.avatar }} size={44} ring={child.color} />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((amount) => (
        <button
          key={amount}
          type="button"
          aria-label={`Pledge ${amount} stars`}
          onClick={() => setArmed(amount)}
          className="cb-raise border-[3.5px] border-cb-ink px-3 py-2 font-display text-lg tracking-wide"
          style={{ background: CB.yellow, color: CB.ink, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
        >
          +★{amount}
        </button>
      ))}
    </div>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/features/goals/PledgeControl.test.tsx`
Expected: PASS — 6 tests.

- [ ] **Step 5: Write GoalPanel**

Create `src/features/goals/GoalPanel.tsx`:

```tsx
import { CB, CBBurst, CBCrewDot, CBDots, cbPanel } from '../../design-system'
import { hashStr } from '../../lib/hash'
import { contributionsByChild, goalProgress, pledgeOptions } from '../../lib/goals'
import { PledgeControl } from './PledgeControl'
import type { Child, FamilyGoal, Pledge } from '../../types'

export interface GoalPanelProps {
  goal: FamilyGoal
  pledges: Pledge[]
  crew: Child[]
  available: number
  onPledge: (childId: string, stars: number) => void
}

export function GoalPanel({ goal, pledges, crew, available, onPledge }: GoalPanelProps) {
  const { pledged, remaining, pct, status } = goalProgress(goal, pledges)
  const contributions = contributionsByChild(pledges, goal.id)
  // Deterministic per-goal tilt — never random, so it can't jitter between renders.
  const rot = ((hashStr(goal.id) % 100) / 100 - 0.5) * 1.6
  const reached = status === 'REACHED'

  return (
    <div className="cb-pop overflow-visible" style={{ ...cbPanel(), transform: `rotate(${rot}deg)` }}>
      <div className="absolute inset-0 overflow-hidden">
        <CBDots color={reached ? CB.green : CB.purple} size={12} opacity={0.16} />
      </div>
      <div className="absolute -right-2.5 -top-3 z-10">
        {/* The stamp itself reports the state: cost while saving, a celebration once reached. */}
        {reached ? (
          <CBBurst size={72} fill={CB.green} text="DONE!" rot={12} fontSize={17} slap />
        ) : (
          <CBBurst size={62} fill={CB.yellow} text={`★${goal.cost}`} textColor={CB.ink} rot={12} fontSize={15} />
        )}
      </div>

      <div className="relative flex flex-col gap-3 px-4 pb-4 pt-5">
        <div
          className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-[3.5px] border-cb-ink bg-cb-paper-hi text-3xl"
          style={{ boxShadow: `2px 2px 0 0 ${CB.ink}` }}
        >
          {goal.icon}
        </div>

        <h3 className="font-display text-2xl uppercase leading-[0.95] text-cb-ink">{goal.title}</h3>
        {goal.description && <p className="font-body text-xs font-bold leading-tight text-cb-mute">{goal.description}</p>}

        <div>
          <div className="h-5 w-full border-[3px] border-cb-ink bg-cb-paper">
            <div className="h-full" style={{ width: `${pct}%`, background: reached ? CB.green : CB.purple }} />
          </div>
          <div className="mt-1 font-display text-sm tracking-wide text-cb-ink">
            ★{pledged} / ★{goal.cost}
            {!reached && <span className="text-cb-mute"> · ★{remaining} TO GO</span>}
          </div>
        </div>

        {Object.keys(contributions).length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {crew
              .filter((child) => contributions[child.id])
              .map((child) => (
                <div key={child.id} className="flex items-center gap-1">
                  <CBCrewDot child={{ name: child.name, avatar: child.avatar }} size={30} ring={child.color} />
                  <span className="font-display text-sm text-cb-ink">★{contributions[child.id]}</span>
                </div>
              ))}
          </div>
        )}

        {reached ? (
          <div className="font-display text-xl tracking-wide text-cb-green">✓ REACHED!</div>
        ) : (
          <PledgeControl options={pledgeOptions(available, remaining)} crew={crew} onPledge={onPledge} />
        )}
      </div>
    </div>
  )
}
```

> **Note on the crew dots:** only heroes who have actually pledged are shown, and they are
> rendered in `crew` order so a hero removed from the family simply drops out of the row.
> The pledge itself stays in the ledger — see the spec's "Removed hero" guard.
>
> **Note on the progress rail:** an inked bar with a flat colour fill, not a copy of the
> Quests rocket rail. Same Comic Book vocabulary (3px ink border, no blur, no radius) at a
> size that fits a card. Don't add a rocket sprite — two goals side by side with racing
> rockets reads as a competition between kids, which is the opposite of pooling.
>
> **`slap` on the DONE! burst** is the design system's arrival animation (`cb-slap`). No
> per-component reduced-motion guard is needed: `src/styles/global.css` clamps every
> animation to `0.01ms` under `prefers-reduced-motion: reduce`, and because `cb-slap` uses
> `fill-mode: both` with keyframes ending on `rotate(var(--r))`, the burst still lands at its
> correct final rotation rather than snapping to an unrotated state.

- [ ] **Step 6: Wire GoalPanel into GoalsPage**

In `src/features/goals/GoalsPage.tsx`, add these imports:

```tsx
import { useFamily } from '../../contexts/FamilyContext'
import { CBSound } from '../../lib/audio'
import { GoalPanel } from './GoalPanel'
```

Add to the hooks at the top of the component:

```tsx
  const { children: crew } = useFamily()
  const { addPledge } = useStarLedger()
```

(merge `addPledge` into the existing `useStarLedger()` destructure rather than calling it twice).

Then replace the placeholder open-goals grid:

```tsx
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {openGoals.map((goal) => (
            <div key={goal.id} style={cbPanel({ padding: 16 })}>
              <h3 className="font-display text-2xl uppercase leading-[0.95] text-cb-ink">{goal.title}</h3>
            </div>
          ))}
        </div>
```

with:

```tsx
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {openGoals.map((goal) => (
            <GoalPanel
              key={goal.id}
              goal={goal}
              pledges={pledges}
              crew={crew}
              available={stars.available}
              onPledge={(childId, amount) => {
                CBSound.play('coin')
                addPledge(goal.id, childId, amount)
              }}
            />
          ))}
        </div>
```

- [ ] **Step 7: Add the page-level pledge tests**

Append to `describe('GoalsPage', ...)` in `src/features/goals/GoalsPage.test.tsx`:

```tsx
  it('pledging moves stars from the bank into the goal', async () => {
    seed([{ id: 'g1', title: 'Trampoline', icon: '🤸', cost: 100, createdAt: '2026-07-01T00:00:00.000Z' }])
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 60,
        completionHistory: {},
        streakAwardedDates: {},
        currentStreak: 0,
        longestStreak: 0,
        bonusByDate: {},
      }),
    )
    renderPage()

    await userEvent.click(screen.getByRole('button', { name: /pledge 25 stars/i }))
    await userEvent.click(screen.getByRole('button', { name: /as leo/i }))

    expect(screen.getByText('★25 / ★100')).toBeInTheDocument()
    // 60 earned − 25 pledged
    expect(screen.getByText('35')).toBeInTheDocument()
  })

  it('offers only what the bank can cover', () => {
    seed([{ id: 'g1', title: 'Trampoline', icon: '🤸', cost: 100, createdAt: '2026-07-01T00:00:00.000Z' }])
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 7,
        completionHistory: {},
        streakAwardedDates: {},
        currentStreak: 0,
        longestStreak: 0,
        bonusByDate: {},
      }),
    )
    renderPage()

    expect(screen.getByRole('button', { name: /pledge 5 stars/i })).toBeInTheDocument()
    // 10/25/50 all clamp to the 7 available, collapsing to a single +★7.
    expect(screen.getByRole('button', { name: /pledge 7 stars/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge 10 stars/i })).not.toBeInTheDocument()
  })

  it('shows REACHED once the target is met', () => {
    seed([{ id: 'g1', title: 'Trampoline', icon: '🤸', cost: 20, createdAt: '2026-07-01T00:00:00.000Z' }])
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([
        { id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 20, date: '2026-07-02' },
      ]),
    )
    renderPage()

    expect(screen.getByText(/reached!/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /pledge/i })).not.toBeInTheDocument()
  })
```

Add `import userEvent from '@testing-library/user-event'` to that file.

- [ ] **Step 8: Run the tests**

Run: `npx vitest run src/features/goals`
Expected: PASS — 6 PledgeControl tests plus 7 GoalsPage tests.

- [ ] **Step 9: Commit**

```bash
git add src/features/goals
git commit -m "feat(goals): goal panel with progress rail, crew dots and pledging

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: Parent-mode goal editor

**Files:**
- Create: `src/features/goals/GoalEditorModal.tsx`
- Modify: `src/features/goals/GoalsPage.tsx`
- Test: `src/features/goals/GoalEditorModal.test.tsx`, `src/features/goals/GoalsPage.test.tsx`

- [ ] **Step 1: Write the failing editor test**

Create `src/features/goals/GoalEditorModal.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GoalEditorModal } from './GoalEditorModal'

describe('GoalEditorModal', () => {
  it('renders nothing when closed', () => {
    render(<GoalEditorModal open={false} onSave={vi.fn()} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('saves a new goal', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '250')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Trampoline', cost: 250 }))
  })

  it('refuses an empty title', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/give the goal a name/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('refuses a cost of zero', async () => {
    const onSave = vi.fn()
    render(<GoalEditorModal open onSave={onSave} onClose={vi.fn()} />)

    await userEvent.type(screen.getByLabelText(/title/i), 'Trampoline')
    await userEvent.clear(screen.getByLabelText(/star cost/i))
    await userEvent.type(screen.getByLabelText(/star cost/i), '0')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText(/cost at least 1 star/i)).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('pre-fills when editing an existing goal', () => {
    render(
      <GoalEditorModal
        open
        initial={{ id: 'g1', title: 'Zoo day', icon: '🦁', cost: 150, createdAt: '2026-07-01T00:00:00.000Z' }}
        onSave={vi.fn()}
        onClose={vi.fn()}
      />,
    )
    expect(screen.getByLabelText(/title/i)).toHaveValue('Zoo day')
    expect(screen.getByLabelText(/star cost/i)).toHaveValue(150)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/goals/GoalEditorModal.test.tsx`
Expected: FAIL — `Failed to resolve import "./GoalEditorModal"`.

- [ ] **Step 3: Write the editor**

Create `src/features/goals/GoalEditorModal.tsx`:

```tsx
import { useEffect, useRef, useState } from 'react'
import { CB, CBDialog, cbPanel } from '../../design-system'
import { GOAL_EMOJI_PALETTE } from '../../data/emojis'
import type { FamilyGoal } from '../../types'

const DEFAULT_COST = 100

export interface GoalEditorModalProps {
  open: boolean
  /** Omit for "new goal" mode. */
  initial?: FamilyGoal
  /** Receives everything but `id`/`createdAt`, which the page owns. */
  onSave: (input: { title: string; description?: string; icon: string; cost: number }) => void
  onClose: () => void
}

export function GoalEditorModal({ open, initial, onSave, onClose }: GoalEditorModalProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [icon, setIcon] = useState(GOAL_EMOJI_PALETTE[0])
  const [cost, setCost] = useState(DEFAULT_COST)
  const [error, setError] = useState<string | null>(null)
  const titleInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setTitle(initial?.title ?? '')
    setDescription(initial?.description ?? '')
    setIcon(initial?.icon ?? GOAL_EMOJI_PALETTE[0])
    setCost(initial?.cost ?? DEFAULT_COST)
    setError(null)
    titleInputRef.current?.focus()
  }, [open, initial])

  return (
    <CBDialog
      open={open}
      label={initial ? 'Edit family goal' : 'New family goal'}
      onClose={onClose}
      panelClassName="my-8 w-full max-w-md"
    >
      {(close) => (
        <div style={cbPanel({ padding: 24, background: CB.paperHi })}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const trimmed = title.trim()
              if (!trimmed) {
                setError('Give the goal a name.')
                return
              }
              if (!Number.isFinite(cost) || cost < 1) {
                setError('A goal must cost at least 1 star.')
                return
              }
              onSave({ title: trimmed, description: description.trim() || undefined, icon, cost })
              close()
            }}
          >
            <h2 className="font-display text-2xl uppercase">{initial ? 'EDIT GOAL' : 'NEW FAMILY GOAL'}</h2>

            <label htmlFor="goal-title" className="mt-4 block font-body text-sm font-bold">
              Title
            </label>
            <input
              id="goal-title"
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full border-[3px] border-cb-ink px-3 py-2 font-body"
            />

            <label htmlFor="goal-description" className="mt-3 block font-body text-sm font-bold">
              Description (optional)
            </label>
            <input
              id="goal-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full border-[3px] border-cb-ink px-3 py-2 font-body"
            />

            <label htmlFor="goal-cost" className="mt-3 block font-body text-sm font-bold">
              Star cost
            </label>
            <input
              id="goal-cost"
              type="number"
              min={1}
              value={cost}
              onChange={(e) => setCost(e.target.valueAsNumber)}
              className="mt-1 w-full border-[3px] border-cb-ink px-3 py-2 font-body"
            />

            <fieldset className="mt-3">
              <legend className="font-body text-sm font-bold">Icon</legend>
              <div className="mt-1 grid grid-cols-10 gap-1">
                {GOAL_EMOJI_PALETTE.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setIcon(e)}
                    aria-pressed={icon === e}
                    aria-label={`Icon ${e}`}
                    className={`flex h-8 w-8 items-center justify-center border-2 text-lg ${icon === e ? 'border-cb-ink bg-cb-yellow' : 'border-transparent'}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </fieldset>

            {error && <p className="mt-3 font-body text-sm font-bold text-cb-red">{error}</p>}

            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                className="cb-raise flex-1 border-[3.5px] border-cb-ink py-3 font-display text-lg tracking-wide"
                style={{ background: CB.green, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
              >
                SAVE GOAL
              </button>
              <button
                type="button"
                onClick={close}
                className="border-[3.5px] border-cb-ink px-5 py-3 font-display text-lg tracking-wide"
              >
                CANCEL
              </button>
            </div>
          </form>
        </div>
      )}
    </CBDialog>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/features/goals/GoalEditorModal.test.tsx`
Expected: PASS — 5 tests.

- [ ] **Step 5: Wire it into the page behind parent mode**

In `src/features/goals/GoalsPage.tsx`, add:

```tsx
import { useState } from 'react'
import { useAppSettings } from '../../contexts/AppSettingsContext'
import { newId } from '../../lib/id'
import { GoalEditorModal } from './GoalEditorModal'
import type { FamilyGoal } from '../../types'
```

Add to the hooks (merging `saveGoal` into the existing `useStarLedger()` destructure):

```tsx
  const { parentMode } = useAppSettings()
  const [editorOpen, setEditorOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<FamilyGoal | undefined>(undefined)
```

Add a "NEW GOAL" button inside the header's left-hand `<div>`, directly after the `<h1>`:

```tsx
          {parentMode && (
            <button
              type="button"
              onClick={() => {
                setEditTarget(undefined)
                setEditorOpen(true)
              }}
              className="cb-raise mt-3 border-[3.5px] border-cb-ink px-4 py-2 font-display text-lg tracking-wide"
              style={{ background: CB.green, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
            >
              + NEW GOAL
            </button>
          )}
```

And render the modal as the last child of the page's outer `<div>`:

```tsx
      <GoalEditorModal
        open={editorOpen}
        initial={editTarget}
        onClose={() => setEditorOpen(false)}
        onSave={(input) =>
          saveGoal({
            ...input,
            id: editTarget?.id ?? newId('goal'),
            createdAt: editTarget?.createdAt ?? new Date().toISOString(),
            redeemedAt: editTarget?.redeemedAt,
          })
        }
      />
```

- [ ] **Step 6: Add the parent-mode gating tests**

Append to `describe('GoalsPage', ...)` in `src/features/goals/GoalsPage.test.tsx`:

```tsx
  it('hides the new-goal button outside parent mode', () => {
    seed()
    renderPage()
    expect(screen.queryByRole('button', { name: /new goal/i })).not.toBeInTheDocument()
  })

  it('a parent can create a goal', async () => {
    seed()
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /new goal/i }))
    await userEvent.type(screen.getByLabelText(/title/i), 'Zoo day')
    await userEvent.click(screen.getByRole('button', { name: /save goal/i }))

    expect(screen.getByText('Zoo day')).toBeInTheDocument()
  })
```

To reach parent mode, add the harness this file needs — replace its `renderPage` with the
pattern `FamilyHqPage.test.tsx` already uses:

```tsx
let settingsApi: ReturnType<typeof useAppSettings>
function Harness() {
  settingsApi = useAppSettings()
  return <GoalsPage />
}

const renderPage = () =>
  render(
    <AppProviders>
      <Harness />
    </AppProviders>,
  )

function enterParentMode() {
  act(() => {
    settingsApi.enterParentMode('0000')
  })
}
```

and add the imports `import { act } from '@testing-library/react'` and
`import { useAppSettings } from '../../contexts/AppSettingsContext'`.

- [ ] **Step 7: Run the tests**

Run: `npx vitest run src/features/goals`
Expected: PASS — all goals tests, now 20 across three files.

- [ ] **Step 8: Commit**

```bash
git add src/features/goals
git commit -m "feat(goals): parent-mode goal editor

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: Redeem and delete controls

**Files:**
- Modify: `src/features/goals/GoalPanel.tsx`
- Modify: `src/features/goals/GoalsPage.tsx`
- Test: `src/features/goals/GoalsPage.test.tsx`

- [ ] **Step 1: Write the failing tests**

Append to `describe('GoalsPage', ...)` in `src/features/goals/GoalsPage.test.tsx`:

```tsx
  const REACHED_GOAL: FamilyGoal = {
    id: 'g1',
    title: 'Trampoline',
    icon: '🤸',
    cost: 20,
    createdAt: '2026-07-01T00:00:00.000Z',
  }
  const REACHED_PLEDGE = [
    { id: 's1', kind: 'PLEDGE', refId: 'g1', childId: 'leo', cost: 20, date: '2026-07-02' },
  ]

  it('hides the redeem control outside parent mode', () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    expect(screen.queryByRole('button', { name: /we did it/i })).not.toBeInTheDocument()
  })

  it('a parent redeeming a reached goal moves it to the trophy shelf', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()

    await userEvent.click(screen.getByRole('button', { name: /we did it/i }))

    expect(screen.getByText(/trophy shelf/i)).toBeInTheDocument()
    expect(screen.getByText(/ask a grown-up to set a family goal/i)).toBeInTheDocument()
  })

  it('a parent deleting a goal refunds its pledges', async () => {
    seed([REACHED_GOAL])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    localStorage.setItem(
      'st_star_stats',
      JSON.stringify({
        totalStarsEarned: 100,
        completionHistory: {},
        streakAwardedDates: {},
        currentStreak: 0,
        longestStreak: 0,
        bonusByDate: {},
      }),
    )
    renderPage()
    enterParentMode()

    // 100 earned − 20 pledged
    expect(screen.getByText('80')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /delete goal/i }))
    await userEvent.click(screen.getByRole('button', { name: /yes, delete/i }))

    expect(screen.getByText('100')).toBeInTheDocument()
    expect(screen.queryByText('Trampoline')).not.toBeInTheDocument()
  })

  it('a redeemed goal offers no delete control', () => {
    seed([{ ...REACHED_GOAL, redeemedAt: '2026-07-10T00:00:00.000Z' }])
    localStorage.setItem('st_star_spends', JSON.stringify(REACHED_PLEDGE))
    renderPage()
    enterParentMode()
    expect(screen.queryByRole('button', { name: /delete goal/i })).not.toBeInTheDocument()
  })
```

Add `FamilyGoal` to that file's type import if it isn't there already.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/features/goals/GoalsPage.test.tsx`
Expected: FAIL — no `we did it` button found.

- [ ] **Step 3: Add the controls to GoalPanel**

In `src/features/goals/GoalPanel.tsx`, add `useState` to the React import:

```tsx
import { useState } from 'react'
```

Extend the props:

```tsx
export interface GoalPanelProps {
  goal: FamilyGoal
  pledges: Pledge[]
  crew: Child[]
  available: number
  /** Parent mode unlocks redeem + delete. */
  parentMode: boolean
  onPledge: (childId: string, stars: number) => void
  onRedeem: () => void
  onDelete: () => void
}
```

and the signature:

```tsx
export function GoalPanel({ goal, pledges, crew, available, parentMode, onPledge, onRedeem, onDelete }: GoalPanelProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
```

Then replace the closing `reached ? ... : ...` block with:

```tsx
        {reached ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="font-display text-xl tracking-wide text-cb-green">✓ REACHED!</div>
            {parentMode && (
              <button
                type="button"
                onClick={onRedeem}
                className="cb-raise border-[3.5px] border-cb-ink px-3 py-2 font-display text-base tracking-wide"
                style={{ background: CB.green, color: CB.paperHi, boxShadow: `3px 3px 0 0 ${CB.ink}` }}
              >
                WE DID IT!
              </button>
            )}
          </div>
        ) : (
          <PledgeControl options={pledgeOptions(available, remaining)} crew={crew} onPledge={onPledge} />
        )}

        {parentMode &&
          (confirmingDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-body text-xs font-bold text-cb-mute">
                Deleting gives ★{pledged} back to the bank.
              </span>
              <button
                type="button"
                onClick={onDelete}
                className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
                style={{ background: CB.red, color: CB.paperHi }}
              >
                YES, DELETE
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="border-[3px] border-cb-ink px-3 py-1.5 font-display text-sm tracking-wide"
              >
                KEEP IT
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="self-start font-body text-xs font-bold text-cb-mute underline"
            >
              Delete goal
            </button>
          ))}
```

> **Note:** `GoalPanel` only ever renders open goals, so it needs no redeemed branch — the
> trophy shelf in `GoalsPage` handles those, and that is why no delete control can reach a
> redeemed goal.

- [ ] **Step 4: Pass the new props from GoalsPage**

In `src/features/goals/GoalsPage.tsx`, merge `deleteGoal` and `redeemGoal` into the existing
`useStarLedger()` destructure, then extend the `<GoalPanel>` usage:

```tsx
            <GoalPanel
              key={goal.id}
              goal={goal}
              pledges={pledges}
              crew={crew}
              available={stars.available}
              parentMode={parentMode}
              onPledge={(childId, amount) => {
                CBSound.play('coin')
                addPledge(goal.id, childId, amount)
              }}
              onRedeem={() => redeemGoal(goal.id)}
              onDelete={() => deleteGoal(goal.id)}
            />
```

- [ ] **Step 5: Run the tests**

Run: `npx vitest run src/features/goals`
Expected: PASS — 24 tests across four files.

- [ ] **Step 6: Commit**

```bash
git add src/features/goals
git commit -m "feat(goals): parent-mode redeem and cascade-refund delete controls

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

# Stage 3 — Purchase history

---

### Task 13: PurchaseHistory

**Files:**
- Create: `src/features/goals/PurchaseHistory.tsx`
- Modify: `src/features/goals/GoalsPage.tsx`
- Test: `src/features/goals/PurchaseHistory.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/features/goals/PurchaseHistory.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PurchaseHistory } from './PurchaseHistory'
import type { StarSpend } from '../../types'

const purchase = (over: Partial<StarSpend> = {}): StarSpend => ({
  id: 's1',
  kind: 'PURCHASE',
  refId: 'movie',
  cost: 60,
  date: '2026-07-01',
  ...over,
})

describe('PurchaseHistory', () => {
  it('says nothing has been redeemed yet when empty', () => {
    render(<PurchaseHistory purchases={[]} />)
    expect(screen.getByText(/nothing redeemed yet/i)).toBeInTheDocument()
  })

  it('resolves the reward title and icon from the catalog', () => {
    render(<PurchaseHistory purchases={[purchase({ refId: 'movie' })]} />)
    expect(screen.getByText('Movie night pick')).toBeInTheDocument()
  })

  it('lists newest first', () => {
    const rows = [
      purchase({ id: 'a', refId: 'screen15', cost: 25, date: '2026-07-01' }),
      purchase({ id: 'b', refId: 'toy', cost: 200, date: '2026-07-20' }),
    ]
    render(<PurchaseHistory purchases={rows} />)
    const titles = screen.getAllByRole('listitem').map((li) => li.textContent ?? '')
    expect(titles[0]).toContain('New toy')
    expect(titles[1]).toContain('15 min screen time')
  })

  it('renders an unknown reward id as earlier spending', () => {
    render(<PurchaseHistory purchases={[purchase({ refId: 'legacy', cost: 15 })]} />)
    expect(screen.getByText(/earlier spending/i)).toBeInTheDocument()
  })

  it('totals what has been spent on rewards', () => {
    const rows = [purchase({ id: 'a', cost: 60 }), purchase({ id: 'b', refId: 'toy', cost: 200 })]
    render(<PurchaseHistory purchases={rows} />)
    expect(screen.getByText(/★260 spent on rewards/i)).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/features/goals/PurchaseHistory.test.tsx`
Expected: FAIL — `Failed to resolve import "./PurchaseHistory"`.

- [ ] **Step 3: Write the component**

Create `src/features/goals/PurchaseHistory.tsx`:

```tsx
import { CB, CBCaption, cbPanel } from '../../design-system'
import { CB_REWARDS } from '../shop/rewards'
import { sumSpends } from '../../lib/ledger'
import type { StarSpend } from '../../types'

/**
 * A spend's display identity. Unknown ids (the migration's `legacy` reconciliation row, or
 * a reward retired from the catalog) degrade to a neutral label rather than blanking out.
 */
function labelFor(refId: string): { icon: string; title: string } {
  const reward = CB_REWARDS.find((r) => r.id === refId)
  return reward ? { icon: reward.icon, title: reward.title } : { icon: '📜', title: 'Earlier spending' }
}

export interface PurchaseHistoryProps {
  /** PURCHASE-kind spends, oldest first (the ledger's natural order). */
  purchases: StarSpend[]
}

export function PurchaseHistory({ purchases }: PurchaseHistoryProps) {
  const newestFirst = [...purchases].reverse()

  return (
    <section className="mt-9">
      <div className="mb-4 flex items-center gap-4">
        <CBCaption color={CB.blue} rot={-2}>
          REDEEMED SO FAR
        </CBCaption>
        <div className="h-1 flex-1 bg-cb-ink" />
      </div>

      {newestFirst.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-4" style={cbPanel({ background: CB.paperHi })}>
          <span className="text-2xl">🛒</span>
          <span className="font-body text-sm font-bold text-cb-mute">
            Nothing redeemed yet — spend some stars in the Star Shop!
          </span>
        </div>
      ) : (
        <div style={cbPanel({ background: CB.paperHi })}>
          <ul>
            {newestFirst.map((spend) => {
              const { icon, title } = labelFor(spend.refId)
              return (
                <li key={spend.id} className="flex items-center gap-3 border-b-[3px] border-cb-ink px-4 py-3 last:border-b-0">
                  <span className="text-2xl">{icon}</span>
                  <span className="flex-1 font-display text-lg uppercase leading-none text-cb-ink">{title}</span>
                  <span className="font-body text-xs font-bold text-cb-mute">{spend.date}</span>
                  <span className="font-display text-lg text-cb-red">★{spend.cost}</span>
                </li>
              )
            })}
          </ul>
          <div className="border-t-[3.5px] border-cb-ink px-4 py-3 text-right font-display text-lg tracking-wide text-cb-ink">
            ★{sumSpends(purchases)} SPENT ON REWARDS
          </div>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/features/goals/PurchaseHistory.test.tsx`
Expected: PASS — 5 tests.

- [ ] **Step 5: Render it on the Goals page**

In `src/features/goals/GoalsPage.tsx`, add the import:

```tsx
import { PurchaseHistory } from './PurchaseHistory'
```

merge `purchases` into the existing `useStarLedger()` destructure, and add the component
directly above the `<GoalEditorModal>`:

```tsx
      <PurchaseHistory purchases={purchases} />
```

- [ ] **Step 6: Assert it appears on the page**

Append to `describe('GoalsPage', ...)` in `src/features/goals/GoalsPage.test.tsx`:

```tsx
  it('shows shop redemptions in history', () => {
    seed()
    localStorage.setItem(
      'st_star_spends',
      JSON.stringify([{ id: 's1', kind: 'PURCHASE', refId: 'movie', cost: 60, date: '2026-07-01' }]),
    )
    renderPage()
    expect(screen.getByText(/redeemed so far/i)).toBeInTheDocument()
    expect(screen.getByText('Movie night pick')).toBeInTheDocument()
  })
```

- [ ] **Step 7: Run the tests**

Run: `npx vitest run src/features/goals`
Expected: PASS — 30 tests across five files.

- [ ] **Step 8: Commit**

```bash
git add src/features/goals
git commit -m "feat(goals): purchase history on the Goals page

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 14: Docs and final verification

**Files:**
- Modify: `CONTEXT.md`
- Modify: `docs/PRD.md`

- [ ] **Step 1: Update the glossary**

In `CONTEXT.md`, under `## Glossary`, replace the existing star-bank line:

```markdown
- **Star bank / available stars** — spendable balance = lifetime earned − lifetime spent.
```

with:

```markdown
- **Star bank / available stars** — spendable balance = lifetime earned − lifetime spent,
  where spent is derived by summing the star-spend list (never a stored counter).
- **Star spend** — one append-only record of stars leaving the bank. Three kinds:
  `PURCHASE` (Star Shop), `PLEDGE` (into a family goal), `CARE` (creature feed/clean/train).
  One list, so a new spend kind can't be left out of the total.
- **Family goal** — a big shared prize the family saves toward. Several can run at once.
  Status derives from `redeemedAt` plus the pledge total: ACTIVE → REACHED → REDEEMED.
- **Pledge** — a hero moving stars from the shared bank into a family goal. Attributed to
  that child, so each goal shows who contributed what.
- **Goals** — the always-on nav surface holding family goals, the trophy shelf of redeemed
  goals, and the purchase history.
```

- [ ] **Step 2: Add the user stories**

In `docs/PRD.md`, under `## User stories`, add after the Star Shop line:

```markdown
- As a **family**, we pool stars into shared goals — several at once — and see who
  contributed what; a parent confirms the real-world reward once we've saved enough.
- As a **family**, we can see everything we've redeemed from the Star Shop and what it cost.
```

- [ ] **Step 3: Run every required check**

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

Expected: all four exit 0.

- [ ] **Step 4: Verify the whole flow in the browser**

Start `npm run dev`, then:

1. Go to `/goals` — the empty state invites a grown-up.
2. Unlock parent mode (PIN `0000` on a fresh install), tap **+ NEW GOAL**, create
   "Trampoline" at ★50.
3. Earn stars on `/quests`, return to `/goals`, pledge as two different heroes — the crew
   dots show each contribution and the bank drops.
4. Pledge up to ★50 — the panel flips to **✓ REACHED!** and the pledge buttons disappear.
5. In parent mode, tap **WE DID IT!** — it moves to the trophy shelf and the empty state
   returns.
6. Buy something on `/shop`, return to `/goals` — it appears under **REDEEMED SO FAR**.
7. Feed the creature on `/creature` — confirm the star bank drops (the Stage 1 regression).

- [ ] **Step 5: Commit**

```bash
git add CONTEXT.md docs/PRD.md
git commit -m "docs(goals): glossary and user stories for goals + spend ledger

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

- [ ] **Step 6: Record verification and open the PR**

Write the check output to `.agent-loop/runs/<run-id>/verification.md`, then follow
`.agent-loop/` policy: classify risk (this touches the star economy — treat as **high
risk**, so the `deep-review` panel applies), run a fresh-context review, and open the PR
against `main` linking the Linear issue.

---

## Notes for the reviewer

Three things in this change are worth deliberate attention:

1. **The bank total must not move across the upgrade.** Task 6 step 2 is the manual proof.
   If `st_star_spends` already exists, no migration runs — the reconciliation row only ever
   appears on a pre-ledger install.
2. **`canAfford` never writes.** If any caller treats it like the old `spendStars` and skips
   the matching `ledger.add*` call, that spend is free and silent. Grep for `canAfford` and
   check each site has a paired ledger write.
3. **Ordering is deliberately progress-independent.** `partitionGoals` sorts on status and
   `createdAt` only. A goal reordering itself as stars land would be a bug, not a feature.
