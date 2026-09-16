# The Climb — slice 1 tickets

**Spec:** `docs/superpowers/specs/2026-09-09-climb-mini-app-design.md`
**Milestone:** GitHub "Climb · slice 1 — playable" (mirror to Linear BAK-* when authenticated; branch names then follow `leon/pp-<ticket>-<slug>`)
**Branch:** all tickets land on `leon/pp-climb-mini-app` as separate commits, or as stacked branches off it if worked in parallel. Max one builder at a time per `.agent-loop/project.yml`.

Every ticket: TDD for pure logic, registry tests for content, page tests through `AppProviders` with seeded localStorage. Required checks before any PR: `npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

Dependency graph:

```
C1 ──► C2 ──► C3 ──┐
C1 ──► C4 ────────┤
C1 ──► C5 ────────┼──► C8 ──► C9 ──► C10, C11, C12 ──► C14
C6 ───────────────┤              └──► C13 ──────────────┘
C7 ───────────────┘
```

---

## C1 · Engine foundations: types, config, rng, map generator

**Why.** Everything else in `src/lib/climb/` builds on these types and on a map generator whose invariants are proven, not assumed.

**Scope.**
- `src/lib/climb/types.ts`: `RunState`, `CombatState`, `ClimbMap`, `ClimbNode`, `NodeKind`, `Intent`, `Effect`, `CardDef`, `CardInstance`, `WildDef`, `QuizDef`, `QuizPicture`, `ClimbContent`, `ClimbRunDoc`, `ClimbLogEntry` exactly as the spec's data model describes.
- `src/lib/climb/config.ts`: `FLOORS = 6`, `LANES = 2`, `CORES = 3`, `DRAW = 5`, `HAND_CAP = 10`, `HOPES = 2`, `HOPE_HEARTS = 14`, `HERO_HP_BONUS = 10`, `WILD_HP_SCALE = 0.6`, `WILD_DMG_SCALE = 0.52`, `WILD_MIN_HP = 8`, `WILD_MIN_HIT = 2`, `REST_HEAL_PCT = 0.4`, `REWARD_CHOICES = 1`, `CLIMB_WIN_STARS = 5`.
- `src/lib/climb/rng.ts`: port `mulberry32`, `pick`, `pickN`, `shuffle`, `range`, `iid` from the Grok prototype; add `advance(state) → { value, state }` so the reducer can persist RNG state.
- `src/lib/climb/map.ts`: `generateMap(rng, config) → ClimbMap` for the pre-reader layout (gate, 4 two-lane floors, Titan) with the per-floor kind rules from the spec; `reachableFrom(map, nodeId)`; `nextChoices(map, run)`.

**Tests (write first).** Six floors; single node on 0 and 5; two lanes on 1–4; camp on 3 and elite on 4; floor-1 lanes are fight or crystal only; every node reachable from the gate; Titan reachable from every node; each node has 1–2 links, all within one lane; same seed → identical map; 200 random seeds all satisfy the invariants.

**Files.** `src/lib/climb/{types,config,rng,map}.ts` + `map.test.ts`, `rng.test.ts`.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** —

---

## C2 · Engine: fight resolution

**Why.** The fight is the game. Port Grok's `combat.ts` as pure `(state, action, content) → state` with no relic, snack or shop paths.

**Scope.** `src/lib/climb/combat.ts`: `startFight(run, wild, rng)`, `canPlay`, `playCard` (spend Cores, resolve effects, open a quiz for quiz cards), `resolveQuiz(kind: card | titan | hope)`, `endTurn` → `wildAct` → hope check → `startHeroTurn`. Effects supported: `damage{amount,times}`, `block`, `draw`, `heal`, `energy`, `nextEnergy`, `strength`. Wild intents: `attack{amount,times}`, `block`, `buff{strength}`, `debuff{weak|vulnerable}`, `attackBlock`. Scaling helpers `scaleWild(def, floor, config)` applying HP/damage multipliers and minimums. Log lines are data, not UI.

**Tests.** Playing a card spends its cost and refuses when unaffordable; Block absorbs then resets on the hero's turn; Weak ×0.75 and Vulnerable ×1.5 apply and tick down; intents cycle in pattern order; `scaleWild` yields the spec's minimums; Titan quiz correct → Vulnerable 2, wrong → no change; at 0 Hearts with hopes left the state enters `quiz` with kind `hope`; hope correct → Hearts 14, hope count −1, new turn; hope wrong or no hopes → `defeat`; last wild down → `victory`; draw reshuffles the discard when empty; hand never exceeds the cap.

**Files.** `src/lib/climb/combat.ts` + `combat.test.ts`.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C1

---

## C3 · Engine: run reducer, screens and outcomes

**Why.** One reducer owns the whole climb so the hook and the views stay thin, and the same seed plus the same actions always reproduce the same climb.

**Scope.** `src/lib/climb/run.ts`: `startClimb({ childId, creatureId, speciesKey, seed }, content, config) → ClimbRunDoc`; `climbReducer(doc, action, content) → doc` for actions `chooseNode`, `playCard`, `setTarget`, `answerQuiz`, `endTurn`, `takeReward`, `skipReward`, `campRest`, `campGlow(cardIid)`, `crystalAnswer`, `takeTreasure`, `dismissPostcard`, `abandon`. Screen transitions per the spec: map → fight → reward → map … → camp → … → Titan → postcard. Souvenir keys and quiz stats accumulate on the doc for the hook to copy onto the log entry. `outcomeOf(doc)` derives `won | lost | abandoned | undefined`. Treasure rarity uses the run RNG with the 70/25/5 cutoffs.

**Tests.** Full scripted climb from a fixed seed reaches the Titan and `won` with a known action list; Titan defeat → `won`; second failed hope → `lost`; `abandon` → `abandoned` at any screen; camp Rest heals `floor(max × 0.4)` capped at max; Glow upgrades exactly the chosen card once; reward take adds one card, skip adds none; crystal correct appends its souvenir key, wrong appends nothing; treasure always appends exactly one key; identical seed and actions → deep-equal docs.

**Files.** `src/lib/climb/run.ts` + `run.test.ts`.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C2

---

## C4 · Content: cards and species decks

**Why.** Card faces must be icon-plus-number for pre-readers, and every species the family already owns needs a deck on day one.

**Scope.** `src/features/climb/content/cards.ts`: the 12 starter cards (three per species × four species) and the 12 reward commons from the spec, each with `id`, `name`, `icon` (lucide name or emoji), `cost`, `effects`, `upgradedEffects`, optional `quiz`, `quizBonus`, `upgradedQuizBonus`. `decks.ts`: `SPECIES_DECKS` for gearwolf, sabertiger, tideturtle, windrabbit with `subject` and `starter`; `deckFor(speciesKey)` falling back to gearwolf.

**Tests (registry).** Every card has icon, cost ≥ 0, non-empty effects and an upgraded form; every effect kind is in the picture-expressible set (`damage | block | draw | heal | energy | nextEnergy`); quiz cards have a quiz bonus; ids unique; every deck references existing cards and totals 10 cards; unknown species → gearwolf deck.

**Files.** `src/features/climb/content/{cards,decks}.ts` + tests.
**Labels.** `climb` `content` `risk:low`. **Depends on.** C1 (types)

---

## C5 · Content: wild roster, quizzes, souvenirs

**Why.** The world the child fights through, and the collectibles that make it stick.

**Scope.** `wilds.ts`: the eight wilds from the spec table with `key`, `name`, `emoji`, `color`, `tier`, `maxHp`, `pattern`, plus `spriteDir: '/sprites/wilds/<key>/'`; `normalWilds()`, `eliteWilds()`, `titan()`. `quizzes.ts`: port the 28 pre-reader picture questions from the Grok prototype (`k-*` ids) with `subject` mapped to `counting | shapes | letters | animals`, `pictureKind`, three `{ picture, voice }` choices, `answer`, `voicePrompt`, `voiceExplain`, optional `sticker`; `pickQuiz(rng, { subject, avoidId })`. `souvenirs.ts`: `CLIMB_SOUVENIRS` = 12 sticker souvenirs + 8 treasure souvenirs (4 common, 2 uncommon, 2 rare) as `Souvenir` rows; `climbSouvenirFor(key)`.

**Tests (registry).** Exactly one titan, two elites, five normals; every pattern non-empty; every quiz has three choices each with picture and voice, a valid `answer`, a `voicePrompt`; every `sticker` resolves in `CLIMB_SOUVENIRS`; souvenir keys unique within the catalog **and** against every `DESTINATIONS` pool; each rarity present in the treasure pool; `pickQuiz` never returns `avoidId` when an alternative exists and prefers the subject when asked.

**Files.** `src/features/climb/content/{wilds,quizzes,souvenirs}.ts` + tests.
**Labels.** `climb` `content` `risk:low`. **Depends on.** C1 (types)

---

## C6 · Lib: charges from any departure; keepsake shelf takes souvenirs

**Why.** Climbs must spend the same charge trips do, and climb souvenirs must sit on the same shelf. Both are small changes to shipped code and need their tests carried forward.

**Scope.**
- `src/lib/adventure.ts`: `availableCharges(activities, completions, childId, date, dayOfWeek, departures: Departure[], creatureId)` where `Departure = { creatureId: string; departedAt: string }`. Export `Departure`. Keep `CreatureAdventure` structurally compatible so existing callers pass `adventures` unchanged.
- `src/features/creature/KeepsakeShelf.tsx`: props become `{ souvenirs: Souvenir[] }`. Add `src/lib/keepsakes.ts` with `adventureSouvenirs(adventures, creatureId, nowIso, destinationFor) → Souvenir[]` (the derivation the shelf did inline) so the page composes lists.
- Update `CreaturePage` to pass composed lists; no behaviour change yet.

**Tests.** `adventure.test.ts`: a departure today of any shape subtracts one; yesterday's subtracts none; mixed sources sum. `keepsakes.test.ts`: derivation matches the previous shelf output for the fixtures in the existing shelf tests. Existing `CreaturePage.test.tsx` shelf assertions still pass unchanged.

**Files.** `src/lib/{adventure,keepsakes}.ts`, `src/features/creature/{KeepsakeShelf,CreaturePage}.tsx` + tests.
**Labels.** `climb` `refactor` `risk:medium`. **Depends on.** —

---

## C7 · Lib: speech wrapper

**Why.** Pre-readers are read to. The app rule is no audio files and everything behind the sound toggle.

**Scope.** `src/lib/speech.ts`: `speak(text, { enabled })`, `stopSpeaking()`, `speechAvailable()`. Uses `window.speechSynthesis`; prefers an `en-AU` voice, then `en-GB`, then any `en`; rate 0.9, pitch 1.1; cancels the previous utterance before speaking; no-op when `enabled` is false or the API is missing (jsdom). Unit-testable through an injected `synth` parameter.

**Tests.** No-op without a synth; cancels before speaking; picks `en-AU` when present; falls back in order; `enabled: false` never calls `speak`.

**Files.** `src/lib/speech.ts` + `speech.test.ts`.
**Labels.** `climb` `feature` `risk:low`. **Depends on.** —

---

## C8 · `useClimb` hook: persistence, lifecycle, stars once

**Why.** The bridge between the pure engine and the app's creature, charges and star ledger.

**Scope.** `src/hooks/useClimb.ts` on `usePersistentState('st_climb_run', null)` and `usePersistentState('st_climb_log', [])`. Returns `{ doc, log, start(childId), dispatch(action), abandon(), climbStartsFor(creatureId): Departure[], souvenirsFor(childId): Souvenir[], statsFor(childId): { climbs, wins } }`. `start` reads `creatureFor(childId)` (via `useCreature`), refuses if a run is active or the creature has no companion, mints `seed = newId('seed')` and a log entry, appends the entry, writes the doc via `startClimb` with the content bundle. `dispatch` runs `climbReducer` and persists. When the doc's outcome becomes `won` and the entry's `starsAwarded === 0`: `stars.addBonusStars(childId, CLIMB_WIN_STARS, dowOf(), todayIso())`, then stamp `starsAwarded`, `endedAt`, `outcome`, `souvenirKeys`, quiz counts; on `lost` / `abandoned` stamp everything except stars. Clear the doc after the postcard is dismissed.

**Tests.** `start` appends one entry and one doc; second `start` while active is a no-op; won climb awards exactly 5 once across repeated dispatches and a remount from localStorage; lost climb awards 0 and keeps souvenir keys; abandon stamps `abandoned`; `climbStartsFor` returns today's departures; `souvenirsFor` resolves keys across all of that child's entries; `st_star_stats.bonusByDate[today][childId] === 5` after a win.

**Files.** `src/hooks/useClimb.ts` + `useClimb.test.tsx`.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C3, C4, C5, C6

---

## C9 · Register the mini-app, fullscreen route, Lobby and Pause

**Why.** The climb needs a front door that respects the mini-app toggle and owns the whole iPad screen.

**Scope.** `MiniAppId` gains `'climb'`; `ALL_MINI_APPS`, `MINI_APP_NAV` (`🗻 Climb → /climb`), `MINI_APP_LABELS`. `App.tsx`: `/climb` route as a sibling of the Shell route under `RequireAuth`. `src/features/climb/ClimbPage.tsx` switches on `doc?.screen`, else renders `Lobby`. `Lobby.tsx`: who-is-playing row (`CBCrewDot` per child, default `filterChild`), companion `CBSprite` idle with name, charge count and hint copy, **START** (enabled when charges > 0, no active trip, has companion) / **CONTINUE** (active doc), exit to `/creature`. `PauseSheet.tsx` (a `CBDialog` with `mcPanel`): Continue, Exit to Creature (keeps the run), Abandon (two-tap confirm), mute toggle bound to `soundEnabled`. Spoken lobby line on open.

**Tests.** Nav shows Climb when enabled and hides it when toggled off; `/climb` renders without the Shell sidebar; Lobby with zero charges disables START and shows the hint; with one charge START is enabled; START creates a run and the Creature page charge count drops by one; CONTINUE appears when a doc exists; Abandon requires two taps and records `abandoned`.

**Files.** `src/types.ts`, `src/contexts/AppSettingsContext.tsx`, `src/features/shell/navItems.ts`, `src/features/family-hq/FamilyHqPage.tsx`, `src/App.tsx`, `src/features/climb/{ClimbPage,Lobby,PauseSheet}.tsx` + tests.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C8

---

## C10 · MapView

**Why.** The walk between fights is where the companion is most visible.

**Scope.** `src/features/climb/MapView.tsx`: six floors bottom-to-top, two lanes, `mcPanel` nodes with a kind icon (gate 🏠, fight ⚔️, crystal 💎, treasure 🎁, camp 🔥, elite 👑, titan 🏔️); reachable nodes glow and are tappable, visited nodes dim, the path lights as it is walked. The companion renders with `CBSprite` using `locoClipFor(species, 'run')` while moving along the path for ~600 ms then `idle` at the node; reduced motion snaps. Spoken hint on first visit ("Tap the glowing stop"). Landscape: map fills the height; portrait: same, scrollable if needed.

**Tests.** Only reachable nodes are enabled; tapping a fight node dispatches `chooseNode` and the screen becomes `fight`; visited nodes are disabled; with reduced motion no movement animation class is applied.

**Files.** `src/features/climb/MapView.tsx` + test.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C9

---

## C11 · FightView, QuizSheet, card faces, tutorial, juice

**Why.** The core interaction, built picture-first.

**Scope.** `FightView.tsx`: wild panel (emoji circle on accent, name, Hearts bar, intent icon + number with labels Hit / Hide / Grow / Trick / Hit & hide), hero panel (companion `CBSprite` idle, Hearts bar + number, three Core gems, status icons for Weak/Vulnerable), hand of `CardFace` components (icon + number, quiz badge, glow ring when upgraded, ≥ 96 px tall, ≥ 64 px wide, disabled when unaffordable), **End Turn**. `CardFace.tsx` renders any slice-1 card without words. `QuizSheet.tsx` (`CBDialog`): picture prompt, three picture answers, speaker button; speaks the prompt on open and the explanation on answer; correct → `tada`, wrong → `nope`. Tutorial: on `tutorialStep 0` the first playable card glows, on `1` End Turn glows; spoken once each. Juice tiers: card play → `pop` + wild hit flash; wild down → `tada` + companion `celebrate` for 1 s; reduced motion disables flash and holds frames. Layout per spec: wild top, hero middle, hand bottom; portrait stacks.

**Tests.** Cards above the Core budget are disabled; tapping a playable card dispatches `playCard`; a quiz card opens the sheet; answering dispatches `answerQuiz`; tutorial glow appears on the first playable card at step 0 and on End Turn at step 1; End Turn dispatches; the hit flash element is absent under reduced motion; speaker button calls `speak`.

**Files.** `src/features/climb/{FightView,CardFace,QuizSheet}.tsx` + tests.
**Labels.** `climb` `feature` `polish` `risk:medium`. **Depends on.** C9

---

## C12 · Camp, Crystal, Treasure, Reward and Postcard views

**Why.** The stops between fights and the ending that pays out.

**Scope.** `CampView.tsx`: Rest (heart icon + heal number) or Glow (pick a card from a scrollable deck grid, then confirm). `CrystalView.tsx`: reuses `QuizSheet` inline; correct shows the souvenir with a `CBBurst` stamp. `TreasureView.tsx`: chest tap → souvenir reveal with rarity stamp (`FOUND! / NICE FIND! / RARE FIND!!`, same colours as adventures). `RewardView.tsx`: one `CardFace` with Take / Skip. `ClimbPostcard.tsx` (`CBDialog`): win → companion `celebrate`, `fanfare`, `CBConfetti` (not under reduced motion), stars earned and souvenirs found; loss → companion `sad`, `nope` once, encouraging spoken line, souvenirs found; **WELCOME HOME** dispatches `dismissPostcard` and navigates to `/creature`.

**Tests.** Rest dispatches `campRest`; Glow requires a card pick then dispatches `campGlow`; treasure tap dispatches `takeTreasure` and shows the resolved souvenir; reward Take/Skip dispatch; postcard on `won` renders confetti and the stars line; on `lost` renders no confetti; under reduced motion no confetti on `won`; WELCOME HOME clears the doc and navigates.

**Files.** `src/features/climb/{CampView,CrystalView,TreasureView,RewardView,ClimbPostcard}.tsx` + tests.
**Labels.** `climb` `feature` `polish` `risk:medium`. **Depends on.** C9

---

## C13 · Creature page: CLIMB button, gating, shelf composition

**Why.** The climb is reached from the creature, and its souvenirs come home to the creature.

**Scope.** In `CreaturePage.tsx` beside SEND OFF: **CLIMB** (enabled when `charges > 0`, no active trip, no active climb doc for this creature) navigating to `/climb` with the child preselected; hint copy "Finish the climb first" (climb in flight, disables SEND OFF) and "{name} is away" (trip in flight, disables CLIMB). `availableCharges` callers pass `[...adventures, ...climbStartsFor(creature.id)]`. Shelf receives `[...adventureSouvenirs(...), ...souvenirsFor(child.id)]`.

**Tests.** With one charge CLIMB is enabled; starting a climb drops the page's charge count to zero; CLIMB disabled and hint shown during an active trip; SEND OFF disabled during an active climb; a won climb's souvenir appears on the shelf beside an adventure souvenir; existing creature tests unchanged.

**Files.** `src/features/creature/CreaturePage.tsx` + test updates.
**Labels.** `climb` `feature` `risk:medium`. **Depends on.** C6, C8, C9

---

## C14 · QA pass: iPad viewports, reduced motion, accessibility, tunables

**Why.** The spec's acceptance criteria that only a running app can prove.

**Scope.** Drive the dev server in the in-app browser at 1024×768 landscape, 768×1024 portrait and 390×844 phone: no horizontal overflow, every tap target ≥ 64 px, hand cards ≥ 96 px tall, text legible at arm's length. Toggle `prefers-reduced-motion`: sprites hold frame 0, no confetti, no flash. Check every interactive element has an accessible name and the quiz sheet traps focus. Play one full climb per species on the seed fixtures and record the result, floor times and any tuning notes in `.agent-loop/runs/<run-id>/verification.md`. File follow-up tickets for anything found rather than expanding scope.

**Acceptance.** Screenshots at the three viewports attached to the PR; console clean; all required checks green; a written tuning note covering `FLOORS`, `HOPES`, `CLIMB_WIN_STARS`, the two wild scales and `REST_HEAL_PCT`.

**Files.** No source changes expected beyond fixes filed as their own commits.
**Labels.** `climb` `polish` `tests` `risk:low`. **Depends on.** C10, C11, C12, C13

## GitHub issues

| Ticket | Issue |
|---|---|
| C1 · Engine foundations: types, config, rng, map generator | https://github.com/ch-leon/space-tracker/issues/30 |
| C2 · Engine: fight resolution | https://github.com/ch-leon/space-tracker/issues/31 |
| C3 · Engine: run reducer, screens and outcomes | https://github.com/ch-leon/space-tracker/issues/32 |
| C4 · Content: cards and species decks | https://github.com/ch-leon/space-tracker/issues/33 |
| C5 · Content: wild roster, quizzes, souvenirs | https://github.com/ch-leon/space-tracker/issues/34 |
| C6 · Lib: charges from any departure; keepsake shelf takes souvenirs | https://github.com/ch-leon/space-tracker/issues/35 |
| C7 · Lib: speech wrapper | https://github.com/ch-leon/space-tracker/issues/36 |
| C8 · `useClimb` hook: persistence, lifecycle, stars once | https://github.com/ch-leon/space-tracker/issues/37 |
| C9 · Register the mini-app, fullscreen route, Lobby and Pause | https://github.com/ch-leon/space-tracker/issues/38 |
| C10 · MapView | https://github.com/ch-leon/space-tracker/issues/39 |
| C11 · FightView, QuizSheet, card faces, tutorial, juice | https://github.com/ch-leon/space-tracker/issues/40 |
| C12 · Camp, Crystal, Treasure, Reward and Postcard views | https://github.com/ch-leon/space-tracker/issues/41 |
| C13 · Creature page: CLIMB button, gating, shelf composition | https://github.com/ch-leon/space-tracker/issues/42 |
| C14 · QA pass: iPad viewports, reduced motion, accessibility, tunables | https://github.com/ch-leon/space-tracker/issues/43 |

## C1 delivery note (2026-09-16)

C1 is being delivered by the **PP-9 manual Notion pilot** (allowlisted in `.agents/skills/manual-notion-pilot/SKILL.md`, PRs #47/#48), not from this branch. Its in-progress output at `src/lib/climb/{types,config,rng,map}.ts` + `map.test.ts`, `rng.test.ts` differs from the C1 ticket text in ways C2–C5 must absorb rather than fight:

- `Intent` is a bare kind union (`'hit' | 'hide' | 'grow' | 'trick' | 'hit-hide'`) with no amounts; `WildDef.pattern: Intent[]`. C2 needs structured intents (amount, times, strength, weak/vulnerable). Extend in C2 with a `WildMove` type and a `moves` field on `WildDef`, keeping `Intent` as the icon kind.
- `Souvenir` is redeclared locally without `flavor`. C5 should import the app's `Souvenir` from `src/types.ts` and drop the local copy, or make the local one a structural subset.
- `ClimbContent.decks` is `Record<speciesKey, cardId[]>` with no subject. C4 adds `SPECIES_DECKS` with `subject` beside it; `deckFor` stays the lookup.
- `ClimbMap.floors: ClimbNode[][]` (2-D) and `RunState` carries `hand`/`discard` alongside `CombatState`. C3's reducer treats `CombatState` as the source of truth during a fight and copies back on fight end.
- `CLIMB_CONFIG` is exported as one const object as well as named constants; pass `CLIMB_CONFIG` into `startClimb`.

Until PP-9's PR merges, C2–C5 stack on its branch, not on `origin/main`.
