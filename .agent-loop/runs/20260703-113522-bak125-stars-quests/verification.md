# Verification — BAK-125 · Star economy engine

**Branch:** leon/bak-125-stars-quests-page · **Scope:** engine only (`lib/stars.ts`, `useStars`
hook). The Quests comic page UI (rocket/celebration/mosaic) is a separate, immediately
following PR that consumes this — kept out to keep this PR reviewable.

## Risk note (read before classifying)
BAK-125's Linear label is `risk:high`, set when the plan still had this issue touching
Supabase migrations/RLS for `daily_progress`/`daily_variety`. This diff is **local-only**:
pure `src/lib` functions + a hook over the existing local `FamilyContext`. No auth, no
migrations, no payment path. Recommend classifying this PR's actual risk as **medium**
(path-based: `src/` only) rather than inheriting the issue's stale high label. The real
Supabase/RLS work for these tables is still owed under BAK-141.

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **97 tests** (was 61; +36) across 14 files |
| `npm run build` | ✅ |

## What landed
- **`lib/stars.ts`** (TDD): `isLuckyDay` (deterministic per-date, 20% via `hashStr`, no
  persisted flag needed), `possibleForDay`, `earnedForDay` (lucky-day gain ×1.5),
  `starGoalForDay` (fallback 50, lucky ×0.75), `progressPercent` (capped, never NaN),
  `streakBonus` (3/7/14/30 thresholds), `availableStars` (floored at 0).
- **`lib/completions.ts`** — extracted `toggleCompletionIn`, shared by `FamilyContext` and
  `useStars` so the two can never disagree on toggle semantics (small refactor of already-
  merged BAK-140 code, justified by directly serving this feature's correctness).
- **`lib/date.ts`** — `dateForDayInWeek`: resolves the day-picker's weekday label to a real
  calendar date within the current Mon–Sun week (see design decision below).
- **`hooks/useStars.ts`** — the star ledger: `statsFor(day, date)`, `toggleTaskCompletion`
  (wraps `FamilyContext.toggleCompletion`, applies the lucky multiplier, updates the
  lifetime ledger and streak), `spendStars` (blocks overspend).

## Design decision — day picker vs. per-date completions
The day picker selects a **day-of-week label**, but completions are keyed by a **real
calendar date** (ADR-0002). Resolved as "that weekday, within the current week" —
`dateForDayInWeek`. Lets a parent catch up on an earlier day this week without abandoning
per-date correctness. Flagging prominently since it's a judgment call made to keep
momentum, fully reversible in review.

## A bug caught by writing the test first (TDD paying off)
Designing the "toggle off then back on the same day" test surfaced a real defect: the
initial implementation kept `wasFullBefore` as "was yesterday's *recorded* pct ≥100",
which resets to false the moment a completed day dips below 100% — so re-completing the
same task on the same day would **re-award the streak bonus**. Fixed by tracking
`streakAwardedDates` (permanent per-date flag, never reset) instead of deriving "already
awarded" from the mutable progress history. Regression test included and would have
caught the original bug (uses a streak-3 crossing with a nonzero bonus, not streak-1).

## Also caught: a flawed test, not an implementation bug
A `starGoalForDay` test searched only 28 fixed January dates for one lucky + one
non-lucky example; by chance none of those 28 were lucky, so the loop silently fed an
empty string into the function under test. Fixed by searching a properly large sample
(5000 real dates) with an explicit "was one found" assertion, so a future recurrence
fails with a clear message instead of a confusing wrong-value diff.

## Update — fresh-context review found two more real gaps, both fixed
The reviewer flagged (1) a rounding mismatch — the per-toggle ledger delta rounded each
task's stars independently, while `earnedForDay` rounds the day's summed total once, so
two odd-value completions on a lucky day could drift the lifetime ledger from what the
UI reports for that day — and (2) a same-render double-toggle race, where two calls to
`toggleTaskCompletion` before React re-renders would both read the same stale
`completions` snapshot.

**Fixes:**
- Ledger delta is now `earnedForDay(after) − earnedForDay(before)`, using the same pure
  function everywhere — the ledger can no longer disagree with the day-level total.
- A `completionsRef`, advanced synchronously inside `toggleTaskCompletion` (not just on
  re-render), so a second call in the same tick reads the first call's effect.

**Verified empirically, not just asserted:** I stashed the fix and confirmed both new
regression tests actually fail against the pre-fix code (rounding: 16 vs. expected 15;
same-tick: `currentStreak` stuck at 0 despite the day being truly 100% complete), then
restored the fix and confirmed both pass. One test needed a second pass — my first
same-tick test used a lucky date where the reduced goal (×0.75) coincidentally equaled a
single assignee's own boosted contribution, masking the bug behind an accidental "100%".
Rewritten to force a non-lucky date, removing the coincidence. 99 tests total (+2 from
the prior 97).
