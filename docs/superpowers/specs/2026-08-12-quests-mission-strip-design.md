# Quests home screen rework — Mission Strip + animated crew (Direction A, "go bigger")

**Date:** 2026-08-12 · **Status:** approved by Leon (chat) · **Branch:** `claude/quests-mission-strip`

## Problem (measured on the live app, 1280×800 and 375×812)

The Quests page feels "cluttered but full of random empty space". Both halves are real:

- The global progress figure renders in **three components** (mission-jar panel in
  `QuestsPage`, `RocketRail` desktop, `HeroBanner` mobile) — two visible per breakpoint,
  16px apart on mobile — plus 3 more ★-counts in the crew row: 5 star readouts on one
  mobile screen.
- The rocket rail is a 112×520px box whose track is 12px wide (~86% blank). The mission
  banner is 881px wide carrying a ~97px text line (~88% blank).
- `QuestsPage.tsx` hardcodes a giant "hero" panel onto the **last bedtime task**
  (`heroActivityId = bedtimeTasks.at(-1)?.id`), producing a 313px card that is 54% blank.
- `ChapterStrip`'s grid uses `auto-rows-fr`: completing one task (adds the IN PROGRESS
  badge) inflates every sibling card in the row (+32px of dead padding each, measured).
- 58 bordered/shadowed boxes above the fold on desktop (39 mobile); each task card packs
  ~7 bordered sub-elements. On mobile, the first task card starts 485px down an 812px
  viewport (60% chrome).

## Design

### Page structure (top → bottom)

1. **Controls row (slim):** existing MON–SUN `DayPicker` tabs, restyled lighter (smaller
   type/padding, no per-tab offset shadow; selected tab keeps the yellow fill + ink
   border). `CrewFilter` stays right-aligned, same behaviour, avatars become `CBAvatar`.
2. **Mission Strip (new):** ONE full-width comic panel, ~100px tall desktop / ~80px
   mobile. Replaces the mission-jar panel, `RocketRail`, and `HeroBanner` entirely. The
   only place `★ earned/goal` and % appear.
3. **Time-block sections:** `ChapterStrip` per block as today, with a uniform simplified
   card grid.

### Mission Strip — journey scene

- CB-blue `cbPanel` with the standard halftone dots.
- **Starfield:** two parallax layers of deterministic stars (positions/sizes from
  `hashStr(index)` — never `Math.random()`), slow CSS drift loops at different speeds.
- **Flight path:** subtle dashed track. **Milestone planets at 25/50/75%** and a landing
  planet at 100%; a passed planet "lights up" (filled + tiny glow). Emoji/SVG art first,
  sprite-swappable later.
- **Rocket (the centrepiece):** comic rocket with porthole(s) showing the crew's animated
  avatars as passengers. Crew filter active → that child rides solo; caption chip flips
  from `TODAY'S MISSION!` to `<NAME>'S JAR!`. Lucky-day ×2 badge sits beside the ★
  readout.
- **Thruster:** flickering flame (CSS keyframes) + gentle idle bob.
- **On progress increase:** rocket eases to the new position (~800ms cubic-bezier),
  thruster flares, 2–3 exhaust-puff particles; whoosh through the existing `CBSound`
  gate. Passed milestones light up as crossed.
- **At 100%:** short landing beat at the landing planet, then the existing `Celebration`
  overlay/confetti fires as today (strip does not duplicate the overlay).
- **Reduced motion:** static rocket at position, no drift/flicker/bob, instant position
  updates. Honours the global `prefers-reduced-motion` override.
- **Structure:** pure math in `src/lib/journey.ts` (TDD) — progress→x position,
  milestone states (upcoming/passed/current), landing state — consumed by a
  design-system `CBRocketJourney` (scene) used by a quests `MissionStrip` (data wiring:
  `useStars().statsFor`, crew, filter, lucky day).

### Animated avatars — `CBAvatar` (design system)

- Wraps the existing `CBSprite` player. Per-child sprite sheets in
  `public/sprites/avatars/<childId>/` using the same sheet/clip conventions as creature
  sprites (so Leon's authoring pipeline and the `/sprites` dev gallery cover avatars).
- Clips: `idle` (blink/bob loop) and `celebrate` (played once on a completion tap).
- **Fallback:** no sheet present → current static avatar image/emoji, exactly as today.
  Everything must look correct before any art lands.
- Used in: crew-filter chips, task-card crew dots, rocket portholes, Family HQ hero
  cards. Reduced motion → static first frame (CBSprite already honours this).

### Task cards — chrome diet

- **One shape for all cards.** Delete the hero/tall/wide mosaic (`shapePlan.ts`), the
  hardcoded bedtime hero, and `auto-rows-fr` (both measured bugs fixed by construction).
  Grid: 3 columns ≥sm, 1 column below.
- Card keeps: icon + title row, small `+★N` corner tag (replaces the 44px burst), crew
  dots (stay ≥44px — kid tap targets), IN PROGRESS caption and DONE! burst stickers.
- Card loses: `#N` index badge, always-visible edit pencil (parent mode only), oversized
  star burst. Deterministic rotation stays but drops to ~±1°.
- Net: ~7 bordered sub-elements → ~3 per card.

### Deletions

`RocketRail.tsx`, `HeroBanner.tsx`, `RocketArt.tsx` (superseded by the journey rocket;
salvage art if useful), the mission-jar panel block in `QuestsPage`, `shapePlan.ts` +
its test, `heroActivityId` logic.

## Out of scope

- No data-model, persistence, or star-economy changes (`stars.ts`, ledger, goals
  untouched). No new localStorage keys.
- Avatar sprite art itself (Leon authors; emoji fallback ships).
- Other pages (Shop/Creature card layouts noted as a separate follow-up).

## Testing

- TDD `src/lib/journey.ts` (position clamping, milestone states at boundaries, landing).
- RTL: MissionStrip at 0%, mid, 100%, filtered child, lucky day; reduced-motion renders
  static; single occurrence of the ★ readout on the page.
- Update existing `QuestsPage.test.tsx` assertions that reference banner/rail/shapes.
- Manual browser pass at 1280×800 and 375×812; re-measure: boxes above the fold and
  mobile chrome-height-before-first-card (targets: ≤30 boxes desktop, first card visible
  within ~250px on mobile).

## Risks / notes

- `QuestsPage.test.tsx` and shape tests will churn — expected, mechanical.
- The strip is the app's centrepiece; art direction (planets, rocket) ships as
  emoji/SVG first so the layout wins land now and sprite art can replace visuals later
  without structural change.
- Branch is based on `origin/main` (includes the #17 goals/ledger refactor) — local
  `main` is 3 doc-commits ahead/1 behind; reconcile separately.
