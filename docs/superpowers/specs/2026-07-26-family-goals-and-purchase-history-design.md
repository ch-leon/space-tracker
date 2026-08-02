# Family Goals & Purchase History — Design Spec

**Status:** Approved by Leon (2026-07-26)
**Feature:** A shared family goal kids pool stars into, plus a visible record of what the
family has redeemed from the Star Shop
**Builds on:** `2026-07-01-foundation-design.md` (the star economy and the "derived, never
stored" balance rule)

## Problem

Two gaps, both about making the star economy legible.

**Family goals.** Stars are already a single communal pool — `useStars` keeps one
`totalStarsEarned` / `totalStarsSpent` pair for the whole family, and there are no
per-child balances. So "pooling" already happens by default. What's missing is a *target*:
a big shared prize with visible progress, and enough protection that a stream of 25★
screen-time treats doesn't quietly eat six weeks of saving. Today the only thing to do
with stars is spend them immediately on the fixed catalog.

**Purchase history.** Purchases *are* already recorded — `ShopPage` writes
`{id, rewardId, cost, date}` into `st_purchases` — but nothing ever reads them back except
the per-card "redeemed 3×" counter. There is no screen answering "what have we actually
got out of this?", which is both the payoff for kids and the audit trail for a parent.

## Scope

**In:**
- **Multiple concurrent family goals**, each with title, icon, cost, optional description.
  A family can save toward a trampoline and a zoo day at once.
- Kids **pledge** stars into a goal from the shared bank. Pledged stars leave the spendable
  balance immediately, so goals compete both with treats and with each other.
- Per-hero **contribution breakdown** on each goal panel — who has put in what.
- Goal lifecycle: `ACTIVE` → `REACHED` (celebration, stays put) → `REDEEMED` (a parent
  confirms the real-world reward happened, which archives it).
- A **purchase history** view: reverse-chronological family log of shop redemptions.
- A new always-on `⭐ Goals` nav entry holding both surfaces.
- Refactor spending to be **fully derived**, removing the existing dual-source drift risk
  (see "Ledger" below).

**Out (deferred, not designed out):**
- Per-child purchase attribution. Explicitly decided against: pledging is a
  *contribution* (you want credit for giving), purchasing is *consumption* from a shared
  pot (no need to police it). See "Attribution asymmetry".
- Recurring or auto-funded goals (a % of every star routed automatically).
- Parent-authored reward catalog changes — the catalog stays static in code per the PRD.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Goal mechanic | Kids **pledge** stars in | Reuses the spend ledger — a pledge is a spend earmarked to a goal. Gives kids a real ownership moment; makes the goal compete with treats. |
| Reaching the target | Celebrate, **parent marks redeemed** | Real-world rewards don't happen the same second the last star lands. Separates "saved up" from "actually got it". |
| Purchase attribution | **None** — family-level log | Pooled money; the interesting question is what the family got, not who consumed it. |
| Placement | **New `⭐ Goals` nav entry** | Room to grow (history, past goals) without loading more onto the Shop page. |
| Ledger | **Spending fully derived** | Honours the "derived, never stored" invariant; kills existing drift; makes refunds a delete. |
| Concurrent goals | **Multiple** | Different kids want different things; a family can reasonably save toward more than one prize. Choosing where to put your stars is itself the interesting decision. |
| Pledge confirmation | Two-step, hero face commits | Mirrors the shop's existing two-tap guard and captures `childId` in the same gesture — no extra friction. |

## Domain model

Added to `src/types.ts`:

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

export type GoalStatus = 'ACTIVE' | 'REACHED' | 'REDEEMED'

export type SpendKind = 'PURCHASE' | 'PLEDGE' | 'CARE'

/**
 * Append-only. Every way a star leaves the bank, in one list — so `totalSpent` is the sum
 * of a single collection and a future spend kind cannot be left out of it.
 */
export interface StarSpend {
  id: string
  kind: SpendKind
  /** PURCHASE → `rewardId` · PLEDGE → `goalId` · CARE → `CareAction`. */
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

The old `Purchase` interface is **removed** — a purchase is now a `PURCHASE`-kind spend.

### Why one list, not three

Planning caught a bug in an earlier draft of this spec: creature care already spends stars
via `useStars().spendStars` ([`CreaturePage.tsx`](../../../src/features/creature/CreaturePage.tsx)
— feed 2★, clean 2★, train 3★), and a purchases-plus-pledges model silently omitted it. As
written, care would have become free and the bank would have over-reported by every star
ever spent on the creature.

Parallel per-kind lists make `totalSpent` an N-term sum that every new spend kind must
remember to join. One list with a `kind` discriminator makes that class of bug structurally
impossible: adding a kind cannot change the sum's shape. Purchases, pledges, and care are
filtered views over the same collection.

**Status is derived, never stored**, matching the star-balance rule:

- `redeemedAt` set → `REDEEMED`
- else `pledged >= cost` → `REACHED`
- else → `ACTIVE`

Only `redeemedAt` is persisted. There is no status column to fall out of sync with the
pledge total.

## Pure logic — `src/lib/goals.ts`

TDD'd per CLAUDE.md. No React, no storage.

```ts
export const PLEDGE_STEPS: readonly number[] = [5, 10, 25, 50]

/** Total stars pledged to one goal. */
export function pledgedFor(pledges: Pledge[], goalId: string): number

/** Derived progress + status for a goal. */
export function goalProgress(
  goal: FamilyGoal,
  pledges: Pledge[],
): { pledged: number; remaining: number; pct: number; status: GoalStatus }

/** childId -> stars pledged, for the crew contribution dots. */
export function contributionsByChild(pledges: Pledge[], goalId: string): Record<string, number>

/** The amount a pledge tap actually commits: min(step, available, remaining). */
export function clampPledge(step: number, available: number, remaining: number): number

/**
 * Splits goals into the display groups the page renders, applying the ordering rules:
 * open = REACHED first, then ACTIVE by createdAt ascending; redeemed newest first.
 */
export function partitionGoals(
  goals: FamilyGoal[],
  pledges: Pledge[],
): { open: FamilyGoal[]; redeemed: FamilyGoal[] }
```

`goalProgress` reuses `progressPercent` from `lib/stars.ts` rather than reimplementing the
percentage clamp. `clampPledge` is the single place over-funding and overdraw are
prevented, so the UI cannot get it wrong independently.

## Ledger — `StarLedgerContext`

New context under `src/contexts/StarLedgerContext.tsx`, owning the append-only spend list
plus the goals themselves.

```ts
interface StarLedgerValue {
  goals: FamilyGoal[]
  /** Every spend, newest last. Filtered views below. */
  spends: StarSpend[]
  pledges: Pledge[]
  purchases: StarSpend[]
  /** Derived: sum(spends.cost). One list, one sum. Never stored. */
  totalSpent: number
  /**
   * Goals not yet redeemed, display-ordered (see "Ordering"). "Open" not "active"
   * deliberately — an open goal's derived status may be `ACTIVE` or `REACHED`.
   */
  openGoals: FamilyGoal[]
  /** Redeemed goals, newest first — the trophy shelf. */
  redeemedGoals: FamilyGoal[]
  addPurchase: (rewardId: string, cost: number) => void
  addPledge: (goalId: string, childId: string, stars: number) => void
  /** Creature feed/clean/train. Keeps care inside the one ledger. */
  addCareSpend: (action: CareAction, cost: number) => void
  /** Parent-mode refund — removes the pledge, returning its stars to the bank. */
  removePledge: (id: string) => void
  /** Upsert by id. */
  saveGoal: (goal: FamilyGoal) => void
  /** Cascades: drops the goal's pledges, refunding them. Refuses on redeemed goals. */
  deleteGoal: (id: string) => void
  redeemGoal: (id: string) => void
}
```

Persisted keys: `st_star_spends` (new — all three kinds) and `st_family_goals`. The legacy
`st_purchases` key is read once by the migration and then left alone as an untouched
backup, rather than rewritten in place.

Provider nests inside `FamilyProvider`, wrapping `AppSettingsProvider`. Because nine test
files and `App.tsx` all build the same provider tree, the composition moves into a single
`src/contexts/AppProviders.tsx` used by both — so the tree is declared once and adding a
future provider is a one-line change instead of a ten-file sweep.

### Why this refactor is in scope

`ShopPage` currently records a purchase in `st_purchases` **and** separately increments
`totalStarsSpent` inside `st_star_stats` — two independent stores for the same fact, free
to drift. `useStars` already annotates this as an interim local ledger. Meanwhile CLAUDE.md
states star balances are derived, never stored, and `totalStarsSpent` is a stored counter.

Pledges are spends too, and parent-mode refunds must subtract cleanly — exactly the
arithmetic that drifts when a counter is hand-maintained. And `/goals` needs to read
purchases, which are currently trapped in `ShopPage`'s local `usePersistentState`. So
purchases had to move into a context regardless; making spend derived at the same time is
a small addition that removes a whole class of bug.

### Changes to `useStars`

- `totalStarsSpent` is removed from the persisted `StarStats` shape.
- `available` becomes `availableStars(stats.totalStarsEarned, ledger.totalSpent)`.
- `spendStars(cost)` becomes an affordability guard only — it no longer mutates state — and
  is **renamed `canAfford`**, so a caller that was not rewired becomes a typecheck error
  rather than a silent free spend. **Every existing caller must be rewired:**
  - `ShopPage` → `ledger.addPurchase(reward.id, reward.cost)`
  - `CreaturePage` → `ledger.addCareSpend(action, cost)`

  These are the only two callers; a grep for `spendStars` must come back empty of
  unconverted sites (comments aside) before this stage is done.

Earning logic (streaks, bonus stars, day stats) is untouched. This shrinks `useStars`
rather than growing it.

### One-time migration

Two things must carry across, and the migration runs once during `StarLedgerProvider`
initialisation — before `useStars` stops reading the legacy counter.

1. **Existing purchases** in `st_purchases` (old shape `{id, rewardId, cost, date}`) become
   `PURCHASE` spends: `{ id, kind: 'PURCHASE', refId: rewardId, cost, date }`.
2. **Unaccounted spend.** `st_star_stats.totalStarsSpent` may exceed
   `sum(st_purchases.cost)` — historical creature care, which was never given a row of its
   own. Dropping the difference would hand those stars back. So if an excess exists, write a
   single reconciliation row:
   `{ id: 'spend_legacy', kind: 'PURCHASE', refId: 'legacy', cost: excess, date: todayIso() }`.

**The reader must stay pure — no flag, no `newId()`.** An earlier draft of this spec called
for an `st_ledger_migrated` flag written from the initializer "to make idempotency explicit."
That was actively wrong: React StrictMode double-invokes `useState` initializers, so the
second invocation observed the flag the first had just written, returned `[]`, and discarded
the migration — silently refunding every star the family had ever spent. The reconciliation
id is fixed rather than random for the same reason: both invocations must agree.

**Read the two legacy keys independently.** Sharing one `try` means an unreadable
`st_purchases` also discards a perfectly good `totalStarsSpent`, persisting an empty ledger
and handing the family back every star they ever spent. Losing itemised history is
recoverable; inventing currency is not.

Idempotency needs no flag. `usePersistentState` only calls the initializer when the key is
absent and persists the result immediately, so a migrated install never re-enters. The bank
total is preserved exactly. `PurchaseHistory` renders the unknown `refId` `'legacy'` as a
neutral "Earlier spending" row rather than failing to find it in `CB_REWARDS`.

**Testing note:** anything doing first-load work in a `useState` initializer must be tested
inside `<StrictMode>`. `renderHook` does not wrap in it, so a plain test passes while the
real app is broken — which is exactly what happened here.

## UI — `src/features/goals/`

Nav: `GOALS_NAV = { id: 'goals', label: 'Goals', icon: '⭐', path: '/goals' }` added to
`navItems.ts`; `'goals'` joins the `NavItem['id']` union. Slotted before `SHOP_NAV` in
`Shell`'s `navItems`, so it reads Quests → … → Goals → Shop → Family. Route registered in
`App.tsx`. Always on — not gated by the mini-app toggle, same as Shop and Family.

| File | Responsibility |
|---|---|
| `GoalsPage.tsx` | Orchestration: star-bank header, open-goal list or empty state, trophy shelf, then history. Reads `useStars` + `useStarLedger`. |
| `GoalPanel.tsx` | One goal: icon, title, `CBBurst` cost stamp, progress rail, crew contribution dots, `REACHED!` state. |
| `PledgeControl.tsx` | Two-step pledge for its goal: tap `+★10` arms → hero faces appear → tap a face commits. |
| `GoalEditorModal.tsx` | Parent-mode only. Title, icon, cost, description. Follows `HeroEditorModal`. |
| `PurchaseHistory.tsx` | Reverse-chronological log grouped by date, joined to `CB_REWARDS`, total-spent footer. |

**Layout.** Open goals render as a responsive grid of panels — one column on phone, two from
`sm`, matching the shop's `grid-cols-1 sm:grid-cols-2` rhythm. Each panel carries its own
`PledgeControl`, so there is no goal picker: you pledge to the goal you are looking at.

**Ordering.** `REACHED` goals first so a finished goal can't scroll out of sight while it
waits on a parent, then `ACTIVE` by `createdAt` ascending. Stable and predictable — a goal
never reorders because someone pledged to it. Redeemed goals sit in a separate "TROPHY
SHELF" strip below, newest first.

**Header.** The page header shows the star bank (`available`) alongside total pledged across
all open goals, so the trade-off is visible in one glance: what you could spend now versus
what the family has already committed.

**Empty state:** no open goals → a panel inviting a parent to set one ("ASK A GROWN-UP TO SET
A FAMILY GOAL"), with the editor button visible only in parent mode.

**No hard cap** on concurrent goals. Creation is parent-mode-only, which is the natural
limit, and the grid degrades gracefully. If a family really does open eight goals, the
consequence is a longer page, not a broken one.

**Design-system compliance:** everything through `cbPanel`, `CBDots`, `CBBurst`,
`CBCaption`, `CBCrewDot`. Per-goal rotation from `hashStr(goal.id)` — deterministic, never
random. No ad-hoc hex; colours from the `CB` palette only. `prefers-reduced-motion`
honoured. The progress rail follows the existing Quests rocket-rail idiom rather than
inventing a second progress language.

## Data flow

**Pledging.** `PledgeControl` → `ledger.addPledge(goalId, childId, stars)` → the pledges
list grows → `totalSpent` recomputes → `available` drops → `goalProgress` recomputes. One
write; everything visible is derived from it.

**Reaching.** When `pledged >= cost`, status derives to `REACHED`: a `CBBurst` stamp lands
and the pledge controls are replaced by the reached state. No write happens at this moment —
it is purely a function of the pledge total. The completing pledge plays `tada` rather than
the ordinary `coin`, so the milestone sounds different from the taps that led to it.

**Redeeming.** Parent mode → "WE DID IT" → **a second confirming tap** → `redeemedAt`
stamped → `partitionGoals` moves it out of the open list and onto the trophy shelf. Its
pledges stay in the ledger, so `totalSpent` is unaffected — the stars were genuinely spent.

The two-step confirm is not optional. Redeeming is the **only unrecoverable action in the
feature**: a redeemed goal cannot be edited, deleted or un-redeemed, so a single mis-tap on a
touch surface is recoverable only by hand-editing storage. Deleting a goal — which merely
refunds — already required a confirm, so without this the confirmation gradient was inverted.
Arming one confirm cancels the other; "refund everything" and "burn everything" must never be
on screen together.

**Purchasing.** `ShopPage` → `ledger.addPurchase` → the row appears in Goals history. The
Shop's own "redeemed N×" per-card counter now reads from the ledger too, so there is one
source for it.

## Guards and edge cases

- **Pledge amount** is always `clampPledge(step, available, remaining)` — cannot overdraw
  the bank or over-fund the goal. Steps that clamp to 0 are **omitted**, not rendered
  disabled: a disabled `+★0` fights the collapsed-steps rule below, and when every step
  clamps to 0 the control falls through to the no-stars state anyway.
- **No stars** → the pledge buttons are replaced by "NO STARS YET" rather than silently
  failing.
- **Goal cost** must be a whole number ≥ 1. Stars are integral everywhere else in the
  economy, so a fractional cost would write a fractional spend into the ledger and offer a
  child "Pledge 2.5 stars".
- **Arm timeout:** an armed pledge cancels itself after 3s, matching the shop's confirm.
- **Cost must be > 0** — the editor blocks save otherwise.
- **Reached or redeemed goals reject pledges** — no top-ups after the target. This falls out
  of `clampPledge` (remaining is 0), so it needs no separate branch.
- **Goals share one bank.** `available` is family-wide, so pledging to one goal reduces what
  is available for every other. This is the intended tension, not a bug — but it means
  `clampPledge` must read live `available` **at commit time**, never a value captured when the
  pledge was armed. Each panel owns its own armed state, so arming `+★25` on two goals with
  only ★30 banked and then committing both otherwise pledges ★50: `availableStars` floors at
  0, so the overdraft is silently absorbed and the missing stars are conjured into goal
  progress. Rendering the clamped options is not sufficient — the hero-tap handler must
  re-clamp. If the bank empties entirely while armed, the prompt is withdrawn rather than
  left offering a pledge that cannot be honoured.
- **Deleting a non-redeemed goal** (parent mode) refunds every pledge to the bank and warns
  first. It is the destructive path and is gated accordingly.
- **Redeemed goals cannot be deleted.** History is immutable; refunding stars for a reward
  that was actually delivered would corrupt the bank.
- **Collapsed pledge steps:** `PLEDGE_STEPS` entries that clamp to the same amount render
  once. With 3★ remaining, the panel shows a single `+★3` rather than four buttons that all
  commit 3.
- **Removed hero:** their pledges are *retained*. The ledger is append-only historical
  truth — deleting the rows would silently refund stars and drag the goal backwards, which
  is worse than a missing face. An unknown `childId` renders a neutral dot.
  `FamilyContext.removeChild` is therefore **not** extended to prune pledges.
- **Corrupt or unavailable localStorage** → empty lists, per existing `usePersistentState`
  behaviour. A goal with no pledges reads as 0%, not an error.

## Testing

**TDD `src/lib/goals.ts` first** — progress and status derivation at every boundary
(0, partial, exactly cost, over cost, redeemed), `clampPledge` against each of the three
limits, `contributionsByChild` with multiple heroes and with an unknown `childId`, and
`partitionGoals` ordering (REACHED above ACTIVE, `createdAt` tiebreak, redeemed newest
first, empty input).

**Ledger invariants:**
- `available === totalStarsEarned − sum(spends)` after any interleaving of purchases,
  pledges, and creature care.
- **Care still costs stars:** a feed/clean/train writes a `CARE` spend and reduces
  `available`. This is the regression guard for the bug that motivated the one-list model.
- **Refund symmetry:** `addPledge` then `removePledge` returns `available` to its starting
  value exactly.
- **Cascade:** `deleteGoal` refunds precisely that goal's pledges and leaves others alone.
- **Migration:** legacy stats with orphaned spend produce a reconciliation purchase and an
  unchanged bank total.

**Multiple-goal cases:**
- Pledges are isolated per goal — pledging to A never moves B's progress.
- Pledging to A reduces the amount pledgeable to B, drawn from the same bank.
- Ordering holds: `REACHED` above `ACTIVE`, `ACTIVE` by `createdAt`, and a pledge does not
  reorder the list.
- `deleteGoal` refunds only its own pledges and leaves sibling goals untouched.
- With two goals and stars for only one, the second's steps clamp down rather than allowing
  an overdraw.

**Behaviour through public interfaces** (no internals): two-tap pledge commits and
attributes to the tapped hero; over-pledge is blocked; a redeemed goal offers no delete
control; the editor, redeem, and delete controls are absent outside parent mode; history
renders newest-first and resolves reward titles; an unknown `rewardId` renders the neutral
row.

**No RLS tests in this change** — the project has no `supabase/` directory yet; state is
localStorage behind `usePersistentState`, which is the seam the Supabase adapter replaces.

## Supabase requirements for BAK-141

When persistence lands, this feature contributes two family-scoped tables, each with its
own RLS policy and a cross-family denial test per CLAUDE.md:

- `family_goal` — `id`, `family_id`, `title`, `description`, `icon`, `cost`, `created_at`,
  `redeemed_at`. No status column: status is derived.
- `star_spend` — `id`, `family_id`, `kind` (`PURCHASE`/`PLEDGE`/`CARE`), `ref_id`, `cost`,
  `date`, `child_id` (nullable). Append-only; deletion is the pledge-refund path. Replaces
  the localStorage-only purchase list.

Spend totals must be a derived view — `sum(star_spend.cost)` scoped by family — never a
stored counter, matching the rule this spec upholds locally.

## Attribution asymmetry

Pledges record which hero contributed; purchases do not. This is deliberate. Contribution
is something a child should get visible credit for, which is the whole point of pooling.
Consumption from a shared pot is not something the app needs to track per child — the
useful question is what the family got, not who ate the dessert.

One consequence worth noting: the crew contribution dots on the goal panel are the only
per-child star display anywhere in the spending surfaces. If per-child purchase reporting
is ever wanted, `StarSpend.childId` is already on the type (currently `PLEDGE`-only) and
`PURCHASE` rows can start populating it — the model does not block adding it later.

## Suggested build order

Three stages, each independently verifiable. The first is a pure refactor with no new
surface, which keeps the risky part small and reviewable on its own.

1. **Ledger refactor.** `StarLedgerContext` with the `StarSpend` list, `AppProviders`,
   `useStars` reading derived `totalSpent`, the migration, and both spend callers
   (`ShopPage`, `CreaturePage`) rewired. No visible change; existing tests plus the new
   invariant tests prove the bank total is unchanged and care still costs stars.
2. **Goals.** `lib/goals.ts` (TDD), the pledge/goal surface, nav entry and route, parent-mode
   editor and redeem.
3. **Purchase history.** `PurchaseHistory` on the Goals page, reading the ledger from
   stage 1.

## Docs to update alongside implementation

- `CONTEXT.md` glossary: **Family goal**, **Pledge**, **Star spend** (the one append-only
  spend list — purchases, pledges, and creature care), **Goals** (nav surface). The existing
  "Star bank / available stars" entry stays accurate but should note spend is now derived
  from the spend list.
- `docs/PRD.md` user stories: pooling toward a shared goal; seeing what was redeemed.
