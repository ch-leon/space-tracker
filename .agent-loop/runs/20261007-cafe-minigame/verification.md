# Cafe mini-game verification (branch claude/little-counter-improvements-6fbad4)

Spec: `docs/superpowers/specs/2026-10-07-cafe-minigame-design.md` · Plan: `docs/superpowers/plans/2026-10-07-cafe-minigame.md`

## Required checks (`.agent-loop/checks.yml`), run at HEAD after Task 13

| Check | Command | Result |
|---|---|---|
| delivery:check | `npm run delivery:check` | exit 0 |
| typecheck | `npm run typecheck` | exit 0 |
| lint | `npm run lint` | exit 0 (1 pre-existing warning, DaysPage.tsx:91) |
| test | `npm test` | 63 files, 612 passed, exit 0 (baseline before branch: 539) |
| build | `npm run build` | exit 0 |
| rls-test | n/a | no DB change in this branch |

## Reviews (fresh-context subagents, separate sessions)

Every task batch had a spec-compliance review and a code-quality review; all findings
were fixed in follow-up commits and re-gated:

- Tasks 1–6 (lib): spec PASS · quality approve-with-fixes → `bb5a29f`
- Tasks 7–8 (home + components): spec PASS · quality found overlapping Plate hit targets
  (plan defect) + animation jumps → `9c9eb1f`
- Tasks 9–10 (shift + stations): spec PASS · quality → `useStations` hook, deal-in-state,
  a11y, cooked look, narrow-layout order → `c23708d`
- Tasks 11–12 (summary, stars, checkout): spec PASS · quality found the money round not
  overlaying (cbPanel inline `position: relative` beat `.absolute`; plan defect) → `49954a4`
- Whole-branch final review: found a **Recipe soft-lock** (a toasted top bun the plate
  refuses blocked the one-slot toaster; Undo disabled on an empty plate). Fixed in
  `b6ba19e`: a refused ready item now returns to the tray (slot clears, `unpop`), with a
  regression test; spec Rules updated. Also added a real two-shifts-in-a-row star test,
  tray wobble without remount, stale mini-app lists in Shell test / CONTEXT.md / PRD.

## Browser verification (built-in browser, local auth mode, dev server :5173)

- **iPad portrait 768×1024, Match shift:** home cards render; stations cook (rings fill,
  turn green with ✓ stamp); ready items plate on tap; wrong tile nudges; serve advances to
  customer 2; tip jar increments. `scrollHeight === innerHeight` (no page scroll). No
  console errors. All cafe buttons ≥ 48×48 (only shell header 44px buttons and 36px crew
  dots — both pre-existing patterns — are smaller).
- **iPad portrait, Checkout shift:** after a correct serve the money panel is
  `position: absolute` covering the shift, shift content carries `inert`, no page scroll;
  $2+$2 enables PAY $4; paying banks $4 in the jar and advances to customer 2.
- **320×568:** no horizontal overflow; buttons ≥ 48px; page scrolls vertically (1110px),
  same as Days at that size (816px) because the Shell header + bottom nav take the room.
  Accepted: iPad-first PWA, parity with existing mini-apps.
- **Soft-lock fix confirmed in the browser (Recipe, iPad):** toast Top Bun first → tap the
  ready slot → slot reads "toaster slot 1, empty", nothing on the plate, no console errors.
- **Not visually verified:** the celebration slap bursts. The browser pane was hidden
  during the run, which freezes CSS animations at frame 0 (confirmed: burst and face
  present in DOM with the keyframe-0 transform/opacity). Same `CBBurst slap` mechanism
  Days uses in production. Reduced motion inherits the global clamp; no bespoke keyframes.
