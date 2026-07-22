# Creature Adventures ("Star Voyages") — Design Spec

**Status:** Approved by Leon (2026-07-22)
**Feature:** Finch-inspired adventures for the Creature Companion mini-app
**Builds on:** `2026-07-15-creature-companion-design.md` (shipped, PR #12)

## Problem

The care loop (feed/clean/train) gives stars an ongoing use, but nothing yet connects
the creature back to the *routine tracker itself* — the app's actual job. Finch's core
insight: **completing your real-life tasks is what powers your companion's journey**,
and the companion returning with stories and souvenirs makes you want to come back.
This spec adapts that loop to Space Tracker's time-block rhythm.

## Inspiration mapping (Finch → Space Tracker)

| Finch | Star Voyages |
|---|---|
| Self-care tasks charge bird's energy | Completing **all tasks in a time block** earns one adventure charge |
| Bird adventures while you live your day | Morning send → away during school; bedtime send → overnight voyage |
| Returns with discoveries + journey story | Story postcard + souvenir on return |
| Souvenir collection | Per-child keepsake shelf, per-destination pools, rarity tiers |

## Core loop

1. Child completes **every task in a time block** (Morning / Afternoon / Bedtime, per
   the existing `blockTaskCounts` logic) → that block's adventure charge lights up.
2. Child taps the charged meter → picks a **destination** → creature departs.
3. While away: the sprite panel shows an "on adventure" scene (destination emoji/accent
   + countdown to return); care buttons hidden; **stats freeze** for the trip duration
   (children are never punished for sending the creature off).
4. At return time: welcome-home moment — celebrate animation, a **story postcard**
   (authored template with the creature's name slotted in), and a **souvenir** added to
   the keepsake shelf. If the app was closed at return time, the postcard is waiting on
   next open.

**Charge rules:** available charges are fully derived —
`charges = (blocks 100% completed today) − (departures today)`, floored at 0. Each block
funds at most one trip per day; completing two blocks before sending simply means two
sends are available back-to-back. One trip in flight at a time. Charges expire at
midnight (each day earns its own adventures). A block with zero assigned tasks for that
child never counts as completed.

## Destinations & content (static, authored, in code)

`src/features/creature/destinations.ts`, the `rewards.ts`/`species.ts` "static catalog"
pattern. Five space-themed destinations at launch:

| Destination | Duration | Flavor |
|---|---|---|
| Crystal Caves | 2h | glittering underground |
| Comet Fields | 4h | racing meteor showers |
| Robot Bazaar | 4h | haggling with friendly bots |
| Nebula Reef | 6h | swimming a sea of colors |
| Moon Garden | 8h | the overnight voyage |

Each destination declares: key, name, emoji, accent color (CB palette token), duration,
a pool of 6–8 short story templates (`{name}` placeholder), and a souvenir pool with
rarity tiers (common / uncommon / rare). Souvenirs are `{ key, name, emoji, flavor,
rarity, spriteUrl? }` — emoji at launch, Leon's pixel art replaces per-souvenir later
via the optional sprite URL (the same ship-before-art pattern as creatures).

## Data model (derived, never stored)

- **`CreatureAdventure`** (append-only log, localStorage key `st_creature_adventures`
  on the `usePersistentState` seam, same as `st_creature_care`): `{ id, creatureId,
  destinationKey, departedAt, durationHours, seed }`.
- Everything derives:
  - **On trip?** `now < departedAt + duration`.
  - **Story + souvenir:** deterministic from `seed` via `hashStr` — rolled at departure,
    revealed at return; reload or clock fiddling cannot reroll (repo invariant: no
    `Math.random` in render paths).
  - **Charges:** derived from `blockTaskCounts` (which blocks are 100% today) minus
    today's departures — nothing stored, nothing to drift.
  - **Keepsake shelf:** derived from the full adventure log (completed trips →
    souvenirs; duplicates shown with a ×N count).
  - **Stat freeze:** care-stat decay excludes on-trip time — implemented as an
    adjustment in the stat computation (`lib/creature.ts` gains an
    `awayIntervals` parameter), keeping stats pure and derived.
- The log is shaped for the future `creature_adventure` SQL table; migration + RLS
  tests belong to the BAK-141 Supabase adapter work, same as the care log.

## Architecture

- **`src/lib/adventure.ts`** — pure, TDD'd: charge derivation, trip-state, deterministic
  reward roll (`storyFor(seed)`, `souvenirFor(seed)` with rarity weighting), midnight
  expiry, away-interval computation for the stat freeze. No React, no persistence.
- **`useCreature` hook extension** — owns the `st_creature_adventures` log alongside
  care events; exposes `depart(creatureId, destinationKey)`, `adventureState(creature)`.
- **UI (all within `src/features/creature/`):**
  - `AdventureMeter.tsx` — the per-block charge indicator on the creature page.
  - `DestinationPicker.tsx` — comic-panel cards (CBDialog), one per destination.
  - Away state rendered by `CreaturePage` (destination scene + countdown replaces the
    sprite panel; care row hidden).
  - `Postcard.tsx` — the return moment: story, souvenir reveal, celebrate clip.
  - `KeepsakeShelf.tsx` — souvenir grid below the stat bars; the seam the future
    multi-creature collection reuses.
- **Sounds:** existing cues (`whoosh` on departure, `tada`/`fanfare` on return).
- No star-economy changes; no new mini-app; no Shop interaction.

## Out of scope (deferred, not designed out)

- Multiple creatures / choosing which creature adventures (collection feature).
- Star or item payouts from adventures (souvenirs + stories only at launch).
- Destination unlocks/progression, adventure streaks, kid-to-kid souvenir trading.
- Push notifications on return (PWA notifications are a project-wide out-of-scope).
- AI-generated story content (static templates only, kid-safe by construction).

## Testing

- TDD `lib/adventure.ts`: charge per block (100% required, zero-task blocks excluded),
  one-at-a-time + banking + midnight expiry rules, deterministic story/souvenir roll
  (same seed → same result; rarity distribution over a large sample), stat-freeze
  interval math.
- RTL: charged meter appears when a block completes; depart → away state (care hidden,
  countdown shown); simulated return → postcard + shelf entry; no charge → meter
  disabled state; away → cannot depart again.
- Reduced-motion: postcard/celebration entrances follow the global rule; countdown is
  text, not animation.
