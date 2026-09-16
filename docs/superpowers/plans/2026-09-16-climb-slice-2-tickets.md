# The Climb, slice 2 — Bonds tickets

**Spec:** `docs/superpowers/specs/2026-09-09-climb-slice-2-bonds-design.md`
**Milestone:** GitHub "Climb · slice 2 — Bonds built" (mirror to Linear BAK-* when authenticated; branch names then follow `leon/pp-<ticket>-<slug>`)
**Branch:** all tickets land on `leon/pp-climb-slice-2-bonds`, cut from `main` once slice 1 (`leon/pp-climb-mini-app`, C1–C14) has merged and been play-tested once, as separate commits or as stacked branches off it if worked in parallel. Max one builder at a time per `.agent-loop/project.yml`.

Every ticket: TDD for pure logic, registry tests for content, page tests through `AppProviders` with seeded localStorage — the slice-1 shape. D12 adds an RLS test per new table once the Supabase cutover lands. Required checks before any PR: `npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

Dependency graph:

```
C2 ──► C3 ──► D1 ──► D2 ──┐
C4 ──► C5 ────────────────┼──► D3 ──┐
C6 ────────────► D4 ──────┼─────────┼──► D6 ──┐
C13 ───────────────────────────────┴─────────┤
                                                │
C11 ──────────────► D7 ────────────────────────┤
C12 + D1 + D2 ──────► D9 ────────────────────────┼──► D11
C7 ──► D8 ◄── D5 ───────────────────────────────┤
C8 ──────────────────► D10 ─────────────────────┘

D1 + D4 + D5 ──► D12   (SQL + RLS only; execution gated on the Supabase cutover, BAK-141)

Art track — runs beside the code milestone, never blocks it:
C5 ──► A1        C4 + D3 ──► A2        A3 (no code dependency)        A4 (no code dependency)
```

---

## D1 · Engine: lingering roll, bond quiz kind, perks options

**Why.** Bond moments (B1) and bond-level perks (B4) are gameplay math, not UI, and the engine contract requires them to be provable in isolation: "no React, no persistence, no imports from `features/`."

**Scope.**
- `src/lib/climb/combat.ts`: on a wild's defeat, roll `linger` from the run RNG at 25% (normal) / 60% (elite) / 100% (Titan), skipped when `run.alreadyFriends` includes the wild's key; a lingering wild opens `resolveQuiz(kind: 'card' | 'titan' | 'hope' | 'bond')`; correct `'bond'` appends the wild's key to `run.befriendedKeys`; wrong ends the fight, no penalty. The Titan's `'bond'` quiz is reachable only after the win postcard's stars line is queued.
- `src/lib/climb/run.ts`: `startClimb`'s options gain `perks: { rewardChoices?: number; extraHope?: boolean; startingBlock?: number; titanVulnerable?: number }` and `alreadyFriends: string[]`; the reward screen and hope check read these over the raw config constants when present.
- `src/lib/climb/types.ts`: `RunState` gains `alreadyFriends: string[]` and `befriendedKeys: string[]`; `ClimbLogEntry` gains `befriendedKeys: string[]`.
- `src/hooks/useClimb.ts`: on `dismissPostcard`, copies `doc.run.befriendedKeys` onto the matching log entry — the same append-on-resolve pattern already used for `souvenirKeys`.

**Tests.** Linger roll matches each tier's rate over 1000 seeds; a key in `alreadyFriends` never lingers; the Titan's `'bond'` quiz is unreachable before the stars line; correct `'bond'` appends exactly one key, wrong appends none; `perks.rewardChoices` raises the reward screen's card count; `perks.extraHope` adds one hope; `perks.startingBlock` seeds `CombatState.block` at fight start; `perks.titanVulnerable` stacks with the Titan's own quiz Vulnerable; `useClimb` copies `befriendedKeys` onto the log entry once, on dismiss.

**Files.** `src/lib/climb/{combat,run,types}.ts` + `combat.test.ts`, `run.test.ts`; `src/hooks/useClimb.ts` + `useClimb.test.tsx`.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C2, C3

---

## D2 · `lib/friends` + `lib/bond`

**Why.** The Companion Album (B2) and Bond level (B4) are both pure derivations over the climb log, care log and adventures, matching `src/lib/stars.ts`'s pattern so the UI (D6) stays a thin renderer.

**Scope.**
- `src/lib/friends.ts`: `friendsFor(log: ClimbLogEntry[], childId: string): FriendEntry[]` returning `{ key, firstAt, meetCount }` per wild key across the union of that child's entries' `befriendedKeys`, ordered by first-met.
- `src/lib/bond.ts`: `bondPointsFor(creature, log, careEvents, adventures): number` implementing `climbsStarted×1 + climbsWon×3 + quizzesCorrect×1 + careEvents×1 + friendsMade×2 + adventuresReturned×2`; `bondLevelFor(points): number` over thresholds `[10, 25, 50, 90]` → levels 1–5; `perksFor(level): BondPerks` returning the B4 table's one new perk per level (2 → `rewardChoices: 2`, 3 → `extraHope: true`, 4 → `startingBlock: 3`, 5 → `titanVulnerable: 1`).

**Tests.** `friendsFor` unions across entries, counts meets, and is stable-ordered by first-met; an empty log returns `[]`; `bondPointsFor` sums each term exactly on fixture logs; `bondLevelFor` steps at each threshold boundary (9→1, 10→2, 24→2, 25→3, 49→3, 50→4, 89→4, 90→5); `perksFor` returns `{}` at level 1 and exactly the level's own perk thereafter, never cumulative duplicates.

**Files.** `src/lib/{friends,bond}.ts` + `friends.test.ts`, `bond.test.ts`.
**Labels.** `climb` `feature` `risk:low`. **Depends on.** D1

---

## D3 · `content/allies` + `content/stories` + words quiz pool

**Why.** Ally cards (B3) and reader-mode content (B6) are authored catalogs, not new mechanics, so they follow the C4/C5 registry-test pattern rather than growing the engine.

**Scope.**
- `src/features/climb/content/allies.ts`: one `CardDef` per wild keyed by wild key (Scrap Nibble, Moth Dust, Frog Hop, Echo Screech, Boar Charge, Shard Skin, Owl Sight, Titan Roar, per the B3 table); `allyCardsFor(friends: FriendEntry[]): CardDef[]` mapping friend keys to their card, deduped.
- `src/features/climb/content/stories.ts`: `WIN_STORIES` / `LOSS_STORIES`, 8 templates each with `{name}`, `{wild}`, `{friend}` slots; `postcardStoryFor(seed, outcome, slots): string`, append-only index picked by `hashStr` (mirrors `storyFor` in `src/lib/adventure.ts`).
- `src/features/climb/content/quizzes.ts`: add the Grok prototype's 34 easy text questions as a `words` pool beside the existing picture pool; `pickQuiz(rng, { subject, avoidId, level })` selects from the matching pool.
- `src/hooks/useClimb.ts`'s `start()`: builds the content bundle's `cards` as `CARDS ∪ allyCardsFor(friendsFor(log, childId))` before calling `startClimb`.

**Tests (registry).** Every ally card has a non-empty effect and carries its wild's emoji badge; `allyCardsFor` never returns two cards for the same wild; every story slot resolves for a sample name/wild/friend and never repeats the previous index for the same outcome within one climb; every `words` quiz has three text choices with voice lines and a valid answer index; `pickQuiz(..., { level: 'words' })` never returns a `pictures`-pool id.

**Files.** `src/features/climb/content/{allies,stories,quizzes}.ts` + tests; `src/hooks/useClimb.ts` update.
**Labels.** `climb` `content` `risk:low`. **Depends on.** C4, C5, D2

---

## D4 · Multi-companion data + `useCreature` API + charges per child

**Why.** B5 turns "one creature per child" into "several, one active," which changes `useCreature`'s public shape and the charge derivation every caller of `availableCharges` relies on.

**Scope.**
- `src/hooks/useCreature.ts`: `adopt(childId, speciesKey, name)` allows a second-plus creature per child, refusing when the species is not flagged art-ready (new `artStatus: 'ready' | 'partial' | 'missing'` field on `CreatureSpecies` in `species.ts`, mirroring each pack's `manifest.json`; only gearwolf and sabertiger are `ready` today) or when a creature for that child was created within the last 7 days; new `st_active_creature: Record<string, string>` (`usePersistentState`); `creaturesFor(childId): Creature[]`, `activeCreatureFor(childId): Creature | undefined`, `setActive(childId, creatureId)`; `creatureFor(childId)` becomes an alias for `activeCreatureFor` so slice-1 callers are unaffected.
- `src/lib/adventure.ts`: `availableCharges(activities, completions, childId, date, dayOfWeek, departures: Departure[], creatureIds: string[])` — departures filtered by `creatureIds.includes(d.creatureId)`.

**Tests.** A second `adopt` for a not-`ready` species is a no-op; a second `adopt` within 7 days of the first is a no-op, day 8 succeeds; `creaturesFor` returns every creature for a child, oldest first; `activeCreatureFor` defaults to the first creature absent an `st_active_creature` entry; `setActive` persists across remount; `availableCharges` sums departures across every id in `creatureIds`.

**Files.** `src/hooks/useCreature.ts` + test, `src/lib/adventure.ts` + test updates.
**Labels.** `climb` `feature` `refactor` `risk:medium`. **Depends on.** C6

---

## D5 · Family HQ: quiz level and voice toggles

**Why.** B6's reader mode and B7's per-child voice-off switch are both parent-set preferences on `Child`, and Family HQ's HEROES tab is already the per-child settings surface (`HeroEditorModal`).

**Scope.**
- `src/types.ts`: `Child` gains `quizLevel?: 'pictures' | 'words'` (reads as `'pictures'` when absent) and `voiceEnabled?: boolean` (reads as `true` when absent).
- `src/features/family-hq/HeroEditorModal.tsx`: two parent-mode-only controls — a Pictures/Words segmented toggle bound to `quizLevel`, a Voice on/off switch bound to `voiceEnabled` — saved through the existing `onSave(input)` path.
- `src/features/family-hq/FamilyHqPage.tsx`: the HEROES tile shows the current quiz level as a small badge (🖼️/🔤) next to the hero's name.

**Tests.** A child with no `quizLevel` reads as `'pictures'`; toggling to Words and saving persists and survives remount; both toggles are absent (not merely disabled) outside parent mode; `voiceEnabled` defaults to on and persists off once toggled.

**Files.** `src/types.ts`, `src/features/family-hq/{HeroEditorModal,FamilyHqPage}.tsx` + test updates.
**Labels.** `climb` `feature` `risk:low`. **Depends on.** —

---

## D6 · Creature page: album, switcher, bond badge

**Why.** B2's Companion Album and B5's companion switcher both live on the Creature page, and B4's bond badge decorates it too — this is the one ticket where a child sees everything slice 2 gave them in one place.

**Scope.**
- `src/features/creature/FriendsAlbum.tsx`: an `mcPanel` titled FRIENDS below the keepsake shelf; one tile per `friendsFor` entry (emoji, name, meet count, heart); un-met wilds render as grey `?` silhouettes; tapping a tile speaks the name and shows its `allies.ts` card.
- `src/features/creature/CompanionSwitcher.tsx`: a row of `CBSprite` idles, one per `creaturesFor(child.id)`, plus an ADOPT tile (parent-mode only, disabled with a tooltip when the weekly cap or no `ready` species applies); tapping a companion calls `setActive`.
- `src/features/creature/BondBadge.tsx`: renders the B4 badge (🤍/💙/💚/💛/💖 + label) for `bondLevelFor(bondPointsFor(...))`.
- `CreaturePage.tsx` composes all three beside the existing SEND OFF / CLIMB row for the active creature.

**Tests.** Empty album shows eight silhouettes; a friend tile speaks its name and opens its card; switcher renders one tile per creature and switching updates the page's active creature and stats; ADOPT is disabled with the cap-reached hint inside the weekly window; `BondBadge` shows the right badge at each of the five thresholds.

**Files.** `src/features/creature/{FriendsAlbum,CompanionSwitcher,BondBadge,CreaturePage}.tsx` + tests.
**Labels.** `climb` `feature` `polish` `risk:medium`. **Depends on.** D2, D3, D4, C13

---

## D7 · Fight juice: wind-up, pops, arc, fan, statuses

**Why.** B7's fight-side polish is what a first play-test will demand loudest — the shipped `FightView` (C11) proves the mechanics but telegraphs nothing and shows no Weak/Vulnerable state.

**Scope.**
- `FightView.tsx`: a 250 ms scale-pulse wind-up on the wild panel before its intent resolves; damage/Block number pops (`translate` + `opacity`, red/blue) fading over 600 ms, static under reduced motion; a played card lifts and arcs to its target then fades; hand re-fans with `translate` only, tapped card raised above its neighbours; status icons for Weak/Vulnerable on both panels with a spoken one-word line the first time each appears in a climb.
- `CardFace.tsx`: overlapping shallow-arc hand layout so six cards fit at iPad-portrait width, each still ≥ 96 px tall / 64 px wide.

**Tests.** The wind-up class is present pre-resolve and absent under reduced motion; a damage pop is the red variant, a Block pop the blue variant, both static under reduced motion; the card-arc transition fires exactly once per `playCard`; the Weak/Vulnerable spoken line fires once per status per climb, not on re-render; six cards in hand all measure ≥ 96×64.

**Files.** `src/features/climb/{FightView,CardFace}.tsx` + test updates.
**Labels.** `climb` `feature` `polish` `risk:medium`. **Depends on.** C11

---

## D8 · Sounds + voice preload

**Why.** B7 extends `CBSound` with the fight's missing cues and fixes the iPad-Safari cold start where the first spoken line is swallowed — both small, self-contained additions to already-shipped primitives.

**Scope.**
- `src/lib/audio.ts`: `Cue` gains `'hit' | 'block' | 'draw' | 'hurt' | 'levelup'`, each a procedural WebAudio entry in `cues`, same shape as the existing set, gated by `CBSound.enabled`.
- `src/lib/speech.ts`: a near-zero-volume warm-up utterance on lobby open, preloading `en-AU`/`en-GB`/`en` voices before the first real line; `speak` also checks `child.voiceEnabled` (D5) before speaking.
- `src/features/climb/Lobby.tsx`: fires the warm-up once per lobby mount.

**Tests.** Each new cue calls `AudioContext.createOscillator` when enabled and not at all when `CBSound.enabled` is false; the warm-up utterance fires once on lobby mount at near-zero gain; `speak` no-ops when `voiceEnabled` is `false` even with the global sound toggle on.

**Files.** `src/lib/audio.ts`, `src/lib/speech.ts`, `src/features/climb/Lobby.tsx` + test updates.
**Labels.** `climb` `feature` `risk:low`. **Depends on.** C7, D5

---

## D9 · Postcard stories + level-up

**Why.** B7's postcard stories and B4's level-up announcement both land on the one screen a child sees at climb's end, and both need the hook to know what the engine doesn't: which story to speak and whether a bond threshold was crossed.

**Scope.**
- `src/hooks/useClimb.ts`: on `dismissPostcard`, compares `bondLevelFor` before and after the just-finished entry is folded in; on a rise, stamps `doc.levelUp: { from, to }` before the doc is cleared, so `ClimbPostcard` can read it in the same render.
- `src/features/climb/ClimbPostcard.tsx`: speaks `postcardStoryFor(seed, outcome, { name, wild, friend })` on open; on a level-up, adds `fanfare`, a `BondBadge` stamp at the new level and a spoken "Level up!" line, shown after the existing win/loss content, never mid-fight.

**Tests.** A won climb's postcard speaks a win story with slots filled from that climb; a lost climb speaks a loss story; the level-up badge and fanfare appear exactly once when `bondPointsFor` crosses a threshold across the climb and not otherwise; dismissing the postcard clears `levelUp` with the rest of the doc.

**Files.** `src/hooks/useClimb.ts`, `src/features/climb/ClimbPostcard.tsx` + test updates.
**Labels.** `climb` `feature` `polish` `risk:medium`. **Depends on.** D1, D2, C12

---

## D10 · Quests rail emote

**Why.** B7's rail emote is the one piece of slice 2 visible outside the Climb mini-app, on the Quests page's Mission Strip, so a sibling who didn't climb still sees that something happened.

**Scope.**
- `src/features/quests/MissionStrip.tsx`: after a won climb, that child's `MissionStripTraveler` plays its `celebrate` clip once (the prop `CBCompanionJourney` already accepts) and shows a 🏔️ speech bubble until the next task for that child is tapped, then clears.
- Source of truth is `useClimb().log` filtered to `outcome === 'won'` entries newer than a last-seen marker persisted in `st_climb_rail_seen: Record<childId, string>` (last acknowledged log id, so a reload doesn't replay an old celebration).

**Tests.** A newly-won climb shows the celebrate clip and bubble for that child only; tapping any task for that child clears the bubble and advances the seen marker; re-rendering the same won climb without a task tap keeps the bubble; a sibling's won climb does not show on this child's traveler.

**Files.** `src/features/quests/MissionStrip.tsx` + test.
**Labels.** `climb` `feature` `polish` `risk:low`. **Depends on.** C8

---

## D11 · Accessibility and tunables pass

**Why.** Mirrors slice 1's C14: the spec's B7 accessibility rules and the post-play-test tunable review are acceptance criteria only a running app, and a play-tested tuning note, can prove.

**Scope.** Drive the dev server at 1024×768, 768×1024 and 390×844 as C14 did, now covering every slice-2 screen (album, switcher, fight juice, postcard, lobby voice warm-up). Verify: every intent icon distinct by shape as well as colour; the Hearts bar has a text alternative; `QuizSheet` returns focus to the card that opened it; every tap target ≥ 64 px after the D7 hand-fan lands. Record a tuning pass over `src/lib/climb/config.ts` and `src/lib/bond.ts`'s thresholds from the slice-1 play-test note, landing any constant change as its own commit with the reasoning in the message.

**Tests.** Reduced motion disables wind-up, arcs and pops (D7); new sounds are silent when muted (D8); the rail emote (D10) appears once after a win and clears on the next task tap; a layout test at 768 px asserts every fight/album/switcher tap target ≥ 64 px.

**Acceptance.** Screenshots at the three viewports attached to the PR; console clean; all required checks green; a written tuning note covering any changed constant and its reasoning, recorded in `.agent-loop/runs/<run-id>/verification.md`.

**Files.** No source changes expected beyond tuning constants and fixes filed as their own commits.
**Labels.** `climb` `polish` `tests` `risk:low`. **Depends on.** D6, D7, D8, D9, D10

---

## D12 · Persistence: SQL + RLS tests (Supabase cutover-gated)

**Why.** B9 specifies the schema now so the Supabase cutover migration (BAK-141 lineage) can include slice 2 in one pass. Nothing in this ticket runs against a live database — it ships SQL and RLS tests only, reviewed again at cutover time against whatever slice-1's own `climb_log` / `climb_run` migration actually shipped, behind the same flag that gates the rest of the cutover.

**Scope.**
- `supabase/migrations/`: extend `climb_log` with `befriended_keys text[] not null default '{}'` alongside the slice-1 columns, plus the `climb_run` table (unchanged shape from B9).
- `alter table child add column quiz_level text not null default 'pictures' check (quiz_level in ('pictures','words'))` and `add column voice_enabled boolean not null default true`.
- `active_creature` table: `family_id, child_id, creature_id`, primary key `(family_id, child_id)`.
- `app_settings.enabled_mini_apps` default gains `'climb'` if slice 1's own migration hasn't already added it.

**Tests.** An RLS test per table proving a different family cannot select/insert/update/delete its rows; a migration idempotency check (running it twice does not error); `quiz_level` and the new booleans reject values outside their check constraints.

**Files.** `supabase/migrations/<timestamp>_climb_bonds.sql`, `supabase/tests/climb-bonds-rls.test.ts` (the repo's vitest RLS format, see `supabase/tests/foundation-rls.test.ts`).
**Labels.** `climb` `tests` `risk:medium`. **Depends on.** D1, D4, D5

---

## A1 · Wild idle strips (eight wilds)

**Why.** B8.1: pixel idle strips for the eight wilds, replacing the emoji circles once each is signed off, per Decision 5's default — key poses now, full strips after the play-test.

**Scope.**
- For each wild (`scrapmouse`, `sparkmoth`, `tinfrog`, `gearbat`, `boltboar`, `geckoshard`, `stormowl`, `origin-titan`): a side-right 64×64 key pose per the Creature brief in `docs/artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md` (§14), assigning body plans from its §4 table (`quad`: scrapmouse, boltboar, geckoshard; `hopper`: tinfrog; `flyer`: sparkmoth, gearbat, stormowl; `dino-quad`: origin-titan).
- Key poses ship first for sign-off against the bible's §12 match checklist.
- Each 8-frame idle strip (128×128 × 8) ships only after slice 1's play-test (C14) confirms the roster names, dropped in at `public/sprites/wilds/<key>/idle.png` with a `public/sprites/wilds/<key>/manifest.json` (same shape as `public/sprites/gearwolf/manifest.json`) whose clip `status` flips to `"ready"` once the strip lands.

**Tests (registry).** `wilds.ts`'s `spriteDir` resolves to `/sprites/wilds/<key>/` for all eight; a wild whose `manifest.json` status is not `"ready"` renders the emoji fallback, one flipped to `"ready"` renders the sprite.

**Files.** `public/sprites/wilds/<key>/{key-pose.png, idle.png, manifest.json}` for each of the eight keys.
**Labels.** `climb` `content` `risk:low`. **Depends on.** C5

---

## A2 · Card icon set

**Why.** B8.2: one consistent 32×32 glyph per effect kind and per ally badge, so card faces stop borrowing lucide icons outside the sprite bible's palette — optional, since lucide stays acceptable until this lands.

**Scope.**
- Six 32×32 glyphs — damage, block, draw, heal, core, quiz — per `docs/artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`'s §11 prop rules (brass fitting, steel plate or crystal-chip motif, shared machine palette, no realistic materials).
- One ally badge glyph per wild, carrying that wild's emoji motif.
- Drop-in paths: `public/sprites/icons/cards/<kind>.png`, `public/sprites/icons/allies/<wildKey>.png`.

**Tests (checklist).** Every glyph passes the bible's §12 match checklist (transparent PNG, hard pixels, 1px `INK` outline, correct 32×32 canvas); `CardFace.tsx`'s icon lookup has one entry per effect kind in `cards.ts` and per ally badge in `allies.ts`, falling back to the existing lucide glyph when a PNG is absent.

**Files.** `public/sprites/icons/cards/{damage,block,draw,heal,core,quiz}.png`, `public/sprites/icons/allies/<wildKey>.png` (× 8).
**Labels.** `climb` `content` `risk:low`. **Depends on.** C4, D3

---

## A3 · Cozy backdrop (Gearwood Forest)

**Why.** B8.3: the MC UI spec calls for one neutral backdrop in v1 so sprites stay the highest-contrast thing on screen; this is that one scene, shared by the fight and map screens.

**Scope.**
- A soft, low-contrast Gearwood Forest scene: a CSS gradient using only tokens from `docs/artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`'s §6 shared machine palette (muted toward `FUR_SH` / `STEEL_DK`).
- One 512×512 tile for foreground texture, dropped in at `public/backdrops/gearwood-forest.png`.
- No baked shadow and no parchment frame, per the bible's §5 "never present on a sheet" rule — this scene is background rather than a companion sheet, but keeps the same no-baked-shadow, palette-lock discipline.

**Tests (checklist).** The tile is a transparent-safe PNG at 512×512, tileable on at least one axis; the gradient's stops use only locked-palette tokens; a recorded contrast check confirms wild and companion sprites read at least as clearly against the backdrop as against the current flat MC background colour.

**Files.** `public/backdrops/gearwood-forest.png`; the gradient CSS lives with the consuming component (`MapView.tsx` / `FightView.tsx`) once D7 wires it in.
**Labels.** `climb` `content` `risk:low`. **Depends on.** —

---

## A4 · Bond badges (five heart gems)

**Why.** B8.4: replaces the plain emoji hearts (🤍💙💚💛💖) with five 16×16 heart gems on brass pedestals, so the bond badge reads as part of the same world as the wilds and companions.

**Scope.** Five 16×16 gems per `docs/artifacts/sprite-theme/SPRITE_STYLE_BIBLE.md`'s Crystal brief (§14): faceted gem, brass claw pedestal, 1px `INK` outline, 3 values plus 1 shine, no baked glow bloom. One per B4 level, hue from the bible's §6 crystal catalog or the closest match:
- `bond-1` Newly bonded — white / enamel
- `bond-2` Buddies — blue
- `bond-3` Best friends — green
- `bond-4` Unbreakable — yellow
- `bond-5` Legendary bond — pink / magenta

Drop-in path: `public/sprites/crystals/bond-<level>.png`.

**Tests (checklist).** Each gem passes the bible's §12 match checklist for the 16×16 crystal canvas; `BondBadge.tsx` (D6) falls back to the emoji heart when `bond-<level>.png` is absent and renders the PNG once present, exercised by a component test covering both states.

**Files.** `public/sprites/crystals/bond-{1,2,3,4,5}.png`.
**Labels.** `climb` `content` `risk:low`. **Depends on.** —

## GitHub issues

| Ticket | Issue |
|---|---|
| D1 · Engine: lingering roll, bond quiz kind, perks options | https://github.com/ch-leon/space-tracker/issues/49 |
| D2 · `lib/friends` + `lib/bond` | https://github.com/ch-leon/space-tracker/issues/50 |
| D3 · `content/allies` + `content/stories` + words quiz pool | https://github.com/ch-leon/space-tracker/issues/51 |
| D4 · Multi-companion data + `useCreature` API + charges per child | https://github.com/ch-leon/space-tracker/issues/52 |
| D5 · Family HQ: quiz level and voice toggles | https://github.com/ch-leon/space-tracker/issues/53 |
| D6 · Creature page: album, switcher, bond badge | https://github.com/ch-leon/space-tracker/issues/54 |
| D7 · Fight juice: wind-up, pops, arc, fan, statuses | https://github.com/ch-leon/space-tracker/issues/55 |
| D8 · Sounds + voice preload | https://github.com/ch-leon/space-tracker/issues/56 |
| D9 · Postcard stories + level-up | https://github.com/ch-leon/space-tracker/issues/57 |
| D10 · Quests rail emote | https://github.com/ch-leon/space-tracker/issues/58 |
| D11 · Accessibility and tunables pass | https://github.com/ch-leon/space-tracker/issues/59 |
| D12 · Persistence: SQL + RLS tests (Supabase cutover-gated) | https://github.com/ch-leon/space-tracker/issues/60 |
| A1 · Wild idle strips (eight wilds) | https://github.com/ch-leon/space-tracker/issues/61 |
| A2 · Card icon set | https://github.com/ch-leon/space-tracker/issues/62 |
| A3 · Cozy backdrop (Gearwood Forest) | https://github.com/ch-leon/space-tracker/issues/63 |
| A4 · Bond badges (five heart gems) | https://github.com/ch-leon/space-tracker/issues/64 |
