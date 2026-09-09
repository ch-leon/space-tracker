# The Climb, slice 2 — Bonds — Design Spec

**Status:** Draft, brainstormed by Claude at Leon's request (2026-09-09); awaiting Leon's read. Decisions Leon has not yet made are listed at the end with the default this spec assumes.
**Builds on:** `2026-09-09-climb-mini-app-design.md` (slice 1, ticketed as GitHub #30–#43). Nothing here starts until slice 1 has been play-tested once.
**Concept anchor:** the concept sheet's tagline is *Bond. Transform. Adventure.* Adventures shipped in July. Slice 1 makes the companion playable. **Slice 2 is Bond.** Slice 3 (crystal forms, worlds) is Transform.

## Problem

After slice 1 a climb is a self-contained five-minute run. Nothing carries between climbs except souvenirs, the wilds are strangers every time, a child can only ever have one companion, and the whole thing is tuned for one age. The concept sheet promises a growing roster and a relationship that deepens. Slice 2 gives climbs a memory: wilds you meet can become friends, friends make you stronger, your companion grows a bond with you, siblings who can read get their own quizzes, and the whole surface gets the polish a first play-test will demand.

## What slice 2 adds

| # | Feature | One line |
|---|---|---|
| B1 | **Bond moments** | Beat a wild and it may linger; answer a Bond quiz to befriend it |
| B2 | **Companion Album** | The friends a child has made, on the Creature page |
| B3 | **Ally cards** | Every friend unlocks one card into that child's reward pool |
| B4 | **Bond level** | A per-companion level derived from play and care, with five picture badges and small perks |
| B5 | **More than one companion** | Adopt additional starters as their sprite packs land; switch the active one |
| B6 | **Reader mode** | Per-child quiz level set by a parent: pictures, or words |
| B7 | **Polish pass** | Fight juice, sounds, postcard stories, Quests rail emote, accessibility, tunables |
| B8 | **Art track** | Pixel idle strips for the eight wilds, a card icon set, one cozy backdrop, per the sprite bible |
| B9 | **Persistence design** | Supabase tables and RLS for everything the climb stores, ready for the cutover |

Rejected while brainstorming, with reasons at the end: stars per quiz (declined in slice 1), care affecting fights (declined in slice 1), a shop, sibling co-op, crystal forms.

---

## B1 · Bond moments

**Loop.** When a wild is defeated, a seeded roll decides whether it **lingers**: normals 25%, elites 60%, the Titan always. A lingering wild sits down, its intent icon becomes a heart, and a **Bond quiz** opens (same picture quiz sheet, same voice). Correct → the wild is **befriended**: `tada`, the wild's emoji hops over to the hero panel, the key is recorded. Wrong → the wild wanders off with a kind spoken line; no penalty, no retry this climb. A wild already befriended by this child never lingers again; instead it waves from the map as an **ally cameo** when you pass its node (cosmetic).

**Why a quiz and not a roll.** Every payoff in this game is earned by answering, so children learn that the friend came from *them*. Rolls decide only whether the chance appears; the child decides the outcome.

**Data.** `ClimbLogEntry.befriendedKeys: string[]` appended when a Bond quiz is passed. The child's friend set is the union across their log. Derived, never stored.

**Rules.** Lingering uses the run RNG, so a reload cannot reroll it. The Titan's Bond quiz comes after the win postcard's stars line, never before, so the win is never overshadowed. At most one Bond moment per fight.

## B2 · Companion Album

A panel on the Creature page under the keepsake shelf: **FRIENDS**. One tile per befriended wild: emoji (sprite when a pack lands), name, a small count of climbs it has been met in, and a heart. Tapping a tile speaks the name and shows the ally card it unlocked. Empty state: the eight wilds as grey silhouettes with `?`, so the child can see what is out there. Order is the roster order, so the album never reshuffles.

`src/lib/friends.ts` (pure): `friendsFor(log, childId) → FriendEntry[]` with `{ key, firstAt, meetCount }`. `src/features/creature/FriendsAlbum.tsx` renders it with `mcPanel`.

## B3 · Ally cards

Each wild has one **ally card** authored in `content/allies.ts`. Befriending the wild adds its ally card to that child's **reward pool** for every future climb (the pool the post-fight reward draws from). Ally cards are icon-plus-number like everything else and carry the wild's emoji as a badge, so the child recognises "that's Sparkmoth's card".

| Wild | Ally card | Effect |
|---|---|---|
| Scrapmouse | Scrap Nibble | 0 Cores · 3 damage · draw 1 |
| Sparkmoth | Moth Dust | 0 · draw 2 |
| Tinfrog | Frog Hop | 1 · 5 Block · 3 damage |
| Gearbat | Echo Screech | 1 · 3 damage ×3 |
| Boltboar | Boar Charge | 2 · 12 damage |
| Geckoshard | Shard Skin | 1 · 9 Block · heal 3 |
| Storm Owl | Owl Sight | 1 · draw 3 |
| Origin Titan | Titan Roar | 2 · 8 damage · +1 Core next turn |

Names are Leon's to change. The reward pool becomes `REWARD_COMMONS ∪ allyCardsFor(friends)`. A friend's card can appear at most once per climb (already-owned copy check on the reward roll).

## B4 · Bond level

A per-companion level, **derived** from that creature's history and shown as a picture badge on the Creature page and the climb lobby. No experience points are stored.

```
bondPoints(creature) = climbsStarted×1 + climbsWon×3 + quizzesCorrect×1 + careEvents×1 + friendsMade×2 + adventuresReturned×2
level = 1 + count(thresholds ≤ bondPoints)   thresholds = [10, 25, 50, 90]   → levels 1–5
```

| Level | Badge | Perk |
|---|---|---|
| 1 | 🤍 Newly bonded | — |
| 2 | 💙 Buddies | Reward offers **two** cards instead of one |
| 3 | 💚 Best friends | One extra **hope** per climb |
| 4 | 💛 Unbreakable | Start each fight with **3 Block** |
| 5 | 💖 Legendary bond | Titan opens already **Vulnerable 1** (stacking with the Titan quiz) |

Perks are small and additive, never required to win. Level-ups are announced on the next postcard (`fanfare`, badge stamp, spoken line), never mid-fight. `src/lib/bond.ts` (pure, TDD'd): `bondPointsFor`, `bondLevelFor`, `perksFor(level)`. The engine takes perks as part of `startClimb`'s options, so the engine stays ignorant of where levels come from.

## B5 · More than one companion

**Today** `Creature` is one per child. Slice 2 allows several, with one **active**.

- **Adopt** additional companions from `STARTER_SPECIES` whose pack `status` is `ready` (Gearwolf and Sabertiger today; Emberpup, Tideturtle, Windrabbit, Rockrhino, Skyhawk as art lands). Adoption is free, parent-gated in Family HQ so it stays a family moment, one new companion per calendar week per child (a soft cap to keep the roster meaningful).
- **Active companion** is the one that climbs, appears on the Quests rail and in the lobby. Switching is a tap on the Creature page companion switcher (row of `CBSprite` idles). Care is **per creature**: each has its own stats and its own care log, exactly as the data model already allows. Neglect stays cosmetic.
- **Charges are per child**, not per creature: departures today by any of the child's creatures count against that child's blocks. One trip *or* climb in flight per **child**.
- **Bond level is per creature.** Switching companions means growing a new bond; that is the point.

**Data.** `Creature` unchanged. New `st_active_creature: Record<childId, creatureId>` (a preference, not history). `useCreature` gains `creaturesFor(childId)`, `activeCreatureFor(childId)`, `setActive(childId, creatureId)`; `creatureFor(childId)` becomes an alias for the active one so slice-1 callers keep working. `availableCharges` takes `creatureIds: string[]` for the departure filter.

## B6 · Reader mode

A per-child **quiz level** set in Family HQ (parent mode): **Pictures** (default, slice-1 behaviour) or **Words**. Stored on `Child` as `quizLevel?: 'pictures' | 'words'`.

Words mode changes only the quiz pool and three tunables; the map, fights and cards are identical so siblings share one game:
- Quiz pool: the Grok prototype's 34 **easy** text questions (`counting`, `letters`, `animals`, `shapes` mapped from math/words/science/logic), each with three text choices and voice lines. Prompts are still spoken.
- Reward offers two cards (Bond level 2 makes it three).
- Wild scales ×0.82 HP / ×0.78 damage instead of ×0.6 / ×0.52.

Registry tests grow to cover both pools. `pickQuiz` takes `level`.

## B7 · Polish pass

Everything here is inside the pre-reader juice spec's rules: GPU transforms only, three intensity tiers, picture first, reduced motion honoured, no audio files.

**Fight**
- Wild **wind-up**: 250 ms scale pulse on the wild panel before its intent resolves, so the hit is telegraphed.
- **Number pops**: damage and Block numbers pop from the target and fade (`translate` + `opacity`), red for damage taken, blue for Block gained. Reduced motion shows them static for 600 ms.
- **Card arc**: a played card lifts, arcs to the wild (attack) or hero (skill) and fades. Hand re-fans with `translate` only.
- **Hand fan**: cards overlap in a shallow arc so six fit on an iPad in portrait; the tapped card raises above its neighbours.
- **Status icons** for Weak and Vulnerable on both panels, with a spoken one-word line the first time each appears in a climb.

**Sound**. Extend `CBSound` with procedural `hit`, `block`, `draw`, `hurt`, `levelup` (WebAudio oscillators like the existing set). Every sound stays behind the sound toggle.

**Voice**. Preload voices on lobby open; a short warm-up utterance so the first real line is not swallowed on iPad Safari; a per-child **voice off** switch in Family HQ for a child who finds it grating.

**Postcard stories**. `content/stories.ts`: 8 win and 8 loss templates with `{name}`, `{wild}`, `{friend}` slots, picked by seed like adventure stories (append-only, index-derived). The postcard speaks one.

**Quests rail emote**. After a won climb, that child's companion on the Quests journey rail plays `celebrate` once and shows a 🏔️ bubble until the next task is tapped (MC spec emote vocabulary: milestone → Excited).

**Accessibility**. Every intent icon distinct by shape as well as colour; hearts bar has a text alternative; quiz sheet returns focus to the card that opened it; all tap targets re-measured at ≥ 64 px after the hand fan lands.

**Tunables**. A recorded pass over `config.ts` from the slice-1 play-test note: floors, hopes, win stars, wild scales, rest heal, reward choices. Changes land as their own commit with the reasoning in the message.

## B8 · Art track

Runs beside the feature work and never blocks it; every asset has a drop-in path and an emoji fallback already in place.

1. **Wild idle strips**, eight of them, `public/sprites/wilds/<key>/idle.png`, 128×128 × 8, side-right, per `SPRITE_STYLE_BIBLE.md` (Quad, Flyer, Hopper and Dino-quad plans cover the roster). Key pose first, sign-off, then the strip. `wilds.ts` reads `manifest.json` status to decide sprite vs emoji.
2. **Card icon set**: one consistent 32×32 pixel glyph per effect kind (damage, block, draw, heal, core, quiz) and per ally badge, replacing lucide glyphs. Optional; lucide is acceptable.
3. **One cozy backdrop** for the fight and map screens: a soft, low-contrast Gearwood Forest scene as a CSS gradient plus a single 512-px tile, so sprites stay the highest-contrast thing on screen. The MC spec calls for one neutral scene in v1; this is it.
4. **Bond badges**: five 16×16 heart gems on brass pedestals (the bible's crystal brief), replacing the emoji hearts above.

Asset tickets are filed to the art workbench (`docs/artifacts/`), not to the code milestone.

## B9 · Persistence design

Nothing here runs until the Supabase cutover (BAK-141 lineage). It is specified now so the cutover migration can include it in one pass and so the RLS test list is known.

```sql
create table climb_log (
  id text primary key, family_id uuid not null references family(id) on delete cascade,
  child_id text not null, creature_id text not null, species_key text not null,
  seed text not null, started_at timestamptz not null, ended_at timestamptz,
  outcome text check (outcome in ('won','lost','abandoned')),
  stars_awarded int not null default 0, souvenir_keys text[] not null default '{}',
  befriended_keys text[] not null default '{}', quizzes_asked int not null default 0, quizzes_correct int not null default 0
);
create table climb_run (
  family_id uuid not null references family(id) on delete cascade, log_id text not null references climb_log(id) on delete cascade,
  doc jsonb not null, updated_at timestamptz not null default now(), primary key (family_id, log_id)
);
alter table child add column quiz_level text not null default 'pictures' check (quiz_level in ('pictures','words'));
alter table child add column voice_enabled boolean not null default true;
create table active_creature ( family_id uuid not null references family(id) on delete cascade, child_id text not null, creature_id text not null, primary key (family_id, child_id) );
-- creature, creature_care_event, creature_adventure: already owed by the creature specs; unchanged shapes.
```

RLS: family-scoped select/insert/update/delete on every table above, plus the cross-family denial test for each in `supabase/tests/`. `enabled_mini_apps` default gains `'climb'`. `climb_run.doc` is a JSON snapshot on purpose: it is a save file, not a queryable fact.

---

## Data model summary (slice 2 deltas)

| Where | Change | Derived or stored |
|---|---|---|
| `ClimbLogEntry` | `+ befriendedKeys: string[]` | stored fact (player input) |
| `Child` | `+ quizLevel?`, `+ voiceEnabled?` | stored preference |
| `st_active_creature` | new `Record<childId, creatureId>` | stored preference |
| Friends, album counts | from climb log | derived |
| Bond points, level, perks | from climb log + care log + adventures | derived |
| Reward pool | commons ∪ allies of friends | derived |
| Charges | blocks − departures by any of the child's creatures | derived |

## Architecture deltas

```
src/lib/climb/run.ts        startClimb(opts + { perks, quizLevel, allyCards }); lingering roll + bond quiz kind; postcard carries levelUp
src/lib/friends.ts          friendsFor(log, childId)
src/lib/bond.ts             bondPointsFor, bondLevelFor, perksFor
src/lib/adventure.ts        availableCharges(..., creatureIds: string[])
src/hooks/useCreature.ts    creaturesFor, activeCreatureFor, setActive, adopt (multi)
src/hooks/useClimb.ts       passes perks/quizLevel/allies into startClimb; stamps befriendedKeys
src/features/climb/content/ allies.ts, stories.ts, quizzes.ts (+ words pool)
src/features/creature/      FriendsAlbum.tsx, CompanionSwitcher.tsx, BondBadge.tsx
src/features/family-hq/     per-child quiz level + voice toggles (parent mode)
src/features/quests/        rail emote after a won climb
src/lib/audio.ts            hit, block, draw, hurt, levelup
```

The engine still never imports content or hooks. Perks, quiz level and ally cards arrive as `startClimb` options so a test can assert each perk in isolation.

## Testing

- **Bond**: linger roll is seeded and deterministic; befriended wilds never linger for that child; Titan bond quiz comes after the win; `befriendedKeys` appends on correct only.
- **Friends and album**: `friendsFor` unions across entries and counts meets; album shows eight silhouettes when empty and the right tiles when not; tap speaks the name.
- **Ally cards**: pool includes exactly the friends' cards; no duplicate ally in one climb; every ally card is picture-expressible and unique.
- **Bond level**: thresholds and each perk asserted in the engine (two reward choices, extra hope, 3 starting Block, Titan Vulnerable 1); level-up announced on the postcard once.
- **Multiple companions**: adopt refuses a second in the same week; switching changes the lobby hero and the Quests rail; charges shared across a child's creatures; care stays per creature.
- **Reader mode**: words pool registry-tested; `pickQuiz` honours level; scales and reward count follow the level.
- **Polish**: reduced motion disables wind-up, arcs and pops; new sounds are silent when muted; rail emote appears once after a win and clears on the next task tap; tap targets ≥ 64 px asserted with a layout test at 768 px wide.
- **Persistence**: an RLS test per new table once the cutover lands.

## Out of scope (slice 3 and beyond)

- Crystal forms and the `activeCrystal` field; world backdrop themes beyond the one cozy scene; the human hero.
- Befriended wilds as playable companions (needs their full care packs; the album and ally cards are the bridge).
- Shop, snacks, relic buying; the 8+ "ace" band and medium-tier quizzes.
- Sibling co-op or versus; anything networked.
- Stars per correct quiz and care affecting fights (declined in slice 1, not re-proposed).

## Decisions for Leon (defaults assumed above)

1. **Bond quiz on every lingering wild, or elites and Titan only?** Default: every lingering wild, with the 25/60/100 chances. Elites-only makes friends rarer and more special but slows the album to a crawl for a five-year-old.
2. **Perks or purely cosmetic bond levels?** Default: the small perks in B4. Cosmetic-only is safer for balance but gives siblings less reason to care for their companion.
3. **Adoption cap.** Default: one new companion per child per week, parent-gated. Alternatives: none, or one per Bond level 3 companion.
4. **Reader mode in slice 2 at all?** Default: yes, because it is mostly content and it is the only way an older sibling gets the same game. Drop it if nobody in the house reads yet.
5. **Wild sprites: commission now or wait for the play-test?** Default: key poses for all eight now, strips after the play-test confirms the roster names.
6. **Ally card and story names.** All placeholders; rename in the content files.

## Proposed ticket breakdown (filed after Leon approves this spec)

D1 engine: lingering roll, bond quiz kind, perks options · D2 `lib/friends` + `lib/bond` · D3 `content/allies` + `content/stories` + words quiz pool · D4 multi-companion data + `useCreature` API + charges per child · D5 Family HQ quiz level and voice toggles · D6 Creature page: album, switcher, bond badge · D7 fight juice (wind-up, pops, arc, fan, statuses) · D8 sounds + voice preload · D9 postcard stories + level-up · D10 Quests rail emote · D11 accessibility and tunables pass · D12 persistence SQL + RLS tests (cutover-gated) · A1–A4 art track.
