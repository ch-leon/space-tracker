# Spec Review — PR #17

Fresh-context reviewer, no prior context. Spec:
`docs/superpowers/specs/2026-07-26-family-goals-and-purchase-history-design.md`.

Both originating user requests are satisfied: multiple concurrent pooled goals with per-hero
pledging, and a family purchase log.

## Blocking

**1. An armed pledge committed the amount captured at arm time, not live `available` — a
family could overdraw the bank.**

The spec's own guard: *"`clampPledge` must read live `available` at commit time, never a
value captured when the pledge was armed."* The clamp only ran at render
(`GoalPanel` computing `pledgeOptions`); `PledgeControl` stored the chosen amount in state
and committed it verbatim. Neither `GoalsPage` nor `addPledge` re-clamped. Because each panel
owns its own armed state, two panels could be armed before either committed.

Reproduced by execution and independently re-confirmed with a failing test: with
`totalStarsEarned = 30` and two open goals, arming `+★25` on both then tapping a hero face on
each pledged **★50 against a ★30 bank**. `availableStars` floors at 0, so the deficit was
silently absorbed and 20 stars conjured into goal progress. The pre-existing test
"pledging to one goal reduces what the other can take" only covered the sequential
arm→commit→arm order, which is why it slipped through.

**Resolved** — `PledgeControl` now receives live `available`/`remaining` and re-clamps via
`clampPledge` inside the hero-tap handler, recomputing rather than trusting the last render.
If the bank empties entirely while armed, the prompt is withdrawn. Covered by a page-level
regression test that arms both goals before committing either, plus two `PledgeControl`
unit tests for the shrink and empty cases. The spec's guard section was expanded to spell out
the failure mode.

## Non-blocking — addressed

- **Unknown `childId` rendered no dot at all**, not the neutral dot the spec requires, so the
  crew dots could sum to less than the displayed total with nothing accounting for the gap.
  Now renders a muted `?` dot carrying the departed hero's stars. (The *retention* half was
  already correct: the pledge stays in the ledger and the goal total is unaffected.)
- **History was not grouped by date** — one flat list repeating the date per row. Now grouped
  under a date heading per day.
- **The spec mandated an `st_ledger_migrated` flag that the code deliberately omits**, and a
  `newId('spend')` reconciliation id where the code uses a fixed `'spend_legacy'`. The code is
  right and the spec was stale — a flag written from a `useState` initializer breaks under
  StrictMode double-invocation and previously discarded the migration outright. Spec amended
  to require purity and to record why, with a testing note that first-load initializer work
  must be tested inside `<StrictMode>`.
- **`CBSound.play('coin')` fired on every pledge**, where the spec places a celebration at the
  REACHED transition. A pledge that completes the goal now plays `tada` instead.

## Non-blocking — accepted as-is

- **Zero-clamping steps are omitted rather than rendered disabled.** The spec says a step
  clamping to 0 "renders disabled"; the implementation filters zeros and substitutes the
  "NO STARS YET" label. Nothing is tappable and the message appears, so the intent holds and
  the mechanism is what makes the collapsed-steps guard work. Not changed.

## Verified as matching the spec

- Every other guard: cost > 0 (incl. NaN via `Number.isFinite`); 3s arm timeout;
  reached goals swapping out the pledge control and redeemed goals never reaching the panel;
  `clampPledge` as the sole clamp implementation; delete refunding with a warning naming the
  star count and cascading in the ledger; redeemed goals undeletable at both layers;
  removed-hero pledges retained with `FamilyContext` untouched; corrupt storage degrading to
  empty.
- `partitionGoals` ordering: REACHED above ACTIVE, then `createdAt` ascending; redeemed by
  `redeemedAt` descending; `filter` before `sort` so the caller's array is not mutated —
  including the "a pledge does not reorder" case.
- Migration behaviour otherwise exact: legacy `st_purchases` converted, excess preserved as
  one row, `st_purchases` retained as backup, `'legacy'` rendering as "Earlier spending".
- Attribution asymmetry: `addPledge` records `childId`; `addPurchase` takes no `childId`, with
  `StarSpend.childId` left optional for a future opt-in.
- Ledger refactor: `spendStars` fully eliminated (only comment references remain), both
  callers rewired, `totalStarsSpent` gone from persisted `StarStats`.
- Out-of-scope items untouched: no per-child purchase attribution, no recurring/auto-funded
  goals, `shop/rewards.ts` unmodified.
- Both "Docs to update" items happened: `CONTEXT.md` glossary and `docs/PRD.md` user stories.

## Could not verify

Nothing was left unverifiable by inspection. The "No RLS tests in this change" carve-out is
accurate (no `supabase/` directory), and the BAK-141 table requirements are forward-looking.
