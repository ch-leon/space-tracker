# Verification — BAK-126 · Focus mini-app

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **169 tests** (was 146 on `main`; +23) across 23 files |
| `npm run build` | ✅ |

## What landed
- **`useStars` extended** with `addBonusStars(childId, stars, dayOfWeek, date)` — Focus/Days
  bonus stars, independent of task completion, feeding the same daily jar (can push a day
  to 100% and trigger a streak) and the lifetime bank. Attributed **per child** (an
  improvement over the original app's un-attributed demo counter — see design decision).
  Extracted `applyDayOutcome` so `toggleTaskCompletion` and `addBonusStars` can't disagree
  on streak-crediting rules.
- **`statsFor` gained an optional `childId`** — QuestsPage's previously-duplicated manual
  filtered-stats calculation is now a single call through the real engine.
- **`CBConfetti`** (design-system) — a one-shot particle burst using the `cb-confetti`
  keyframe that's existed since BAK-120 but was never actually used. Retrofitted into
  Quests' `Celebration` (closing a gap: FEATURE_SPEC says "confetti + celebration",
  the original implementation only had the static KA-POW stamp).
- **`features/focus/`** — `modes.ts` (the 4 spec presets + `formatClock`), `FocusPage.tsx`
  (pilot picker, mode picker, wall-clock `endsAt`-based timer surviving pause/resume,
  one-shot completion, mission log, SKIP gated behind parent mode).

## Design decision — bonus stars attributed per child
FEATURE_SPEC says bonus stars are "added to the day's earned total on the unfiltered
'everyone' view," modeled on the original demo's un-attributed counter. Since Focus
already has a pilot selector, I attribute each bonus to that specific child and let a
filtered "<Name>'s jar" view show their own bonus too (not just the aggregate) — more
correct than the demo's limitation, not a deviation from the actual intent.

## A bug caught before merge via manual browser inspection, not tests
Precision note (per review): `applyDayOutcome` is new *in this PR* — extracted from
`toggleTaskCompletion`'s inline streak logic to share it with `addBonusStars`. That
refactor introduced the bug, it wasn't a latent pre-existing one. Its return value
includes `streakBonusStars` (an intermediate value for computing the ledger total), and
both call sites spread the *entire* return object into persisted `StarStats`, silently
leaking that field into `localStorage` — TypeScript's structural typing doesn't flag
extra properties from a spread the way it would an object literal. Caught by inspecting
`localStorage.getItem('st_star_stats')` in the browser during verification, not by any
automated test, before this ever reached `main`. Fixed by destructuring `streakBonusStars`
out before spreading the rest; added a regression test asserting the persisted object's
keys exactly match `StarStats`.

## Timer testing note
`userEvent` + `vi.useFakeTimers()` hung indefinitely on the second interaction in every
test (a known interaction pattern — user-event's internal event scheduling still routes
through faked `setTimeout` even with `delay: null`). Switched to `fireEvent` (synchronous,
no internal timer machinery) for all Focus tests, which resolved it cleanly.

## Manually verified live in-browser
Full mission lifecycle: pilot + mode selection, live wall-clock countdown (confirmed
against real time, not just fake timers), pause freezes the display, resume continues
from the frozen value (not restarting), SKIP (parent-mode only) completes immediately,
mission-log entry appears, bonus star lands in the real ledger and is immediately visible
on the Quests page (crew-filter chip, jar tally, rocket %) — all without any task
completion, confirming the "feeds the same daily jar" requirement end to end.
