# Verification — Focus pre-reader polish (leon/gh-79-82-focus-pre-reader-polish)

Head: c1dd306 (review fix pass) on 463b1c9 (#79) · 924887b (#80) · e9a5135 (#81) · 5bcf29f (#82) · base origin/main c2cacfc

## Commands (all exit 0, run at c1dd306 in the orchestrator worktree after `npm ci`)
- `npm run delivery:check`: passed
- `npm run typecheck`: passed
- `npm run lint`: passed (zero warnings)
- `npm test` (`vitest run`): passed — **53 files / 459 tests** (main baseline: 53 / 439; +20 tests, all in src/features/focus)
- `npm run build`: passed (pre-existing >500kB chunk warning only)
- `npm run test:rls`: skipped — no database, schema or RLS change (Focus is UI + existing `addBonusStars`)

## Per-issue evidence
- #79 F1 comic mode panels — `modes.test.ts`: icons unique, colours ∈ CB accent set, 4-mode table unchanged;
  FocusPage tests: icon + `★N` stamp per mode, per-mode background token, `aria-pressed` + ring on selected,
  accessible names carry "5 minutes, 2 stars" … "25 minutes, 10 stars"; QUICK completion still awards 4★.
- #80 F2 wake fill — `scaleX(0)` idle, `scaleX(0.5)` at half a QUICK mission, `scaleX(1)` at done; progressbar
  role with `aria-valuenow` / `aria-valuetext`; wake never sets `width`/`left`; track no longer `overflow-hidden`.
- #81 F3 completion slap — stamp `★+4` + "MISSION COMPLETE, AVA!" on timer expiry and on SKIP; pilot's dot bursts
  exactly once at the win; switching pilot after a win does NOT burst (regression test for B2); LAUNCH AGAIN clears.
- #82 F4 buddy — seeded creature renders `data-species` + "Bolt the Gearwolf" label + 🐺 fallback in jsdom; no
  creature → nothing; pilot switch swaps buddy; `st_creature_care` / `st_creature_adventures` untouched and
  `st_creatures` unchanged across a full mission.

## Fresh-context review (opus, isolated worktree, real-browser measurement)
Round 1 **BLOCKED**: B1 the new wake track's `overflow-hidden` clipped the rocket to ~11% visible (measured);
B2 `celebrateSignal` followed the selected pilot so a hand-over after a win fired a false burst (jsdom repro).
Fixed in c1dd306 (+ S1 inverted dim while running, S2 focus ring masked by outline, S4 progressbar name churn,
N4 QUICK icon duplicated the LAUNCH rocket). Round 2 **PASS**: rocket fully visible at idle/50%/done with the
wake front aligned to the rocket centre; B2 repro clean with a control run on the old code; Tab shows the
focus ring over the selection ring. Reports: standards-review.md, spec-review.md, risk-report.md.

## Not verified / follow-ups (non-blocking, from the review)
- iPad portrait layout of the 8px selection ring against neighbouring panels (S16).
- Buddy still shows while the creature is away on an adventure (N1 — Quests has the same behaviour).
- Selection ring re-types the panel shadow instead of `CB_SHADOW` (S15); a Playwright layout smoke for /focus
  would be the real guard against clipping regressions (T7).
