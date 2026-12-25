# Cafe mini-game — Little Counter port with cooking stations

**Date:** 2026-10-07 · **Status:** approved by Leon (chat, 2026-10-07) · **Source:**
[BAKERSLCB/little-counter](https://github.com/BAKERSLCB/little-counter) (private, 2 commits) ·
**Inspiration:** SpongeBob: Krusty Cook-Off (long-term direction; not this build)

> **Superseded in part (2026-12-25):** the cafe pays no stars for now. Ignore the star
> awards and `st_cafe_wins` below. Stars already earned there are kept.

> **Replaced (2026-12-25):** the look and play below are gone. See
> [the rebuild](2026-12-25-cafe-rebuild-design.md). The calm rules (no timer, no fail) still hold.

## Problem

Little Counter is a standalone Vite app: a calm cafe game where tickets come in, the
kid builds a burger from a tray, serves it, and (in Checkout mode) counts out play
money. It has no timer and no way to fail. It is a good start, but it is:

- **Outside Space Tracker.** No profile, no star jar, its own localStorage.
- **Flat.** Build = tap tiles. Nothing *cooks*. The Krusty feel (stations, parallel
  work, a counter that hums) is missing.
- **Visually off-brand.** Ad-hoc hex instead of the Cozy Pixel Workshop / MC tokens.

Leon's direction (chat, 2026-10-07): **deeper but still calm**. Keep no-timer /
no-fail for the pre-readers. Add cooking stations as the headline depth. Pay stars
daily-capped like Days. Everything else (more dishes, generated orders, cafe
progression, voice, creature tie-in, Rush mode) is on the later list.

## Principles (carried from Little Counter, restated for Space Tracker)

1. **No pressure.** Nothing counts down, nothing expires, nobody walks out, nothing
   burns. Waiting is allowed; *losing* is not. ("No timer" is reinterpreted as "no
   pressure" to make room for cook times.)
2. **No harsh fail.** A wrong tap wobbles and plays `unpop`. Tiles never grey out.
   Nothing is taken away.
3. **Serve only when the plate matches.** Button reads "KEEP BUILDING…" until then.
4. **Undo is as easy as adding.** Full-size undo; tapping a layer removes it.
5. **Celebrate, don't rank.** No score, no tries counted. End of shift is
   "YOU SERVED 5!" and a full jar.
6. **Big targets.** 48×48 minimum, verified at iPad portrait and 320×568.
7. **Cozy Pixel / MC chrome.** `MC` and `MC_BLOCKS` only, `mcPanel`, 2px borders,
   the soft MC shadow, rounded corners, Press Start 2P and Nunito. No comic palette,
   halftone, burst stamps, card tilt, or hard offset shadows. `prefers-reduced-motion`
   honoured.
8. **Sound behind the existing mute.** `CBSound` cues only; no audio files.

## Integration

| Concern | Decision |
|---|---|
| Mini-app id | `'cafe'` added to `MiniAppId`, `ALL_MINI_APPS`, `MINI_APP_NAV` (`label: 'Cafe'`, icon `🍔`, path `/cafe`). Family HQ toggle picks it up automatically. |
| Route | `{ path: 'cafe', element: <CafePage /> }` under Shell. |
| Feature folder | `src/features/cafe/` — `CafePage.tsx` (Home → Shift → Summary machine, mirrors `DaysPage` shape), `TicketCard`, `Plate`, `Tray`, `Station`, `CheckoutPanel`, `ShiftSummary`. |
| Pure logic | `src/lib/cafe/` — `rules.ts`, `checkout.ts`, `stations.ts`, `tickets.ts` (data). TDD'd. No React, no DOM. |
| Player | Same crew picker as Days (`CBCrewDot` row, `playerId` state, first child default). |
| Persistence | `usePersistentState` with `st_cafe_*` keys: `st_cafe_wins` (`date → childId[]`), `st_cafe_unlocks` (`childId → GameMode[]`). No Supabase change in this build. |
| Stars | First finished shift per child per day: `stars.addBonusStars(playerId, 5, dowOf(), date)` then record in `st_cafe_wins`. Later shifts that day are free play; summary says "You already earned your cafe stars today" exactly as Days does. |
| Unlocks | Match always open. Finishing Match unlocks Recipe; finishing Recipe unlocks Checkout. **Per child**, never re-locks. |
| Audio cues | place and cook-start → `pop`, nudge → `unpop`, serve → `tada`, coin → `coin`, paid → `fanfare`, sweep → `whoosh`, cook-done → `tick`. All via `CBSound.play`, gated by `soundEnabled`. |

## Game loop

**Home** (mode picker: three `mcPanel` cards, locked ones show a padlock + "Finish
Match to open") → **Shift** (5 customers, shortest ticket first) → **Summary**
(jar fills, confetti, a gold panel if stars were earned) → Home.

### Shift screen layout (iPad portrait, nothing scrolls)

```
┌─────────────────────────────────────────────┐
│ 🏠   ● ● ○ ○ ○   [tip jar]   crew-dot  🔔   │  topbar
├─────────────────────────────────────────────┤
│  TICKET (mcPanel beside the customer)        │  stage top
│  picture row / numbered steps / + price      │
├───────────────┬─────────────────────────────┤
│  STATIONS     │  PLATE (stack, scale-to-fit) │  stage mid
│  grill ×2     │                              │
│  toaster ×1   │                              │
│  fryer ×1     │                              │
├───────────────┴─────────────────────────────┤
│  [↶ UNDO]        [ SERVE IT! 🛎️ ]            │  actions
├─────────────────────────────────────────────┤
│  TRAY: 🍞 🥩 🧀 🥬 🍅 🧅 🥒 🍓 🌽 🥯 🍟       │  tray
└─────────────────────────────────────────────┘
```

Stations column collapses under the plate on narrow screens.

## Cooking stations (the new depth)

### Data

```ts
// src/lib/cafe/stations.ts
export interface StationDef {
  id: 'grill' | 'toaster' | 'fryer'
  label: string           // "GRILL"
  accepts: IngredientId[] // grill: patty · toaster: bun-bottom, bun-top · fryer: chips
  cookMs: number          // grill 3000 · toaster 2000 · fryer 4000
  slots: number           // grill 2 · toaster 1 · fryer 1
}
export type SlotState =
  | { kind: 'empty' }
  | { kind: 'cooking'; id: IngredientId; startedAt: number }
  | { kind: 'ready';   id: IngredientId }
```

A station is a data row. Adding "drinks" later is one row plus one tray item.

### Rules

- Tray items with a station (`patty`, `bun-bottom`, `bun-top`, new `chips`) carry a
  small flame badge. **Tapping one puts it on its station**, not the plate. If every
  slot is full, the tile nudges (`unpop`) — nothing is lost.
- Slot shows a ring that fills over `cookMs`. Progress is **timestamp-derived**
  (`(now - startedAt) / cookMs`), redrawn by a single `requestAnimationFrame` loop
  while any slot is cooking. A backgrounded tab resumes correct.
- At 100% the slot pops (`tick`), shows the cooked item (patty gets grill marks,
  bun gets toast colour, chips go gold) and **waits forever**. Nothing burns.
- **Tapping a ready slot** sends the item to the plate through `canAccept`. If the
  plate does not want it yet (Recipe mode, wrong step) the item goes back to the tray: the slot clears and the tile wobbles. A refused item must never block a station (a one-slot toaster shared by both buns would otherwise soft-lock Recipe mode).
- Tapping a cooking slot does nothing (small wobble, no sound). No cancel: a kid can
  simply leave it.
- Leaving the shift (🏠) clears all slots.
- Everything non-cooked (cheese, lettuce, sauces…) still goes straight to the plate.

### Pure API (TDD)

```ts
startCooking(stations, stationId, id, now): StationsState | null  // null = full
tick(stations, now): StationsState                                   // promotes cooking→ready
takeReady(stations, stationId, slot): { stations, id } | null
stationFor(id): StationDef | undefined
progress(slot, def, now): number   // 0..1, clamped
```

All take `now` as a parameter; tests use a fixed clock. No `Date.now()` inside lib.

### Why this is still "calm"

Parallelism without a clock-against-you. A child can start two patties, build the
rest, then collect. If they tap-wait-tap serially, it still works. The only new
feeling is anticipation, and the ring makes it visible to a non-reader.

## Modes (ported, extended)

| Mode | Ticket | Player does | Change in this build |
|---|---|---|---|
| Match | pictures only | any order | cooked items must be cooked first |
| Recipe | numbered steps | exact order | steps for cooked items read "grill → plate" as two icons |
| Checkout | pictures + `$N` | build, then count AUD play money | prices include chips (+$2) |

`canAccept`, `isComplete`, `remainingCount`, `pickShift` port unchanged except that
`isComplete` ignores *where* an item came from — a plate is a list of ingredient ids,
cooked or not. The station layer sits in front of the plate, not inside it.

### Tickets

The 24 hand-written tickets port as-is, plus 6 new ones (3 Match, 3 Recipe) that
include `chips`. Checkout keeps dealing from the Match pool. No generator this build.

### Checkout

`checkout.ts` ports verbatim (denominations, `sumMoney`, `isExact`,
`shouldSoftReset`, `suggestChange`, `formatMoney`). Denomination colours move to the
`MC` / `MC_BLOCKS` palette. "SHOW ME A WAY" ghost pile appears after the first sweep, offered never
forced.

## Visual translation (Little Counter → Cozy Pixel / MC)

| Little Counter | Space Tracker |
|---|---|
| soft card, 24px radius, blurred shadow | `mcPanel` (2px `MC.ink`, soft shadow, 16px radius) |
| pastel ingredient hex | nearest `MC` or `MC_BLOCKS` token per ingredient |
| emoji avatar on soft badge | `CBCrewDot` circle with a 2px `MC.ink` ring; order text in an `mcPanel` |
| "Serve it!" pill | rounded-xl control, gold when it can fire, Press Start 2P |
| CSS confetti dots | `CBConfetti` (MC colours) |
| end jar | `mcPanel` jar filled with `MC_BLOCKS.morning` |
| gentle wobble | existing `cb-shake` keyframe (Days uses `animate-[cb-shake_0.5s]`) |
| cook ring | SVG stroke-dasharray arc, 2px `MC.ink` track, `MC.core` progress |

No card tilt. All animation is transform/opacity only and collapses under
reduced-motion to still frames that still read as done.

## Testing

- **`src/lib/cafe/*.test.ts`** (TDD, first): rules port (accept / complete / remaining
  / pickShift sort), checkout maths, station state machine with injected clock
  (start → cooking → ready; full → null; takeReady clears; tick is idempotent;
  progress clamps 0..1).
- **`CafePage.test.tsx`** (RTL, observable behaviour): mode lock/unlock per child;
  five customers then summary; first shift of the day awards 5 stars once and second
  does not; tapping a cookable tile does *not* put it on the plate; a ready slot does;
  exit clears stations; reduced-motion path renders.
- **Design-system conformance**: a `cafe/noHex.test.ts` that reads every file under
  `src/features/cafe` and `src/lib/cafe` and asserts no `#rrggbb` literal appears
  (no existing precedent in the repo; this is the first such guard).
- No DB change → no RLS test this build.

## Out of scope (explicit)

Rush / timed mode · order generator · cafe progression and decor unlocks · more
dishes beyond chips · spoken tickets · creature tie-in · Supabase persistence of
cafe progress · drag interactions (PRD excludes web drag).

## Risks

- **Waiting feels dull.** Mitigation: cook times are constants in `stations.ts`
  (2–4 s); first tuning pass is just numbers.
- **Layout density on iPad portrait.** Stations column + plate + tray must fit
  without scroll. Plate already scales-to-fit; stations column is fixed-width 3 rows.
  Verify in the browser at 768×1024 and 320×568 before merge.
- **Re-skin cost.** ~1300 lines of CSS in the source do not port; every component is
  rebuilt on primitives. Estimated the largest single chunk of the work.

## Build order (for the plan)

1. `MiniAppId` + nav + route + empty `CafePage` with crew picker (ships behind the toggle).
2. `lib/cafe/rules.ts` + `tickets.ts` + tests (port).
3. `lib/cafe/stations.ts` + tests (new).
4. Shift screen: Tray → Plate → Serve → Celebration (Match only, no stations).
5. Stations column wired in.
6. Recipe mode + unlocks.
7. `lib/cafe/checkout.ts` + `CheckoutPanel` + Checkout mode.
8. Summary + stars + `st_cafe_wins`.
9. Browser verification at both sizes; reduced-motion pass.
