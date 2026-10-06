# Dev-loop Digest

Append-only log of merges and holds. Each entry carries an undo line.

---

## 2026-10-07 — 20261007-cafe-minigame — **HELD** (medium — kill switch)
- **PR:** https://github.com/ch-leon/space-tracker/pull/98 (branch `claude/little-counter-improvements-6fbad4`, 19 commits).
- **Gate:** `MERGE_BLOCKED autonomy_disabled` (project.yml `auto_merge_enabled: false`); risk medium (feature, `src/`
  only, no DB/auth/migration), no outward actions, no panel. Leon merges with "merge".
- **Scope:** new `cafe` mini-app — port of BAKERSLCB/little-counter (calm kids' cafe: Match / Recipe / Checkout,
  5-customer shifts, AUD play money) onto Comic Book, plus **cooking stations** (grill ×2 · toaster · fryer + chips;
  timestamp-derived rings, nothing burns, refused ready item returns to the tray). 5 stars first shift per child per
  day via `addBonusStars` (`st_cafe_wins`), per-child unlocks (`st_cafe_unlocks`). Pure lib in `src/lib/cafe/`
  (TDD, injected clock). Spec `docs/superpowers/specs/2026-10-07-cafe-minigame-design.md`.
- **Checks:** delivery:check / typecheck / lint / test 63 files·612 / build all exit 0. Fresh spec + quality reviews per
  task batch (4 fix commits); final whole-branch review caught a Recipe soft-lock → fixed `b6ba19e` + regression test.
  Browser: iPad 768×1024 Match + Checkout overlay, no scroll, ≥48px targets, no console errors; 320×568 scroll parity
  with Days. Not eyeballed: slap-burst animations (hidden pane freezes CSS animation).
- **Owed:** on the family iPad Cafe stays OFF until Family HQ → Mini-apps → 🍔 Cafe (persisted `st_mini_apps`).
  BAK-141 adapter needs `CAFE` in `bonus_source` + `cafe` in `enabled_mini_apps` default.
- **Undo (after squash-merge):** `git revert <merge-sha>`; before merge: close #98.

## 2026-09-24 — 20260923-202124-quests-victory-lucky — **MERGED** (medium)
- **PR:** https://github.com/ch-leon/space-tracker/pull/89 → squashed to `main` as `0883790`.
- **Gate:** Leon said "merge" in chat (2026-09-24) — the deterministic gate was `MERGE_BLOCKED autonomy_disabled`
  (project.yml kill switch); no outward actions; risk medium, no panel.
- **Scope:** #77 victory idle audit — gearwolf dropped to the 🐺 emoji at 100% because `celebrate.png` was never
  painted → species `authored` list + idle fallback (locked to `manifest.json` by a drift test), MC.warm victory panel
  (ad-hoc hex removed), six `mixHash` gold sparkles, proven to persist after the Celebration dismiss. #78 lucky-day
  `LUCKY DAY!` stamp on any lucky date; slap + `coin` once, today only (`st_lucky_seen`). "Friendly goal" bullet N/A
  (no goal numeral rendered since the MC reskin; rounding only moved the streak threshold) — Leon's call if wanted.
- **Checks:** delivery:check / typecheck / lint / test 53 files·456 / build all exit 0; CI Verify + delivery-verification
  SUCCESS. Fresh review round 1 BLOCKED (slap cancelled by seen-marking re-render; sparkles clumped; goal rounding out
  of scope) → fixed/reverted → round 2 PASS.
- **Owed:** iPad look at the MC.warm tint (1.15:1) and whether `coin` plays on a cold launch.
- **Undo:** `git revert 0883790`.

## 2026-09-24 — 20260923-202124-focus-pre-reader-polish — **MERGED** (medium)
- **PR:** https://github.com/ch-leon/space-tracker/pull/88 → squashed to `main` as `92fe2df`.
- **Gate:** Leon said "merge" in chat (2026-09-24); gate was `MERGE_BLOCKED autonomy_disabled`; no outward actions.
- **Scope:** #79 comic mode panels (⚡🛸🌙🦸, per-mode CB colour, `★N` burst, box-shadow selection ring) · #80 rocket
  wake fill (`scaleX`, progressbar role) · #81 completion star stamp + per-child pilot celebrate · #82 read-only
  companion buddy beside the clock. Review round 1 BLOCKED on two real bugs measured in a browser (wake track's
  `overflow-hidden` clipped the rocket to 11%; celebrate signal followed the selected pilot → false burst on hand-over)
  → fixed with regression tests → round 2 PASS.
- **Checks:** all five required exit 0; test 53 files·459; CI SUCCESS ×2.
- **Owed:** iPad portrait look at the 8px selection ring against neighbouring panels.
- **Undo:** `git revert 92fe2df`.

## 2026-09-24 — 20260923-201411-days-pre-reader-polish — **MERGED** (medium)
- **PR:** https://github.com/ch-leon/space-tracker/pull/87 → squashed to `main` as `54c8e04`.
- **Gate:** Leon said "merge" in chat (2026-09-24); gate was `MERGE_BLOCKED autonomy_disabled`; no outward actions.
- **Scope:** #83 spoken day names (pick / place / lift / win) · #84 sticker seasons (CLASSIC/SPACE/AUTUMN/BIRTHDAY,
  AU-autumn month table, Family HQ parent override `st_sticker_season`) · #85 first-win Time Explorer postcard, quiet
  replay · #86 once-per-child voice tutorial (flag burnt on `onstart`, mute defers/cuts) · lands the C7 speech wrapper
  `src/lib/speech.ts` (#36). Review round 1 BLOCKED (mute did not stop in-flight speech) → fixed → round 2 PASS.
- **Checks:** all five required exit 0; test 55 files·492; CI SUCCESS ×2. Stale draft PR #25 will now conflict on
  `AppSettingsContext.tsx`.
- **Owed:** iPad by-ear check on a production build (tutorial once per child, day names, mute mid-sentence).
- **Undo:** `git revert 54c8e04`.

## 2026-07-01 · BAK-120 · Skeleton + design system — **HELD (checks_failed)**

- **PR:** https://github.com/ch-leon/space-tracker/pull/1 (branch `leon/bak-120-1-skeleton-design-system`)
- **Gate:** `MERGE_BLOCKED checks_failed`
- **Risk:** declared low; path-escalated to **high** via `.github/workflows/ci.yml` (would need deep-review panel — not reached, blocked earlier on checks).
- **Local checks:** ✅ typecheck · lint · test (9) · build all green.
- **Fresh-context review:** ✅ PASS (no blocking findings) — see `runs/20260701-092010-bak120-skeleton/review-report.md`.
- **Why held:** GitHub Actions could not run — account billing: *"The job was not started because recent account payments have failed or your spending limit needs to be increased."* This is an **account/infra blocker, not a code failure.**
- **Action needed (Leon):** fix GitHub billing/spending limit for the `ch-leon` org → re-run CI → PR auto-merges once green (after the robot deep-review panel, since the CI-yaml path makes it high-risk).
- **Undo (nothing merged):** `gh pr close 1 && git push origin --delete leon/bak-120-1-skeleton-design-system` (and delete the local branch). No commits on `main`.
- **Resolution:** superseded — the hosted-runner billing block was worked around by moving CI to a self-hosted macOS runner (label `space-tracker`); see the MERGED entry below.

---

## 2026-07-01 · BAK-120 · Skeleton + design system — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/1 → squashed to `main` as `8d61b1c`.
- **Gate:** `MERGE_ALLOWED` (high_risk_deep_review_passed).
- **Risk:** declared low; path-escalated to **high** via `.github/workflows/ci.yml` → robot deep-review panel required.
- **Checks:** ✅ green on CI (self-hosted macOS runner) + locally: typecheck · lint · test (9) · build.
- **Fresh-context review:** ✅ PASS. **Deep-review panel:** ✅ unanimous clear (correctness · security/risk · spec-faithfulness) — `runs/20260701-092010-bak120-skeleton/deep-review-report.md`.
- **CI note:** moved to a self-hosted macOS runner because GitHub-hosted runners are billing-blocked on this account (see `docs/ci-self-hosted-runner.md`). Fork-PR execution is gated off.
- **Follow-ups filed:** BAK-138 (token-sync tests), BAK-139 (CBSound tests).
- **Undo:** `git revert 8d61b1c` (revert the squashed skeleton commit on `main`).

---

## 2026-07-01 · BAK-138 + BAK-139 · Review follow-up tests — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/2 → squashed to `main` as `d6d2fdb`.
- **Gate:** `MERGE_ALLOWED` (low_risk_checks_passed_review_passed) — test-only, no high-risk path, no deep-review.
- **Scope:** two low-risk test-only follow-ups from the BAK-120 review, bundled. `tokens.test.ts` (CB↔@theme sync guard + structural invariants + reduced-motion) and `audio.test.ts` (CBSound behaviour). Tests 9 → 30.
- **Checks:** ✅ green on CI (self-hosted) + locally: typecheck · lint · test (30) · build.
- **Fresh-context review:** ✅ PASS — `runs/20260701-105329-bak138-139-review-tests/review-report.md`.
- **Undo:** `git revert d6d2fdb`.

---

## 2026-07-01 · BAK-140 · Local data layer + contexts — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/3 → squashed to `main` as `99375ec`.
- **Gate:** `MERGE_ALLOWED`. Re-sequencing: builds the app against a temporary localStorage layer behind the real context interfaces; Supabase swap tracked in BAK-141.
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (45) · build.
- **Fresh review:** ✅ PASS. **Deep-review panel:** found 1 correctness blocker (`removeChild` wiped surviving child's data on refused last-child removal) → **fixed in-run + regression test**; security + spec lenses clear.
- **Follow-ups noted:** BAK-141 (PIN→real KDF), Focus/Days (bonus idempotency), crew filter (clear dangling filterChild).
- **Undo:** `git revert 99375ec`.

---

## 2026-07-03 · BAK-122 · Shell + routing + PIN parent-mode — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/4 → squashed to `main` as `705370d`.
- **Gate:** `MERGE_ALLOWED` (high_risk_deep_review_passed — `.env.example` matched the `.env` path rule; confirmed placeholder-only, real `.env` never tracked).
- **Scope:** app Shell — sidebar (≥640) / safe-area bottom tab bar (<640) + header + routing across Quests/Focus/Days/Shop/Family, PIN-gated parent-mode modal against BAK-140's `AppSettingsContext`. Placeholder pages for not-yet-built surfaces, each labelled with its own issue.
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (61) · build. Manually verified live in-browser (desktop/mobile layouts, nav, PIN flow, Escape/Cancel focus-return).
- **Fresh review:** ✅ PASS — flagged empty-PIN adoption + missing dialog a11y (Escape/focus-trap/focus-return); **fixed in-run** + 3 regression tests. **Deep-review panel:** unanimous clear (correctness/security/spec).
- **Follow-ups noted (not filed, low priority):** Tab/Shift+Tab wrap-around test for the focus trap; parent-mode-PIN real hashing still tracked under BAK-141.
- **Undo:** `git revert 705370d`.

---

## 2026-07-03 · BAK-125 (part 1/2) · Star economy engine — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/5 → squashed to `main` as `8e5f851`.
- **Gate:** `MERGE_ALLOWED` (medium risk — reclassified from the issue's stale `risk:high`
  label, set back when this was scoped as a Supabase-migration issue; the actual diff
  touches only `src/lib`/`src/hooks`, no auth/migration/payment path).
- **Scope:** TDD'd `lib/stars.ts` (lucky day, goal, progress, streak bonus, available) +
  `useStars` hook (ledger + streak tracking layered over `FamilyContext`). **UI (rocket,
  celebration, mosaic) is part 2/2, not yet built — BAK-125 stays In Progress.**
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (99) · build.
- **Fresh review:** ✅ PASS — found a ledger rounding-drift risk and a same-tick
  double-toggle race, both **fixed in-run**. Fixes were **empirically verified**: stashed
  them, confirmed the new regression tests actually fail against the pre-fix code, restored
  them, confirmed pass. One test needed a rewrite after a numeric coincidence (a lucky
  day's reduced goal happened to equal one assignee's own contribution) masked the bug
  behind an accidental pass.
- **Design decision flagged:** the day-picker's weekday label resolves to a real calendar
  date via "that weekday, in the current week" (`dateForDayInWeek`) — a judgment call to
  reconcile the day-of-week UI with ADR-0002's per-date completions.
- **Follow-up noted:** `totalStarsEarned`/`totalStarsSpent` are an interim local ledger,
  to be superseded by a derived Supabase view in BAK-141.
- **Undo:** `git revert 8e5f851`.

---

## 2026-07-03 · BAK-125 (part 2/2) + BAK-124 · Quests comic page — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/6 → squashed to `main` as `8f462e0`.
- **Gate:** `MERGE_ALLOWED` (medium, reclassified from stale `risk:high` labels).
- **Scope:** the full Quests screen — day picker, crew filter, deterministic story-panel
  mosaic (no hand-tuned shapes, the kickoff risk), tap-to-complete, chapter strips w/
  N/M CLEARED, rocket rail (desktop) / hero banner (phone), full-day celebration.
  **Closes both BAK-125 and BAK-124** (the latter was never separately started under
  local-first re-sequencing but is fully delivered by this PR).
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (116) · build.
  **Manually verified live in-browser** end-to-end, desktop + mobile.
- **Bug caught by browser testing, not tests/types:** crew-filter tally showed the
  family aggregate instead of the filtered child's own progress despite the header
  correctly relabeling. Fixed (`possibleForChildOnDay`) + regression-tested.
- **Fresh review:** ✅ PASS — independently re-verified the tally fix with its own
  throwaway tests. Found + fixed in-run: missing "IN PROGRESS" partial-completion state
  (FEATURE_SPEC gap), CrewFilter's awkward accessible name. **Follow-up filed:** BAK-142
  (celebration dismissal not scoped per crew-filter — rare edge case).
- **Undo:** `git revert 8f462e0`.

---

## 2026-07-03 · BAK-123 · Activity modal + Family HQ complete — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/7 → squashed to `main` as `9ec2665`.
- **Gate:** `MERGE_ALLOWED` (medium, reclassified from stale `risk:high`).
- **Scope:** activity create/edit/delete modal, Family HQ (Heroes/Activities/Mini-apps),
  wiring the Quests page's deferred add-panel/edit-pencil affordances. `saveActivity`/
  `deleteActivity`/`addChild`/`updateChild`/`removeChild` already existed from BAK-140 —
  this was UI + parent-mode gating (this issue's own explicit acceptance criterion).
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (146) · build.
  **Manually verified live in-browser**: all 3 Family HQ tabs, real confirm()-gated
  delete (both decline/confirm paths), parent-mode live-hiding/disabling every gated
  control, add-panel creating a real activity end to end.
- **Extracted `CBDialog`** (shared overlay/Escape/focus-trap/focus-return) once a third
  modal needed the pattern already duplicated twice (`ParentModeControl`, `ActivityModal`).
- **Two real bugs caught before shipping:** a focus-restore race where native `autoFocus`
  beat React's effect timing (fixed: capture during render, not an effect); a duplicate
  emoji key (caught by an unrelated test's React warning).
- **Fresh review:** ✅ PASS — enumerated all 6 mutating-action categories, all correctly
  gated (5 hidden, mini-app toggle intentionally disabled-not-hidden). Caught that my own
  verification doc overstated "hidden everywhere" — corrected. **Follow-ups filed:**
  BAK-143 (ARIA tabpanel association), BAK-144 (defense-in-depth parentMode checks inside
  context mutators — a convention decision for later, not a live issue).
- **Undo:** `git revert 9ec2665`.

---

## 2026-07-03 · BAK-126 · Focus mission timer mini-app — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/8 → squashed to `main` as `5315f4d`.
- **Gate:** `MERGE_ALLOWED` (medium, reclassified from stale `risk:high`).
- **Scope:** pilot picker, 4 mission-length presets, wall-clock `endsAt` timer surviving
  pause/resume, one-shot completion, mission log, SKIP gated behind parent mode. Extended
  `useStars` with `addBonusStars` (per-child Focus/Days bonus feeding the daily jar +
  lifetime bank). Added `CBConfetti` and retrofitted it into Quests' celebration (the
  `cb-confetti` keyframe existed since BAK-120 but was never used — closes that gap).
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (169) · build.
  **Manually verified live**: full mission lifecycle against real wall-clock time (not
  just fake timers) — pause genuinely freezes, resume continues exactly, SKIP works,
  bonus star lands in the ledger and appears immediately on the Quests page.
- **Bug caught before merge** (browser inspection, not tests): the new `applyDayOutcome`
  helper's intermediate `streakBonusStars` field leaked into persisted state via an
  unguarded spread. Fixed + regression-tested (asserts the exact persisted key set).
- **Fresh review:** ✅ PASS — went further than usual: wrote and ran temporary tests to
  empirically verify the "can't double-fire" and "no interval leaks" claims by hand
  (reverted after confirming), rather than trusting the description. Corrected the bug's
  framing (introduced by this PR's own refactor, not a pre-existing issue).
- **Undo:** `git revert 5315f4d`.

---

## 2026-07-03 · BAK-127 · Days "Time Explorer" learning game — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/9 → squashed to `main` as `4d49ac9`.
- **Gate:** `MERGE_ALLOWED` (medium, reclassified from stale `risk:high` — diff is entirely
  `src/` + run artifacts, no auth/supabase/migration paths touched).
- **Scope:** tap-to-place yesterday/today/tomorrow puzzle with fixed day-stickers, swap/
  lift-back placement semantics, wrong-board shake, correct-board confetti + "AMAZING! ★
  +5". Added `yesterdayTodayTomorrow()` (native `Date` arithmetic, correctly spans week/
  month/year boundaries) to `lib/date.ts`. Star award idempotent per (child, date) via a
  small `st_days_wins` ledger key; celebration always fires, replay or not.
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (182) · build.
  **Manually verified live** in-browser: full tap/swap/lift-back mechanics, win state,
  confetti, clean localStorage ledger shape, idempotent-but-still-celebrates replay.
- **Bugs caught before merge** (manual browser testing, not by the initial test suite):
  (1) the "already earned today" message incorrectly showed on a genuine first win — a
  reactive state read raced against the same handler's own state update; fixed by
  freezing the verdict into dedicated state. (2) confetti was incorrectly suppressed on
  replay wins, contradicting the intended "celebration always fires" design; fixed to
  fire unconditionally on a correct solve.
- **Fresh review:** ✅ approve-with-nits — mutation-tested the idempotency and confetti
  logic directly (reintroduced both fixed bugs one at a time) and confirmed the shipped
  runtime is correct on every axis tried. Two real gaps found and fixed before merge: the
  test suite never actually asserted confetti renders (so the replay-suppression bug
  could have silently regressed) — added assertions that fail when the bug is
  reintroduced (verified); and a comment misattributed the "already earned" fix to
  read-ordering rather than the actual mechanism (the separate frozen-verdict state) —
  corrected so a future edit wouldn't remove the wrong thing. Nit not actioned (cosmetic,
  no data-integrity impact): switching the "Playing as" child mid-win doesn't reset the
  board.
- **Undo:** `git revert 4d49ac9`.

---

## 2026-07-03 · BAK-128 · Star Shop rewards catalog — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/10 → squashed to `main` as `546f348`.
- **Gate:** `MERGE_ALLOWED` (medium, reclassified from stale `risk:high` — diff is entirely
  `src/` + run artifacts, no auth/supabase/migration paths touched).
- **Scope:** static `CB_REWARDS` catalog (4 Treats, 2 one-time Unlocks, 2 Big rewards) —
  code, not data, per the issue's own framing as "the seam the future avatar shop
  generalises." Star-bank wallet header, price-tag bursts, REDEEM!/NEED ★N button,
  one-time unlocks that stay unlocked, "redeemed N×" for repeatables, YES!! burst +
  coin sound on buy, denied-shake + nope sound on an unaffordable tap. Added
  `description` to the pre-existing `Reward` type (missing since BAK-140).
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (188) · build.
  **Manually verified live**: afford/can't-afford states, successful purchase (ledger +
  `st_purchases` correct), denied tap leaves the ledger untouched, one-time unlock
  charged exactly once with the button fully removed from the DOM (not just disabled),
  repeatable double-buy math, mobile layout (375×812).
- **Fresh review:** ✅ approve, no blockers — independently reproduced the PR's own
  mutation test (short-circuiting the pre-existing `spendStars` guard breaks 4/6 tests),
  confirmed one-time-unlock safety is structural (no `<button>` rendered at all once
  owned, not just a disabled one) rather than relying solely on the in-function
  defensive check, and confirmed repeat-purchase counts derive from the persisted
  `purchases` array rather than a separate counter that could drift. Two optional nits
  not actioned: a hand-rolled rotation calc duplicates the existing `rotationFor`
  helper; "spent so far" is an implicit re-derivation rather than reading
  `totalStarsSpent` directly (both cosmetic, no correctness impact).
- **Undo:** `git revert 546f348`.

---

## 2026-07-03 · BAK-129 · PWA polish + sound audit — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/11 → squashed to `main` as `b806d2a`.
- **Gate:** `MERGE_ALLOWED` (low risk, matches the issue's own `risk:low` Linear label —
  config/assets/meta only, no auth/supabase/migration paths).
- **Scope:** wired the design handoff's existing on-brand icon set (192/512 +
  apple-touch, already correctly sized — no new art generated) into the `VitePWA`
  manifest config and `index.html`'s Apple meta tags. Added the missing **top**
  safe-area inset to the sticky header (bottom nav already had one since BAK-122).
  Added a `preview` dev-tool config (`vite preview`) specifically to verify PWA
  behavior against a real production build, since the dev server never registers the
  service worker.
- **Audited, not changed**: `prefers-reduced-motion` (already global via a wildcard
  `!important` override) and the sound-enabled gate (every `CBSound.play` call routes
  through one singleton synced to `AppSettingsContext.soundEnabled`, no bypasses found)
  — both confirmed already correct rather than needing new code.
- **Checks:** ✅ CI (self-hosted) + local: typecheck · lint · test (188, unchanged —
  config/asset work, no new logic) · build. **Manually verified against a real
  production build** (`vite preview`, not the dev server): manifest fetches with
  correct icons/theme/display, service worker registration is active, inspected the
  Workbox precache directly and confirmed the actual app shell (`index.html` + JS/CSS)
  is a cache hit — not just "a service worker exists."
- **Fresh review:** ✅ approve, no blockers — independently re-verified every claim in
  the verification doc rather than trusting it: re-ran `npm run build` and confirmed
  icon dimensions match their manifest declarations via `file`, confirmed
  vite-plugin-pwa injects only one manifest link/no duplicate meta in the built
  `dist/index.html`, confirmed the inline `paddingTop` override composes correctly with
  Tailwind's `py-2` (only overrides the top component), and independently re-read the
  reduced-motion CSS and sound-gate wiring rather than accepting the audit's prose.
  Nits not actioned (cosmetic/informational, no correctness impact): a real-device
  glance to confirm `black-translucent` status-bar contrast; binary PNG pixel content
  is unreviewable from a diff (dimensions were verified, which is the practical check
  for a low-risk change); `includeAssets` is about Workbox precaching, not file
  copying (already correct, just a naming-clarity note for future readers).
- **Undo:** `git revert b806d2a`.

## 2026-07-15 · (no Linear issue) · Creature Companion mini-app (Tamagotchi v1) — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/12 → squashed to `main` as `b1b2b84`.
- **Gate:** `MERGE_ALLOWED` (medium risk — `feature` label + `src/` paths; no
  auth/supabase/migration paths; confirmed against the actual diff by the fresh-context
  review). No irreversible outward actions.
- **Scope:** new toggleable 🐾 Creature mini-app — starter flow (4 species, name, adopt;
  one creature per child), hunger/cleanliness/energy derived from an append-only care
  log (never stored) with real-time decay (24/36/48h), Feed 2★/Clean 2★/Train 3★ through
  the existing star ledger, cosmetic-only neglect, new design-system `CBSprite`
  sheet player (reduced-motion-safe, emoji fallback until Leon's pixel art lands).
  Persistence on the `usePersistentState` localStorage seam (`st_creatures`,
  `st_creature_care`) shaped 1:1 for the future SQL; spec amended to record that the
  migration + RLS tests belong to BAK-141 (no DB change here).
- **Checks:** typecheck/lint/test/build green — 217/217 tests; TDD trail + browser
  verification (decay math, denial path, paid feed) in
  `.agent-loop/runs/20260715-194107-creature-companion/verification.md`.
- **Review:** fresh-context PASS, zero blockers; 4 of 6 non-blocking findings fixed
  pre-merge (palette tokens, hero-switch animation reset, NEED ★N affordance, test
  name). Follow-ups: CBSprite per-src load caching + reduced-motion subscription when
  real art lands; decay tuning (24/36/48h) flagged for family play-test.
- **Known gap:** no Linear issue (MCP unauthenticated during the run) — spec + plan in
  `docs/superpowers/` serve as the issue record; branch name deviated from
  `leon/bak-<n>-<slug>`.
- **Undo:** `git revert b1b2b84`.

## 2026-07-22 · (no Linear issue) · Sprite dev gallery + CBSprite load cache — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/14 → squashed to `main` as `d18af90`.
- **Gate:** `MERGE_ALLOWED` (medium — src/ paths, dev-only surface, no economy change;
  confirmed by fresh-context review). No irreversible outward actions.
- **Scope:** dev-only `/sprites` route (URL-only, like `/preview`): species × clip grid
  through the real `CBSprite`, per-species loaded-sheet counters, 2×/4×/6× scale toggle,
  reduced-motion notice. `CBSprite` gained a per-src load cache (no emoji flash on clip
  switch; closes the Creature Companion review follow-up). Unblocks Leon's sprite art:
  drop PNG in `public/sprites/<species>/`, refresh, judge.
- **Checks:** typecheck/lint (zero warnings)/test 224/224/build green; review PASS with
  0 blockers, 4 non-blocking findings all fixed pre-merge (`1a534f1`). Live art workflow
  browser-verified with a generated test sheet (removed before merge).
- **Undo:** `git revert d18af90`.

## 2026-07-22 · (no Linear issue) · Creature Adventures "Star Voyages" (Finch-inspired) — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/15 → squashed to `main` as `ee49e00`.
- **Gate:** `MERGE_ALLOWED` (medium — src/ paths only, localStorage persistence, no
  economy change; confirmed twice by fresh-context review). No outward actions.
- **Scope:** completing all tasks in a time block charges an adventure (purely derived:
  completed blocks − departures today). Kid picks one of 5 authored destinations
  (2h–8h); stats freeze while away; care hidden; return brings a deterministic story
  postcard + souvenir (seed fixed at departure, hashStr, 70/25/5 rarity) onto a
  per-child keepsake shelf. New: destinations.ts catalog, lib/adventure.ts (TDD),
  computeStat away-intervals, useCreature depart/postcards, DestinationPicker/Postcard/
  KeepsakeShelf, CreaturePage integration.
- **Review:** first pass BLOCKED on a real visual defect (dialogs missing comic-panel
  framing — plan's component code omitted the CBDialog panelStyle convention); fixed in
  `fac1e9a` + 3 non-blocking findings taken (hook layering, append-only content note,
  visible flavor text). Re-review PASS with visual + computed-style confirmation.
- **Checks:** typecheck/lint/test 251/251/build green; full loop browser-verified twice
  (independent passes) incl. live stat-freeze proof and seed-determinism check.
- **Follow-ups:** reward pools are append-only (index-derived) until BAK-141 persists
  resolved souvenir keys; log/seen-list compaction folds into BAK-141.
- **Undo:** `git revert ee49e00`.

## 2026-08-12 · (no Linear issue) · Quests Mission Strip — home screen rework — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/18 → squashed to `main` as `aae77df`.
- **Gate:** `MERGE_ALLOWED` (medium — src/ + docs/ paths only, no data-model/persistence
  change, stars.ts/ledger untouched; fresh-context review round 2 PASS). No outward actions.
- **Scope:** Leon's Direction A + "go bigger": one animated **MissionStrip** (parallax
  starfield, milestone planets, rocket with flame/exhaust/bob, crew avatars riding as
  passengers, landing at 100%) replaces all three progress surfaces (mission-jar banner,
  RocketRail, HeroBanner — deleted). New `lib/journey.ts` (TDD) + `mixHash` in lib/hash.
  **CBAvatar** animated sprite avatars (idle/celebrate, static fallback until Leon's art;
  `/sprites` gallery section added) rendered through CBCrewDot app-wide. Card chrome diet:
  uniform grid, mosaic/`auto-rows-fr`/#N badges/oversized bursts removed (fixes the
  half-empty hardcoded bedtime hero card + sibling row inflation, both measured); crew
  buttons gained accessible names; DayPicker slimmed.
- **Measured:** boxes above the fold 58 → 31 (desktop); mobile first-card 485px → 342px;
  progress readout now renders exactly once.
- **Checks:** ✅ CI (self-hosted) + local typecheck · lint · test (381) · build. Live
  browser-verified desktop+mobile: rocket flight on completion, crew-filter solo ride,
  100% landing + celebration, no sibling card inflation.
- **Review:** round 1 **BLOCKED** on two real bugs invisible to jsdom (cb-rocket-bob
  animating the CSS `translate` property cancelled the rocket's Tailwind-translate
  centering — different position under reduced motion; starfield degenerate from linear
  hashStr + signed shifts — near layer 100% off-panel). Fixed in `852dced` with regression
  tests; round 2 PASS with independent node + browser repro. 4 non-blocking findings also
  taken (planet double-shift, phantom whoosh on day/filter switch, caption-accurate
  aria-label, CBAvatar probe cache + celebrate guard).
- **Follow-ups (minor, open):** screen readers announce the caption twice (region name =
  visible text); mobile first-card 342px vs ~250px aspiration (would need merging control
  rows — declined for kid tap targets); avatar/rocket sprite art is Leon's (drop sheets at
  `public/sprites/avatars/<childId>/`, conventions in the /sprites gallery).
- **Undo:** `git revert aae77df`.
