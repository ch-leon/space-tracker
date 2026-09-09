# The Climb — Design Spec

**Status:** Approved in conversation by Leon (2026-09-09); written spec awaiting his read
**Feature:** A card-battle "climb" mini-app in which the child's companion creature fights rogue clockwork animals, powered by picture quizzes
**Builds on:** `2026-07-15-creature-companion-design.md` (shipped), `2026-07-22-creature-adventures-design.md` (shipped), `2026-08-28-mechanical-companions-ui-design.md` (draft visual direction), `2026-08-18-pre-reader-juice-design.md` (shipped)
**Prior art:** a Grok App Builder prototype ("Mechanical Companions", formerly "Spark Spire") in `~/Downloads/FSwUk0IkHZtso14H-grok-workspace.zip`, reviewed 2026-09-09. Its pure engine (`src/game/*.ts`) is the source for the port; its UI, platform scaffolding, painted JPG art and legacy ids are not carried over.

## Problem

The companion has a care loop and a timed adventure loop, but nothing the child actively *plays* with it. The PRD's stated future direction is "pixel avatars used in mini-games", and the creature spec left "a specific mini-game" open as the trigger for collection. This spec adds the first game: a short roguelite card climb where the companion the child already feeds and sends on trips becomes the fighter, and where finishing real tasks is still what buys the play.

This is slice 1 of three. Slice 2 is collection (befriending beaten wilds, new companions). Slice 3 is crystal forms and worlds. Both are designed toward here and built out of scope.

## Decisions taken in conversation

| Question | Decision |
|---|---|
| First slice | Playable climb using the child's existing companion, stars flowing in and out |
| Players | Pre-readers only. One difficulty band. Older bands are not ported in slice 1 |
| Economy | A climb **spends an adventure charge** (same charge a timed trip uses). A win pays bonus stars once plus a souvenir. A loss pays nothing beyond souvenirs already found |
| Enemy and scene art | Emoji placeholders with a drop-in path for pixel art. Companions use the real sprite packs |
| Port shape | Pure engine in `src/lib/climb/`, reducer hook on `usePersistentState`, MC-token UI in `src/features/climb/`. No zustand |
| Enemies | Rogue **wild companions** from the concept world, shaped like `CreatureSpecies` so slice 2 can befriend them |
| Sticker jar | Folded into the existing **keepsake shelf**. No second collection surface |
| Stars per correct quiz | Considered, **not** in slice 1 (Leon's call). Stars pay only on a win |
| Care state affects the climb | Considered, **not** in slice 1 (Leon's call). Care stays cosmetic |

## Core loop

1. Child completes every task in a time block → one adventure charge (existing rule).
2. On the Creature page, next to **SEND OFF**, a **CLIMB** button lights when a charge is available and no trip or climb is in flight. Tapping it opens the climb fullscreen.
3. Lobby shows the companion, who is playing, and charges. **START** spends one charge and begins a climb. **CONTINUE** resumes an unfinished one.
4. The child walks a six-floor map: gate → fight → crystal or treasure → camp → elite → Titan. Each stop is a tap. Fights are turn-based card play. Quiz cards and the Titan open a spoken picture quiz.
5. On the last floor falling, a postcard shows the result. A **win** awards `CLIMB_WIN_STARS` (5) into that child's daily jar and every souvenir found goes onto the keepsake shelf. A **loss** keeps souvenirs found and awards no stars. The charge is spent either way.
6. Back on the Creature page the shelf shows the new souvenirs alongside adventure finds.

A climb takes five to ten minutes. Every action persists, so the iPad sleeping mid-fight loses nothing.

**Charge rules.** `charges = (blocks 100% completed today) − (departures today)`, where departures now include climb starts as well as trips. One climb per charge. One climb in flight at a time per creature. While a climb is in flight, SEND OFF is disabled ("Finish the climb first"). While a trip is in flight, CLIMB is disabled ("{name} is away"). Abandoning a climb records `abandoned` on its log entry; the charge is not refunded.

## The climb, rules in full

Ported from the Grok engine's pre-reader ("little") configuration. All numbers below are constants in `src/lib/climb/config.ts` and are the first things to tune after a play-test.

### Map
- **Six floors.** Floor 0 is the gate (single node). Floor 5 is the Titan (single node). Floors 1–4 have **two lanes**.
- Floor 1: fight in both lanes (one lane may be a crystal, 20%). Floor 2: crystal 45% / treasure 27% / fight otherwise, rolled per lane. Floor 3: camp in both lanes. Floor 4: elite in both lanes.
- Each node links to one or two nodes above within one lane. Every node is reachable from the gate and every node reaches the Titan (generator invariant, tested).
- The map, deck and all rolls come from a seeded RNG (`mulberry32`) whose state is persisted with the run. Reloading cannot reroll anything. This matches the repo's no-randomness-in-render-paths rule; the seed is minted once at climb start with `newId('seed')`.

### Hero
- Max Hearts: the species base (70–80) **+ 10** pre-reader bonus. Starts full.
- Deck: the species starter deck (below). Fresh every climb; no deck carries over.
- **Bond of Hope:** at 0 Hearts, a picture quiz. Correct → Hearts set to `HOPE_HEARTS` (14), one hope spent, a fresh turn begins. Wrong → defeat. **Two** hopes per climb.

### Fights
- **3 Cores** per turn, **draw 5**, hand cap 10. Block resets at the start of the hero's turn. Weak and Vulnerable tick down by one each turn.
- Tap a card to play it (cost in Cores). Tap **End Turn** when done. No drag anywhere.
- One wild per fight for pre-readers. Wild HP is scaled ×0.6 and wild damage ×0.52 from the roster's base values (wilds have 8 HP at minimum, hits deal 2 at minimum). Elites get `floor(floor/2)` extra base HP; normals get `floor(floor/3)`.
- Wilds cycle a fixed intent pattern. The current intent shows as an icon plus number: **Hit**, **Hide** (block), **Grow** (strength), **Trick** (Weak or Vulnerable on the hero), **Hit & hide**.
- Hero attacks: `damage + strength`, ×0.75 if Weak, ×1.5 against a Vulnerable wild, minus wild Block.
- **Titan fight** opens with a picture quiz. Correct → the Titan is Vulnerable for 2 turns.
- Victory: a **reward** offers **one** card (take or skip). Pre-readers get one choice, not three.

### Quizzes
- Every quiz is a picture question with **three picture answers** and a voice line for the prompt and each answer. The prompt is spoken on open; a speaker button repeats it.
- A **quiz card** plays its base effect, then opens a quiz. Correct → the card's bonus effect fires. Wrong → nothing more; the explanation is spoken.
- Quiz selection prefers the species' subject 70% of the time and never repeats the previous question id.
- Some quizzes carry a **sticker**. A correct answer records that sticker's souvenir key on the climb log.

### Crystal, treasure, camp
- **Crystal** node: a quiz event. Correct → a souvenir. Wrong → an encouraging line, nothing lost.
- **Treasure** node: a souvenir from the climb treasure pool, rarity rolled from the seeded RNG (70/25/5 common/uncommon/rare, same as adventures).
- **Camp**: choose **Rest** (heal 40% of max Hearts, rounded down) or **Glow** (pick one card in the deck to upgrade). Upgraded cards show a glow ring.

### Card faces
Every card in slice 1 is expressible as **icon plus number**: damage (with an optional ×N), Block, draw, heal, Cores. Quiz cards carry a crystal badge. Cards that would need words (inflicting Weak, conditional effects) are not in the slice-1 catalog even though the engine supports them.

## Content (static, authored, in code)

All catalogs live in `src/features/climb/content/` and are passed into the engine. The engine never imports content.

### Species decks — `decks.ts`
| Species | Subject | Starter deck |
|---|---|---|
| gearwolf | counting | 5× Gear Bite (1 Core, 6 dmg) · 4× Core Guard (1, 5 Block) · 1× Crystal Carry (1, 4 dmg, quiz → +4 Block) |
| sabertiger | shapes | 5× Saber Slash (1, 6 dmg) · 4× Stripe Guard (1, 5 Block) · 1× Ember Pounce (1, 4 dmg, quiz → +4 dmg) |
| tideturtle | animals | 5× Tide Shot (1, 6 dmg) · 5× Shell Guard (1, 6 Block) · 1× Tide Bloom (1, 4 Block, quiz → heal 5) |
| windrabbit | letters | 5× Gale Peck (1, 6 dmg) · 4× Wind Wall (1, 5 Block) · 1× Story Core (1, draw 2, quiz → 6 dmg) |
| anything else | counting | the gearwolf deck |

Only gearwolf and sabertiger have sprite packs today; the others render their emoji through `CBSprite`'s fallback exactly as the Creature page already does. Subject ids are `counting | shapes | letters | animals`.

### Reward pool — `cards.ts`
Twelve commons, all icon-plus-number: Riddle Jab (0, 4 dmg), Spark Bolt (1, 7 dmg, quiz → +4), Deep Breath (1, 8 Block), Recess (0, 3 Block, draw 1), Study Hall (1, draw 2), Double Tap (1, 3 dmg ×2), Big Swing (2, 11 dmg, quiz → +5), Cozy Nap (1, heal 6), Iron Shell (2, 12 Block), Quick Paws (0, draw 1), Core Spark (1, +1 Core next turn), Brave Heart (1, 5 dmg, 3 Block). Each has an upgraded form. Names are Leon's to change.

### Wild roster — `wilds.ts`
Eight rogue clockwork animals, shaped like `CreatureSpecies` (key, name, emoji, accent) plus `maxHp`, `pattern`, `tier`:

| Key | Name | Emoji | Tier | Base HP | Pattern |
|---|---|---|---|---|---|
| scrapmouse | Scrapmouse | 🐭 | normal | 18 | Hit 5 · Hit 7 · Hide 6 |
| sparkmoth | Sparkmoth | 🦋 | normal | 13 | Hit 4 · Hide 7 · Hit 5 |
| tinfrog | Tinfrog | 🐸 | normal | 22 | Hit 6 · Trick (Weak 1) · Hit 8 |
| gearbat | Gearbat | 🦇 | normal | 20 | Hit 4×2 · Hit 7 · Hide 5 |
| boltboar | Boltboar | 🐗 | normal | 28 | Hit 8 · Grow 2 · Hit 10 |
| geckoshard | Geckoshard | 🦎 | elite | 42 | Hit 10 · Hit 7 & hide 8 · Trick (Vulnerable 2) · Hit 12 |
| stormowl | Storm Owl | 🦉 | elite | 46 | Hit 6×2 · Hide 12 · Hit 14 · Grow 2 |
| origin-titan | Origin Titan | 🐲 | titan | 92 | Hit 11 · Hit 7×2 · Hit 9 & hide 10 · Grow 2 · Hit 16 |

Pixel art drops in at `public/sprites/wilds/<key>/idle.png` (128×128 × 8, per the sprite bible) and is picked up by the same `CBSprite` fallback rule as companions.

### Quizzes — `quizzes.ts`
The Grok prototype's 28 pre-reader picture questions, ported: counting (how many, one more, which pile has more), shapes and colours, first letters and sounds, animals and their sounds/homes. Picture kinds: `count`, `shape`, `num`, `letter`, `color`, `size`, `emoji`. Every choice has a `picture` and a `voice` string. Growing this catalog is content work with no engine change.

### Souvenirs — `souvenirs.ts`
`CLIMB_SOUVENIRS`: the twelve quiz stickers (apple, star, heart, five, triangle, cat, hat, sun, fish, frog, bird, moon) as `Souvenir` rows, plus a treasure pool of eight (four common, two uncommon, two rare) themed to the climb (cog, brass key, crystal shard, Titan scale…). Keys are unique across `CLIMB_SOUVENIRS` **and** every destination's pool (tested). Emoji-first with optional `spriteUrl`, same as adventures.

## Data model (derived, never stored)

Two localStorage keys, on the `usePersistentState` seam like everything else, typed 1:1 for the future `climb_run` / `climb_log` tables.

```ts
/** The one in-flight climb. Null when nothing is in progress. Mutable by design: it is a snapshot, not history. */
interface ClimbRunDoc {
  logId: string          // points at the ClimbLogEntry this run belongs to
  run: RunState          // hearts, deck, hopes left, rng state, floor, node, visited, stats
  map: ClimbMap
  combat: CombatState | null
  screen: 'map' | 'fight' | 'reward' | 'crystal' | 'treasure' | 'camp' | 'postcard'
  tutorialStep: number   // 0 = glow first card, 1 = glow End Turn, 2 = done
}

/** Append-only. One row per climb started. Everything historical derives from this list. */
interface ClimbLogEntry {
  id: string
  childId: string
  creatureId: string
  speciesKey: string
  seed: string
  startedAt: string              // ISO — counts as a departure for charges
  endedAt?: string
  outcome?: 'won' | 'lost' | 'abandoned'
  starsAwarded: number           // 0 until a win is recorded, then CLIMB_WIN_STARS, written once
  souvenirKeys: string[]         // appended as found; kept on loss
  quizzesAsked: number
  quizzesCorrect: number
}
```

Derived, never stored: charges (from blocks, adventures **and** climb starts), wins and climb counts (from the log), the sticker collection (souvenir keys across the log), keepsake shelf contents (adventures ∪ climb log).

**Why souvenir keys are stored, not seed-derived.** Adventures derive their souvenir from the seed because the pool is fixed at departure. Climb souvenirs depend on which quizzes the child answered correctly, which is player input, so the resolved keys are the fact. The adventures spec already listed "persist resolved souvenir keys" as a follow-up; this is the pattern it will adopt.

## Architecture

```
src/lib/climb/
  config.ts        constants: floors, cores, draw, hopes, scaling, CLIMB_WIN_STARS
  rng.ts           mulberry32 + helpers (pick, shuffle, range) — ported
  map.ts           generateMap(rng, config) → ClimbMap; reachable(); invariants
  combat.ts        startFight, playCard, resolveQuiz, endTurn, wildAct — pure state → state
  run.ts           climbReducer(doc, action, content) → doc; startClimb(); outcome derivation
  types.ts         RunState, CombatState, ClimbMap, Intent, Effect, CardDef, WildDef, QuizDef, ClimbContent
src/lib/adventure.ts
  availableCharges(..., departures: Departure[], creatureId)   // was adventures; Departure = { creatureId, departedAt }
src/hooks/useClimb.ts
  persisted st_climb_run + st_climb_log; start(childId) / dispatch(action) / abandon();
  on 'won': addBonusStars once, stamp the log entry
src/features/climb/
  ClimbPage.tsx    route /climb, fullscreen (mounted beside Shell, not inside it)
  Lobby.tsx        who is playing, companion, charges, START / CONTINUE
  MapView.tsx      six floors, two lanes, companion run clip walking the path
  FightView.tsx    wild panel, hero panel (Hearts bar, three Core gems), hand, End Turn
  QuizSheet.tsx    picture prompt, three picture answers, speaker button
  CampView.tsx     Rest / Glow
  ClimbPostcard.tsx  result: celebrate or sad clip, stars, souvenirs, WELCOME HOME
  PauseSheet.tsx   Continue / Exit to Creature / Abandon (confirm) / mute
  content/         cards.ts, decks.ts, wilds.ts, quizzes.ts, souvenirs.ts (+ registry tests)
src/lib/speech.ts  speak(text) over the Web Speech API; en-AU voice preferred; no-op when sound is off or the API is missing
```

**Engine contract.** Every engine function is `(state, action, content) → state` with no React, no persistence and no imports from `features/`. Content arrives as a `ClimbContent` bundle `{ cards, decks, wilds, quizzes, souvenirs }` built once by the feature. This is the `AdventureContent` pattern.

**Hook contract.** `useClimb()` returns `{ doc, log, start, dispatch, abandon, souvenirsFor(childId), statsFor(childId) }`. `start(childId)` reads `creatureFor(childId)`, mints seed and log entry, appends to `st_climb_log`, writes `st_climb_run`. `dispatch` runs the reducer and persists. When the reducer yields `outcome: 'won'` the hook calls `stars.addBonusStars(childId, CLIMB_WIN_STARS, dowOf(), todayIso())` **once**, guarded by `starsAwarded === 0` on the entry, then stamps `starsAwarded`, `endedAt` and `outcome`. Spend accounting is not involved: a climb spends a charge, not stars, so no `SpendKind` is added.

**Creature page changes.** A CLIMB button beside SEND OFF, gated as described under charge rules. `availableCharges` callers pass `[...adventures, ...climbStarts]`. `KeepsakeShelf` changes from `{ adventures, creatureId, nowIso }` to a flat `{ souvenirs: Souvenir[] }`; the page composes adventure-derived and climb-derived lists. Existing shelf tests are updated, not deleted.

**Registration.** `MiniAppId` gains `'climb'`; `ALL_MINI_APPS`, `MINI_APP_NAV` (`{ id: 'climb', label: 'Climb', icon: '🗻', path: '/climb' }`), `MINI_APP_LABELS` and a route in `App.tsx`. The route is a sibling of the Shell route under `RequireAuth`, so the climb owns the whole viewport; its only exit navigates to `/creature`. The `app_settings.enabled_mini_apps` default in SQL is updated when the Supabase cutover lands, not now.

## Visual and pre-reader rules

- **MC-native.** `mcPanel`, 2px `mc-ink` borders, soft shadow, 12px corners, `hashStr` rotation capped at ±1.5°. No Comic Book ink, halftone or hard shadows anywhere in the climb. Typography uses the `--font-display` / `--font-body` tokens as they stand; this slice loads no font.
- **Companion.** `CBSprite`, integer scale, `image-rendering: pixelated`, no border. `locoClipFor(run)` walking the map, `idle` in fights, `celebrate` on a win, `sad` on a loss. Species accent from the registry tints the hero panel.
- **Wilds.** Emoji in a plain circle on the wild's accent until sprites land. The wild panel shows name, Hearts bar and the intent icon plus number.
- **Layout.** iPad landscape first: wild across the top, hero panel with Hearts bar and three Core gems in the middle, hand along the bottom. Portrait stacks the same order. Every tap target is at least 64px; hand cards at least 96px tall.
- **Picture first** (pre-reader juice spec). Nothing the child must act on is text-only. Intents are icon + number, Hearts a bar, Cores gems, card faces icon + number. Text labels are decoration.
- **Voice.** Prompts and answers are spoken on open with a speaker button to repeat. Tutorial lines are spoken once. All behind the existing sound toggle; a mute control lives on the pause sheet since the header is hidden.
- **Tutorial.** First climb only: the first playable card glows until tapped, then End Turn glows until tapped. Persisted on the run doc.
- **Three intensity tiers.** Card play: `pop`, hit flash on the wild. Floor won: `tada`, companion `celebrate` for a second, path segment lights. Climb won: `fanfare`, `CBConfetti`, postcard. Defeat: `nope` once, companion `sad`, postcard with an encouraging line.
- **Reduced motion.** Sprites hold frame 0 (CBSprite already does), no confetti, path lighting is instant.
- **No drag.** Tap-to-play only, matching the repo's standing decision.

## Testing

TDD for everything in `src/lib/climb/` and the `availableCharges` change. Registry-integrity tests for content. Page tests through `AppProviders` with seeded localStorage, the `FocusPage.test.tsx` shape.

**Engine**
- Map: six floors; two lanes on 1–4; every node reachable from the gate; Titan reachable from every node; camp on 3 and elite on 4; same seed → identical map.
- Fight: playing a card spends Cores and applies effects; Block absorbs and resets; Weak/Vulnerable scale and tick; intents cycle; wild scaling produces the configured minimums; Titan quiz applies Vulnerable 2.
- Run: hope triggers at 0 Hearts and decrements; second wrong hope → `lost`; Titan defeat → `won`; reward take/skip; camp Rest heals 40% rounded down; Glow upgrades exactly one card; same seed and same actions → identical state.
- Charges: departures from adventures and climbs both subtract; a climb start today reduces charges by one; yesterday's does not.

**Content**
- Every card has an icon, a cost, non-empty effects and an upgraded form; every effect kind is in the picture-expressible set.
- Every species deck references existing cards; unknown species falls back to gearwolf.
- Every wild has a non-empty pattern, a tier and an emoji; exactly one titan.
- Every quiz has three choices each with `picture` and `voice`, a valid answer index, and a voice prompt; sticker ids resolve to `CLIMB_SOUVENIRS`.
- Souvenir keys are unique across `CLIMB_SOUVENIRS` and all `DESTINATIONS`.

**Feature**
- Lobby with zero charges: START disabled with the hint; with one charge: enabled.
- START appends a log entry and the Creature page's charge count drops by one.
- CLIMB is disabled while a trip is active; SEND OFF is disabled while a climb is active.
- A won climb awards `CLIMB_WIN_STARS` exactly once (re-render, reload, and repeat dispatch do not award again) and the jar for that child shows it.
- A lost climb awards nothing and keeps found souvenirs on the shelf.
- Abandon records `abandoned` and does not refund the charge.
- Reduced motion: no confetti element renders on a win.

Required checks before PR: `npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Out of scope (deferred, not designed out)

- Shop, snacks and relic buying (engine paths deleted in the port, easy to restore).
- The 6–7 and 8+ bands and their text quizzes.
- Stars per correct quiz; care state affecting the climb (both considered and declined for slice 1).
- Befriending wilds, new companions, per-child inventory (slice 2).
- Crystal forms, world backdrops, the human hero (slice 3).
- Pixel art for wilds, cards and scenes (drop-in paths exist; the sprite bible governs).
- Supabase tables, RLS tests and the `enabled_mini_apps` default migration (land with the cutover).
- Multiplayer, leaderboards, anything outside the household iPad.

## Tunables to revisit after the first play-test

`FLOORS = 6`, `HOPES = 2`, `CLIMB_WIN_STARS = 5`, `WILD_HP_SCALE = 0.6`, `WILD_DMG_SCALE = 0.52`, `HERO_HP_BONUS = 10`, `REST_HEAL_PCT = 0.4`, `HOPE_HEARTS = 14`, `REWARD_CHOICES = 1`. All in `src/lib/climb/config.ts`.

## Rollout

- Branch `leon/pp-climb-mini-app` off `main`. Medium risk: `src/` only, no `supabase/`, no secrets.
- Build order: engine port with tests → content catalogs with registry tests → hook, registration and lobby → map, fight, quiz, camp, postcard views with juice → Creature page button, charges and shelf → iPad-viewport QA in the browser.
- `auto_merge_enabled` is `false` in `.agent-loop/project.yml`, so the PR stops for Leon unless he flips it. This feature is built directly in this repo with dev-loop, not through the Notion delivery pipeline, which has only its baseline plan landed.
