# Creature Companion — Design Spec

**Status:** Approved by Leon (2026-07-15)
**Feature:** New "Creature" mini-app — a Tamagotchi-style companion creature per child

## Problem

Space Tracker's star economy (earn via tasks, spend in the Star Shop) works, but stars
are otherwise abstract. Leon's long-standing future direction (see
`2026-07-01-foundation-design.md`) was pixel-graphic avatars purchased/upgraded with
stars, used in mini-games. This spec turns that into something concrete: a Tamagotchi-
style companion creature that gives stars an ongoing, emotionally engaging use — feeding,
cleaning, and training a creature the child cares about daily.

## Vision (beyond this spec)

The long-term idea is a creature **collection** — kids find/capture more creatures over
time and send them on adventures. This spec is deliberately the first slice only: one
companion, a deep care loop. The data model below is chosen so collection and adventures
can be added later without a breaking migration, but neither is built now.

## Scope

**In v1:**
- One companion creature per child, created via a one-time starter flow: pick a species
  from a small starter set, then name it.
- Three needs that decay in real time: **hunger**, **cleanliness**, **energy**.
- Three flat-cost actions — **Feed** (2★), **Clean** (2★), **Train** (3★) — each fully
  restores its stat and plays a sprite animation + sound effect.
- Neglect (a stat hitting 0) is purely cosmetic — a sad/grubby/tired sprite state — fully
  recoverable with one tap, never punitive, never a "death" state.
- A new toggleable mini-app in the nav, alongside Quests/Focus/Days, following the
  existing `enabled_mini_apps` mechanism.
- Animated pixel-art sprites (creator-authored sprite sheets), rendered inside the
  existing Comic Book panel framing (ink border, halftone backdrop) — the sprite is the
  "photo", the panel is the "frame". No new visual language introduced.
- Sound effects for actions, reusing the existing `lib/audio.ts` system.

**Explicitly out of scope for v1** (deferred, not designed out):
- Catching/finding additional creatures (collection system).
- Adventures / idle-quest rewards.
- Training as an interactive mini-game (v1 is a flat tap-action, same shape as Feed/Clean).
- Multiple food/item price tiers (v1 is one flat price per action).
- Accessories, cosmetic upgrades, or Star Shop crossover items for the creature.

## Data model

Following the existing project rule that **derived values beat stored values** (the same
principle behind star balances):

- **`Creature`** — `id, childId, speciesKey, name, createdAt`. One per child in v1 (the
  shape supports more than one per child later — v1 code just never creates a second one).
- **`CreatureCareEvent`** — `id, creatureId, action ('feed'|'clean'|'train'), at`.
  Append-only log, same shape as the existing `BonusStarEvent`.
- Current hunger/cleanliness/energy are **computed at read time**, never stored:
  `stat = max(0, 100 - decayRate * hoursSince(lastMatchingEvent ?? creature.createdAt))`.
  Decay rates are tuned so an untouched stat goes 100 → 0 in roughly a day (per-stat
  rates may differ slightly so the creature's needs don't all empty in lockstep).
- Each action appends a `CreatureCareEvent` **and** records a star spend via the existing
  `useStars().spendStars` ledger — so a creature action is indistinguishable from any
  other star spend for balance-derivation purposes.

### Persistence reality (amended 2026-07-15)

At the time of implementation the app has **no Supabase wiring yet** — all persistence
goes through the `usePersistentState` localStorage seam that the Supabase adapter
replaces later (tracked as BAK-141; see the comment in `src/lib/storage.ts`). The Star
Shop's purchases follow this exact pattern (`st_purchases`).

Accordingly, v1 of this feature persists via the same seam — `st_creatures` and
`st_creature_care` keys — with types shaped 1:1 for the future `creature` and
`creature_care_event` Postgres tables (family-scoped, own RLS policies, RLS tests). The
SQL migration + RLS tests land with the BAK-141 adapter work, not this feature. The
"every DB change ships an RLS test" rule is not triggered because this feature makes no
DB change. Atomicity of spend + care-event (two localStorage writes today) also becomes a
single transaction in the adapter.

## Architecture & components

- **`src/features/creature/`** — new feature folder, same shape as `focus`/`days`:
  - `CreaturePage.tsx` — the main screen: sprite panel, then stat bars, then a
    Feed/Clean/Train button row (the "Stacked" layout, chosen over side-by-side and HUD
    overlay for its clarity on tablet).
  - `StarterPicker.tsx` — first-run species choice + name entry.
  - `useCreature.ts` (in `src/hooks/`, like `useStars`) — owns the persisted creature +
    care-event state and ticks a local clock so stats visibly decay while the screen is
    open. (Realtime sync arrives with the BAK-141 Supabase adapter.)
  - `species.ts` — the starter species registry (see Sprite system below).
- **`src/lib/creature.ts`** — pure, TDD'd logic (the `stars.ts` twin): `computeStat`,
  mood derivation (`happy | hungry | dirty | tired`), and action costs/restore amounts as
  exported constants. No React, no Supabase — testable in isolation.
- **Sprite system — `src/design-system/CBSprite.tsx`** — a pixel-sprite player. Takes a
  sprite-sheet PNG + frame metadata (JSON: frame size, frame count, fps, loop) and steps
  frames via `image-rendering: pixelated`. Always renders inside a standard `cbPanel` ink
  frame with halftone backdrop, per the "sprite inside the panel" decision. Respects
  `prefers-reduced-motion` by holding a static frame.
- **Species registry** — entries shaped `{ key, name, clips: { idle, eat, clean, train,
  sleep, celebrate, sad } }` where each clip carries its sheet URL + frame metadata
  (typed inline in `species.ts` rather than JSON sidecars — same "static catalog in code"
  choice as the Star Shop's `rewards.ts`). Sprite-sheet PNGs live in
  `public/sprites/<species>/`. Missing clips fall back to `idle`; a missing/unloaded
  sheet falls back to a large emoji in the panel, so the app ships before finished art.
- **Mini-app registration** — added to the existing `enabled_mini_apps` toggle mechanism,
  parent-controllable like Focus/Days.

## Economy

- Feed = 2★ (restores hunger to 100), Clean = 2★ (restores cleanliness to 100), Train =
  3★ (restores energy to 100). Flat costs, no item tiers, in the existing single star
  ledger — no separate currency.
- Insufficient balance: the action button shows its cost and is disabled, with the same
  "earn more stars" affordance the Star Shop already uses.
- Stats cannot desync or drift: they are recomputed from event timestamps on every load
  rather than stored. (Cross-device sync itself arrives with BAK-141; the append-only
  event log means concurrent care from two devices merges harmlessly when it does.)

## Testing

- TDD `lib/creature.ts` — decay math, mood thresholds, cost/restore constants — pure
  Vitest, no mocks needed.
- RTL tests: starter flow creates a creature; an action tap spends stars, appends a care
  event, and swaps the sprite animation; the action button disables when the balance is
  too low.
- Reduced-motion: sprite renderer holds a static frame when `prefers-reduced-motion` is
  set, per existing project invariant.
- RLS tests for the `creature`/`creature_care_event` tables move to the BAK-141 Supabase
  adapter work (no DB change in this feature — see Persistence reality above).

## Open questions for later specs (not this one)

- How collection/capture is triggered (task streaks? random drops? a specific mini-game?).
- What an "adventure" actually is mechanically (idle timer? interactive?) and what it
  rewards.
- Whether training becomes an interactive mini-game and, if so, its own spec.
- Whether/how the existing Star Shop catalog ever references the creature (e.g.
  accessories).
