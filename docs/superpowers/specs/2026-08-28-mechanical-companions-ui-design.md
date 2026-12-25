# Mechanical Companions UI — Visual Identity Reset

**Date:** 2026-08-28 · **Status:** Draft — Leon iterating (Direction D + sprite packs)
**Replaces:** Comic Book visual language (keeps layout + pre-reader juice behaviors)
**Inspiration:** Direction D (cozy pixel UI) + Leon's Mechanical Companions pixel art (WIP)

### Leon decisions (2026-08-29 → 2026-08-30)

- Assignees / crew filter show **chosen companion sprites**, not child faces.
- ~~**Hide star chips** on Quests for now.~~ Reversed 2026-12-25: each child's spendable stars show
  under their companion, and each task shows what it is worth.
- Progress surface moves to the **bottom**: daily companion journey rail — each child's
  creature moves as that child marks tasks done.
- Right-side companion panel: liked in the mock, **parked / TBD** (no emotes for now).
- Art packs in repo: `docs/artifacts/sprite-theme/`, `docs/artifacts/sprite-pack/`,
  runtime sheets in `public/sprites/{gearwolf,sabertiger}/`.
- **Sabertiger** (collection) is the first full 9-clip + run pack — used on the rail demo.
- **Gearwolf** (starter): key pose + idle + **provisional `run`** (hand-pixel polish welcome).
- Quests + shell soft-reskinned to MC tokens (parchment / night / gold / core).
- Supabase client seam (BAK-337) scaffolded; **BAK-336** (create project) remains Leon-gated.

## Problem

Space Tracker's Comic Book skin (ink borders, Ben-Day halftone, Bangers type, slap stamps,
hard offset shadows) no longer matches the product direction. Leon is authoring **pixel
sprite companions** (Gearwolf and the starter roster) with a cozy-mechanical fantasy
aesthetic. The app shell should feel like Direction D — soft, readable, rewarding — while
the companions carry the pixel-art personality.

## What stays (non-negotiable)

- **Quests layout:** day picker → time-block sections → task cards with **companion**
  taps → **bottom** daily progress rail.
- **Pre-reader juice behaviors** from the merged pre-reader work (tap pop/unpop, face
  burst + star shards, card completion wash, landing beat, picture-first celebration).
  These are reskinned, not removed.
- **Star economy:** derived balances, same earn/spend semantics (UI may hide ★ chips).
- **Creature pipeline:** `CBSprite` horizontal strips, `species.ts` registry,
  `public/sprites/<key>/<clip>.png` drop-in path. Production packs are **128×128 × 8**.
- **Architecture:** isolated design-system primitives; no ad-hoc styling in features.

## What goes

| Comic Book | Replacement |
|---|---|
| 3.5px ink borders + hard 5px shadow | Soft 2px borders, gentle drop shadow (no offset stamp) |
| Ben-Day halftone backdrops | Warm parchment panels or subtle pixel-grid texture |
| Bangers display / Comic Neue body | Pixel-inspired display + humanist sans body (high legibility) |
| CB yellow/pink/green card cycle | Per-block muted tints from companion palette |
| Rocket + planets Mission Strip | **Companion Journey** — sprite walks a path toward a crystal goal |
| "JAR!" / comic captions | Short, warm copy + companion emote bubbles |
| ★ slap stamp on completion | Pixel star burst / crystal shard (same trigger, new art) |

Space theme is **not required**. Worlds from the concept sheet (Gearwood Forest, Sky
Citadel, etc.) become optional backdrop themes later — v1 uses one neutral cozy scene.

---

## Visual language: "Cozy Pixel Workshop"

Blend Direction D's **soft UI chrome** with Mechanical Companions' **sprite-forward
personality**.

### Palette (v1 — anchored on Gearwolf reference sheet)

Tokens live in `@theme` + `src/design-system/tokens.ts` as `MC` (Mechanical Companions).

| Token | Hex | Use |
|---|---|---|
| `mc-ink` | `#1a2332` | Primary text, panel borders |
| `mc-paper` | `#f4ecd8` | Page background (parchment) |
| `mc-paper-hi` | `#faf6ee` | Card surfaces |
| `mc-mute` | `#6b7280` | Secondary text |
| `mc-gold` | `#c9a227` | Accents, star rewards, trim |
| `mc-core` | `#3ecff0` | Gearwolf crystal glow, progress fill |
| `mc-night` | `#2d3a5c` | Sidebar / deep panels (Direction D indigo-adjacent) |
| `mc-warm` | `#e8dcc4` | Selected pills, hover states |

Per-companion accent colors (Emberpup orange, Tideturtle teal, etc.) tint that child's
cards and filter chip — same pattern as today's per-block colors, but sourced from the
species registry instead of CB_BLOCKS.

### Typography

- **Display:** A rounded pixel font for headings only (`"Press Start 2P"` or similar —
  test at 16px+ on iPad; fallback to a rounded sans if too cramped).
- **Body:** `Nunito` or `DM Sans` — warm, kid-legible, not comic.
- **No ALL-CAPS shouting** except tiny badges; sentence case for task titles where
  possible.

### Structural invariants (replace Comic Book rules)

- **Borders:** `2px solid mc-ink` on panels; `1px` on inner cards.
- **Shadows:** `0 4px 12px rgba(26,35,50,0.12)` — soft, never hard offset.
- **Corners:** `rounded-xl` (12px) on panels and cards; circles for avatars/crew dots.
- **Rotation:** Still deterministic via `hashStr(id)` — max ±1.5° (subtle, not comic
  slap).
- **Motion:** Honour `prefers-reduced-motion` globally (unchanged).

### Pixel art rules

- Sprites render at **integer scale** (`image-rendering: pixelated`) inside soft UI
  frames — the contrast is intentional (crisp sprite, cozy chrome).
- Expression/emote overlays (happy, alert, excited, focused) reuse head crops from the
  sprite sheet where authored; emoji fallback until art lands.
- Companion **never** gets ink borders or halftone — the sprite *is* the character.

---

## Quests page — component mapping

### 1. Controls row

Same behaviour as today. Visual restyle only:

- Day tabs: pill shape, `mc-paper-hi` fill when selected, soft border.
- Crew filter: circular avatars with gold ring when filtered; star count in a small badge.

### 2. Companion Journey Strip (replaces Mission Strip)

**Concept:** The child's companion walks left→right along a simple path. Progress %
controls walk position. Milestones at 25/50/75% are **crystal nodes** that light up when
passed (replacing planets). The 100% goal is a **glowing core pedestal** (crystal slot from
the concept sheet).

```
┌─────────────────────────────────────────────────────────────┐
│  TODAY'S QUEST                          ★ 12 / 20         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  ◇───────◇───────◇───────◆                           │   │
│  │         [Gearwolf walk sprite] ~~~ trail glow        │   │
│  └──────────────────────────────────────────────────────┘   │
│  "Almost there — one more task!"          [emote: excited]  │
└─────────────────────────────────────────────────────────────┘
```

- **Crew filter active:** show that child's companion + `"<Name>'s quest"`.
- **No filter:** family aggregate progress; companion shows the filtered child's if one
  is implied, else a neutral "crew" pose or rotating starter silhouette.
- **On progress increase:** companion plays `walk` clip briefly, then `idle`; whoosh →
  soft chime; crystal nodes pulse on pass (reuse `newlyPassedMilestones` from
  `journey.ts`).
- **At 100%:** `celebrate` clip + landing beat → existing `Celebration` overlay
  (reskinned).
- **Adventure charge hint (optional v1.1):** small crystal icon fills when a time block
  completes — ties Quests to creature adventures without nav clutter.

Backdrop: soft twilight gradient or Gearwood-style pixel scenery (static PNG first;
parallax optional later).

### 3. Time-block sections (`ChapterStrip`)

- Section header: icon + label pill (`Morning`, `Afternoon`, `Bedtime`) — no comic burst.
- Cards: `mc-paper-hi` surface, soft shadow, pixel icon slot left, title + optional
  subtitle, star reward chip right, crew dots bottom.
- **Completion juice (keep behaviour, reskin art):**
  - Tap: scale pop + soft click (unchanged timing).
  - Complete: green/teal wash + pixel ★ stamp (not "DONE!" text).
  - Face burst: star shards → crystal shards palette.
  - Fly-to-strip: shard flies toward companion (not rocket).

### 4. Celebration overlay

Picture-first (pre-reader spec): large companion `celebrate` sprite, confetti in gold +
core cyan, dismiss on tap. No comic burst frame.

### 5. Weekly strip (future / optional in v1)

Direction D's bottom "Mon–Sun" milestone row is a nice fit for streak visibility. Defer
unless trivial — not blocking the identity reset.

---

## Creature feature alignment

### Species registry

Replace elemental starters (`ember`, `splash`, …) with Mechanical Companions roster as
art lands:

| Key | Name | Accent | Status |
|---|---|---|---|
| `gearwolf` | Gearwolf | `mc-core` cyan | WIP — reference sheet exists |
| `emberpup` | Emberpup | ember orange | concept only |
| `tideturtle` | Tideturtle | tide teal | concept only |
| `windrabbit` | Windrabbit | gale green | concept only |
| `rockrhino` | Rockrhino | terra gold | concept only |
| `skyhawk` | Skyhawk | storm purple | concept only |

Keep old keys as aliases or migrate on first load — decision at implementation time.

Clips unchanged: `idle`, `eat`, `clean`, `train`, `sleep`, `celebrate`, `sad`.

### Crystal transformations (explicitly deferred)

The concept sheet's crystal-insert → form change is **Phase 2**. v1 shows Natural Form
only. Data model should not block it (a future `activeCrystal` field on `Creature`).

### Emote vocabulary

Map companion state → expression overlay:

| App state | Emote |
|---|---|
| Task completed (juice) | Happy |
| Progress milestone passed | Excited |
| Low hunger/cleanliness/energy | Alert or Sad |
| Focus timer running | Focused |
| Default | Idle |

---

## Design-system migration plan

Rename/replace incrementally — avoid a big-bang PR that breaks every screen.

| Phase | Scope | Risk |
|---|---|---|
| **A — Tokens + primitives** | `MC` palette, `mcPanel`, soft shadows, new caption/bubble | Medium — touches all CB consumers |
| **B — Quests reskin** | Journey strip, ChapterStrip, Celebration, juice VFX | Medium — highest visibility |
| **C — Shell + nav** | Sidebar, day picker, crew filter, other mini-apps | Medium |
| **D — Creature app** | Companion page, starter picker, Gearwolf sprites | Low — already isolated |
| **E — Crystal forms + worlds** | Transform UI, backdrop themes | Low — new feature |

Phase A+B can ship together as the "identity reset" milestone Leon sees first.

### File impact (estimate)

- `src/styles/global.css` — new `@theme` tokens, retire CB keyframes that reference ink
- `src/design-system/tokens.ts` — `MC` export; deprecate `CB`
- `src/design-system/mcPanel.tsx` (new) — replaces `cbPanel`
- `src/design-system/MCCompanionJourney.tsx` (new) — replaces `CBRocketJourney`
- `src/features/quests/*` — wire new strip + card chrome
- `CLAUDE.md` — update design-token rules when merged

Pre-reader juice logic in `StoryPanel`, `journey.ts`, `CBCrewDot` stays; only visuals
change.

---

## Acceptance criteria (Leon sign-off)

1. Quests page at 1280×800 and 375×812 reads **cozy and clear** — no comic ink/Ben-Day.
2. A child who cannot read can still tell: tapped ✓, block progress ✓, day done ✓
   (pre-reader juice preserved).
3. Companion sprite slot visible in the journey strip; emoji fallback until PNGs land.
4. Gearwolf palette (charcoal / gold / cyan) visible in progress + accents.
5. `prefers-reduced-motion` respected.
6. All existing tests pass; no star-economy behaviour change.

## Open questions for Leon

1. **Display font:** Press Start 2P (authentic pixel) vs. a softer rounded pixel face
   (better at small sizes on iPad)?
2. **Sidebar:** Direction D has a left nav rail — Space Tracker uses bottom/top shell
   today. Reskin in place, or adopt D's sidebar layout?
3. **Starter set at launch:** Gearwolf only until other sprites exist, or keep emoji
   placeholders for the full six?
4. **Naming:** Keep "Space Tracker" product name internally, or rebrand shell copy to
   "Mechanical Companions" / family-chosen name?

---

## References

- Direction D mock: `/opt/cursor/artifacts/assets/direction-d-cozy-pixel.png`
- Mechanical Companions concept sheet (Leon WIP)
- Gearwolf pixel reference sheet (Leon WIP)
- Pre-reader juice spec: `2026-08-18-pre-reader-juice-design.md`
- Creature companion spec: `2026-07-15-creature-companion-design.md` (visual section
  superseded by this doc)
