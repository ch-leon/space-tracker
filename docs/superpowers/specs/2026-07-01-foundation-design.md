# Space Tracker — Foundation Design

**Date:** 2026-07-01
**Status:** Approved (foundation); ready for implementation planning
**Type:** Greenfield project bootstrap

## Context

Space Tracker is a kid-facing **family routine tracker** with a "Comic Book" visual
identity (bold Sunday-comics aesthetic — thick ink borders, hard offset shadows, Ben-Day
halftone, action-burst stamps, `Bangers` display type). The design handoff
(`README.md` = visual spec, `FEATURE_SPEC.md` = behavioral spec, `prototype/` = a
React + in-browser-Babel sandbox reference) described re-skinning an existing `tracker/`
React app — but that codebase was never available. **We are building greenfield.**

The prototype is a **reference only** (inline styles, `window.*` globals, one-file-per-
component, mock data). It is not production code and will not be shipped as-is.

## Approved decisions

| Decision | Choice |
|---|---|
| Build mode | Greenfield (no existing codebase to port) |
| Frontend | React + Vite + TypeScript + Tailwind v4; PWA via `vite-plugin-pwa`; iPad-first |
| Backend | Supabase — Postgres + Auth + Row-Level Security + Realtime |
| Auth model | One **family account** + **child profiles** (not individual logins) + **PIN-gated parent mode** |
| MVP scope | **Full app in v1** — Quests, Focus, Days, Star Shop, Family HQ + shell + auth |
| Issue tracker | **Linear** |

## Architecture & translation strategy

The prototype's three sandbox "smells" map to three production targets:

1. **Inline styles + `window.*` globals → Tailwind v4 `@theme` tokens + typed React
   components.** The fixed `CB` palette becomes CSS custom properties in `@theme`. The six
   core primitives (`CBDots`, `CBBurst`, `CBCaption`, `CBBubble`, `CBCrewDot`, `cbPanel`)
   become an isolated `design-system/` module.
2. **Demo data/state → Supabase + React contexts.** The per-day `slate`, the local
   `focusStars` counter, and `buildSlate()` mock data are all removed in favour of the real
   recurring-activity model backed by Postgres, surfaced through contexts.
3. **Keep what is already correct:** the Web Audio `CBSound` module (framework-agnostic —
   port nearly as-is, wrapped in a provider that honours `soundEnabled`); `hashStr`
   deterministic rotation; tap-to-place for the Days game (HTML5 drag is broken on iPad — a
   hard requirement); the `endsAt` wall-clock ref for the Focus timer; the global
   `prefers-reduced-motion` rule (reproduce in global CSS).

### Explicitly dropped (YAGNI)
- Tweaks panel and the 5-palette switcher — ship the single fixed `CB` palette.
- `SKIP (demo)` button on Focus — gate behind parent mode / dev flag.
- Potty and Aether mini-apps — and the Aether force-enable migration.
- HTML5 drag, custom avatar uploads (use the 6 built-in avatars), custom star values
  beyond the presets, i18n, push notifications.

## Data model (Postgres)

All tables carry `family_id` and an RLS policy: a user may only read/write rows whose
`family_id` is their own family. **Child tables reachable only via FK still get their own
explicit RLS policy** (they are not silently protected by the parent's policy).

| Table | Purpose / key columns |
|---|---|
| `family` | one row per household; linked to the Supabase auth user (`auth_user_id`) |
| `child` | profiles within a family: `name`, `avatar` (flexible string key), `color` (hex) |
| `activity` | recurring task/event: `type` (TASK/EVENT), `time_block` (MORNING/AFTERNOON/BEDTIME), `icon` (emoji), `stars` (nullable for events), `time` (text, events), `days` as a `weekday[]` array |
| `activity_assignee` | join table: activity ↔ child (preserves FK integrity; has its own RLS) |
| `completion` | **(activity_id, child_id, date)** — per-occurrence completion. Unique on the triple. Replaces the dateless `completedBy[]`. |
| `bonus_star_event` | unified Focus + Days star awards: `source` (FOCUS/DAYS), `stars`, `date`, `child_id`. **Idempotency differs by source** (see note below) — Days is unique per (family, child, date); Focus is one row per completed mission. |
| `purchase` | shop redemptions: `reward_id` (references the static in-code catalog), `cost`, `created_at` |
| `daily_progress` | (family_id, date, pct, completed_at) — drives streaks + completion history |
| `daily_variety` | per-date lucky-day flags (`is_lucky`, multipliers), stable per calendar day |
| `app_settings` | per family: hashed `parent_pin`, `sound_enabled`, `enabled_mini_apps` (`text[]`) |

**Derived, never stored** (so balances cannot drift):
- lifetime earned = Σ(completions × activity.stars, over assignees) + Σ(`bonus_star_event.stars`)
- available (spendable) = lifetime earned − Σ(`purchase.cost`)

Computed via SQL views / queries.

### Idempotency of bonus stars
- **Days game:** at most one win per child per calendar day → `UNIQUE (family_id, child_id, date)
  WHERE source = 'DAYS'`. A repeat win on the same day is a no-op, preventing double-award.
- **Focus missions:** a child can complete many missions per day, so each completed mission
  is its own row (no uniqueness). Double-firing is prevented at the source — the timer's
  one-shot completion guard (the `endsAt`/`rewarded` ref from the prototype) ensures a single
  insert per mission.

### Design improvement over the original spec
The original model tracked completion as a dateless `completedBy[]` on the activity. That
cannot represent a recurring activity completed on Tuesday but not Wednesday. We replace it
with a `completion(activity_id, child_id, date)` table. The board for a day reads
completions where `date = selectedDate`.

## State & realtime

Three React contexts mirroring the spec's intent:
- **`AuthContext`** — Supabase session + the resolved `family`.
- **`FamilyContext`** — `children`, `activities`, `completions`; actions `toggleCompletion`,
  `saveActivity`, `deleteActivity`.
- **`AppSettingsContext`** — selected day, crew filter, parent mode, sound, enabled mini-apps.

Supabase **Realtime** subscriptions on the family-scoped tables provide live multi-device
sync (last-write-wins for v1; no conflict resolution). The pure **star-economy** functions
(earned / possible / available / streak / lucky-day) live in `lib/stars.ts` and are
developed test-first.

## Folder structure (feature-folders; isolated design system)

```
src/
  design-system/   CB tokens + Panel / Burst / Caption / Bubble / CrewDot / Dots
  lib/             supabase.ts · audio.ts (CBSound) · hash.ts · stars.ts (economy, TDD'd)
  contexts/        Auth · Family · AppSettings
  hooks/           useActivities · useStars · useViewport · ...
  features/        shell · quests · focus · days · shop · family-hq · activity-modal · auth
  types.ts
supabase/migrations/   schema + RLS as in-repo SQL
supabase/seed.sql
public/                PWA manifest, icons, 6 built-in avatars
docs/superpowers/{specs,plans,design}/
docs/adr/
CLAUDE.md
.github/workflows/ci.yml
.github/pull_request_template.md
```

## Known risk, handled

The comic-page **mosaic** (`SHAPE_PLAN` in the prototype) hand-tunes a panel shape
(wide / tall / hero) per *specific demo activity id*. It will not survive real user-created
activities. **Plan:** drive panel shapes entirely from deterministic
`hashStr(activity.id) → FALLBACK_SHAPES`, and make "an arbitrary board still reads well" an
explicit acceptance check on the Quests ticket. No hand-tuned shape map ships.

## Resolved product decisions

1. **Lucky day** mechanic — kept (20% chance/day; goal ×0.75, gains ×1.5; persisted per date).
2. **Days-game +5** — feeds the same daily jar as Focus (via `bonus_star_event`).
3. **Default selected day** — the real "today" (the prototype hardcoded Wednesday).
4. **Parent mode gates** — add/edit/delete of activities & children, and the mini-app
   toggles. Kids can mark tasks done, run Focus, and play Days without the PIN.

## Forward compatibility (NOT v1 — design toward, don't build)

Planned future direction: kids **spend stars to buy and upgrade pixel-graphic avatars**,
which are then **used in mini-games**. The chosen architecture already accommodates this:
- The **purchase ledger** (`available = earned − spent`) generalises to buying avatars.
- The **mini-app registry** (`enabled_mini_apps`) generalises to adding games.
- **`bonus_star_event`** generalises to "a game awarded N stars."

What it will add later (kept out of v1, but not designed out): a per-child
**inventory/ownership** table (`asset_id`, `upgrade_level`), the pixel-art asset pipeline,
and game modules under `features/`. To stay ready: keep `child.avatar` a flexible string
key, and keep the reward/purchase mechanism generic rather than hard-wired to the fixed
shop catalog.

## Testing & CI

- **Unit/component:** Vitest + React Testing Library. TDD for `lib/stars.ts` (economy) and
  other pure logic; preview + UI tests for views.
- **E2E:** a small Playwright suite for the critical path (login → add activity → complete →
  spend in shop).
- **CI:** GitHub Actions on PR — typecheck, lint, test, build. Pinned runner image.
- **CLAUDE.md** documents architecture, design-token rules, testing rules, git/PR
  conventions, and the workflow-gates table.

## Provisioning plan (Phase C — each outward action gated by explicit approval)

1. `git init` → foundation commits → create **private** GitHub repo → push. `.env`
   (Supabase URL/keys) is git-ignored; no secrets committed.
2. Seed the **Linear** backlog with tickets mirroring the build order below.
3. Supabase schema + RLS as **in-repo SQL migrations**. Creating the cloud Supabase project
   requires Leon's login — provide steps rather than creating it automatically.
4. Build a skeleton that **compiles and runs its tests** — the proof the foundation works.

## Build order

1. Design tokens + base comic primitives into Tailwind (`design-system/`).
2. Supabase schema + RLS migrations + generated types.
3. Auth + family account + child profiles + PIN parent-mode gate.
4. Shell (Sidebar / bottom tab bar + Header) + routing.
5. Quests screen + story-panel mosaic + completion wiring + rocket rail + celebration.
6. Add/Edit Activity modal (create/edit/delete).
7. Family HQ (Heroes / Activities / Mini-apps).
8. Focus + Days, wiring star rewards via `bonus_star_event`.
9. Star Shop.
10. PWA manifest / icons / install.

## Out of scope (v1)

Individual per-person logins; custom avatar uploads; pixel-avatar shop + mini-games
(future direction above); multi-family sharing beyond one account; i18n; push
notifications; offline-write conflict resolution; the Tweaks panel / palette switcher;
Potty & Aether mini-apps; web-based drag interactions.
