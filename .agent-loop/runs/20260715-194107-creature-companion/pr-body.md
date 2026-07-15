# feat: Creature Companion mini-app (Tamagotchi-style, v1)

Each child adopts, names, and cares for one pixel-sprite companion. First slice of the
long-standing creature/avatar direction — collection, adventures, and training mini-games
are deliberately deferred.

**Spec:** `docs/superpowers/specs/2026-07-15-creature-companion-design.md` (approved by Leon 2026-07-15)
**Plan:** `docs/superpowers/plans/2026-07-15-creature-companion.md`
**Run artifacts:** `.agent-loop/runs/20260715-194107-creature-companion/`
**Linear:** no issue — Linear MCP unauthenticated in the building session; spec+plan serve
as the issue body (known limitation, noted in task.md).

## What's in

- **Creature mini-app** — 4th toggleable tab (🐾, `/creature`) via the standard
  `enabled_mini_apps` mechanism + Family HQ toggle.
- **Starter flow** — pick one of 4 species (Ember 🔥 / Splash 💧 / Sprout 🌱 / Zappy ⚡),
  name it, adopt. One creature per child, enforced in the state updater.
- **Care loop** — hunger/cleanliness/energy derived at read time from an append-only care
  log (never stored, can't drift); real-time decay (100→0 in 24/36/48h respectively);
  Feed 2★ / Clean 2★ / Train 3★ through the existing `useStars` ledger; denial UX (nope +
  shake + `NEED ★N`) copied from the Shop. Neglect is cosmetic only — sad/sleep sprite
  states, one tap recovers, no death.
- **`CBSprite`** — new design-system pixel sprite-sheet player: JS-stepped frames,
  `image-rendering: pixelated`, holds frame 0 under `prefers-reduced-motion`, emoji
  fallback until sprite art exists. Leon's animated sheets later drop into
  `public/sprites/<key>/` + `species.ts` metadata — data change, no code.
- **Persistence** — `st_creatures` / `st_creature_care` on the `usePersistentState`
  localStorage seam (same as Shop purchases), shaped 1:1 for the future
  `creature`/`creature_care_event` tables. **No DB change** → no RLS test required; SQL +
  RLS land with BAK-141 (spec amended to record this).

## Checks

- typecheck / lint / test / build: **all green** — 217/217 tests, 30 files (run per-task
  and re-run independently by the fresh-context reviewer).
- TDD trail for `lib/creature.ts`, `CBSprite`, species registry, `useCreature`,
  `CreaturePage` (fail→pass recorded in `verification.md`).
- Browser verification on the dev server: starter flow, adopted care screen, zero-star
  denial (no spend, no event), live decay math (12h → 50/67/75), paid feed (spend=2,
  event logged, bar restored), no console errors. Screenshots reviewed.

## Risk

**Medium** (label: feature; paths: `src/` + `.gitignore`). No auth/supabase/migrations/
workflow paths, no irreversible outward actions. Confirmed independently by the
fresh-context review. Policy: auto-merge on green CI.

## Review

Fresh-context review: **PASS, zero blocking findings.** 6 non-blocking findings: 4 fixed
in `9d76c39` (palette tokens, hero-switch animation reset, NEED ★N parity, test name);
2 carried as follow-ups (below).

## Known limitations / follow-ups

- Sprite art doesn't exist yet — creatures render as emoji fallbacks (by design; ships
  before art). When art lands: also cache CBSprite load state per src to avoid the emoji
  flash between clip changes, and subscribe to reduced-motion changes.
- Decay tuning (24/36/48h) stretches the spec's "roughly a day" — constants in
  `lib/creature.ts`, flagged for Leon's family play-test.
- Spend + care-event are two localStorage writes (not atomic) — same as Shop purchases;
  becomes one transaction with the BAK-141 Supabase adapter.
- Branch name doesn't follow `leon/bak-<n>-<slug>` (no Linear issue existed).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
