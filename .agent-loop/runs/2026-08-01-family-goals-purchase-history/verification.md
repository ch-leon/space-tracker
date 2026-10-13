# Verification — family goals + purchase history (PR #17)

Branch `leon/bak-family-goals-purchase-history`, merge-base `bb7615b`.

## Required checks (`.agent-loop/checks.yml`)

Run after the fresh-context review fixes landed.

| Check | Command | Result |
|---|---|---|
| typecheck | `npm run typecheck` | pass (no output) |
| lint | `npm run lint` | pass (no output) |
| test | `npm test` | pass — **40 files / 350 tests** |
| build | `npm run build` | pass — built in 869ms |

CI: "Verify (macOS self-hosted)" passed in 39s on the pre-review-fix commit; re-run pending
for the fix commit.

### Correction to an earlier figure

An earlier run of this branch reported **"73 files / 595 tests"**. That number was inflated:
Vitest was collecting a stale git worktree at `.claude/worktrees/tamagotchi-creature-feature-86160e`,
which contributed **251 of the 595**. Only 344 were this checkout's own. The first fix
(`11c4604`) excluded `.worktrees/` but missed `.claude/worktrees/`; the exclusion now covers
both and extends `configDefaults.exclude` instead of replacing it. Confirmed with
`npx vitest list | grep -c worktrees` → `0`.

This mattered beyond arithmetic: for part of this branch's life `npm test` was not a
trustworthy gate, which is precisely what `checks.yml` relies on it to be.

## Manual verification

Performed in the running dev server (`npm run dev`), Chrome via the in-app browser.

**Migration — bank total must survive the upgrade.** Seeded pre-ledger state
(`st_purchases` = one 60★ movie row, `st_star_stats.totalStarsSpent` = 75,
`totalStarsEarned` = 300), hard-reloaded:
- `st_star_spends` = the converted 60★ `PURCHASE` row **plus** a 15★ `legacy`
  reconciliation row → `totalSpent` exactly 75
- Rendered STAR BANK read **225** with "75 spent so far" — identical to pre-upgrade
- `st_purchases` left untouched as a backup

**Feature walkthrough.** Parent mode (PIN `0000`) → created "Trampoline" (★60) and
"Zoo day out" (★150) → both rendered side by side, oldest first, each with its own cost
stamp and pledge steps → armed `+★50`, all three hero faces offered, tapped Leo → 50★
`PLEDGE` with `childId: leo` → Mia pledged the final 10 → panel flipped to `★60 / ★60`,
green `DONE!` burst, `✓ REACHED!`, crew dots showing Leo ★50 / Mia ★10 → "WE DID IT"
archived it to the trophy shelf and the bank **stayed at 100** (a delivered reward is not
refunded).

**Cross-feature.** Bought "Choose dessert" in the shop (two-tap confirm intact) → appeared
in Goals history, newest first, ★90 total, with the creature-care spend correctly excluded.
Fed the creature → spend total 120 → 122 with a `CARE` row of 2, confirming the Stage 1
regression (care must still cost stars) holds in the real app.

**Presentation.** No console errors. Tablet viewport (768×1024 — the iPad-first target)
reflows to a single column with pledge steps wrapping 2×2 and no horizontal overflow.

## Checks deliberately not run

- **RLS tests.** No `supabase/` directory exists yet; state is localStorage behind
  `usePersistentState`. The spec records the `family_goal` / `star_spend` tables and their
  family-scoped policies as a requirement for BAK-141.

## Test seams the code revealed

- `renderHook` does not wrap in `<StrictMode>`, so it cannot catch an impure `useState`
  initializer. A `strictWrapper` now exists in `StarLedgerContext.test.tsx`; anything doing
  first-load work in an initializer should use it.
- Two-step confirm flows with a timeout resist `userEvent` + fake timers (deadlock). The
  repo idiom is `fireEvent` + `act(() => vi.advanceTimersByTime(...))`, per
  `ShopPage.test.tsx`.
