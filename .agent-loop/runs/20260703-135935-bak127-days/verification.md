# Verification — BAK-127 · Days "Time Explorer"

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **182 tests** (was 169; +13) across 24 files |
| `npm run build` | ✅ |

## What landed
- **`lib/date.ts`**: `yesterdayTodayTomorrow(reference)` — native `Date` arithmetic (not
  modular label math), correctly spans week/month/year boundaries.
- **`features/days/dayStickers.ts`**: the 7 fixed emoji+colour pairings (🍎 Mon red …
  🛌 Sun pink). Colours still come from the `CB` palette — what's fixed is the pairing
  to a specific weekday, not the value itself.
- **`DaysPage.tsx`**: tap-to-place (no drag), 3 slots + a tray that hides placed days,
  swap-on-occupied-slot semantics, shake + "NOT IN ORDER YET" on a wrong full board
  (stays editable), win → confetti + "AMAZING! ★ +5", idempotent per (child, date).

## Design decision — added a "Playing as" picker
The visual design doesn't show a per-player picker for Days (unlike Focus's explicit
pilot selector), but the issue's own idempotency spec ("UNIQUE family, child, date")
requires per-child attribution. Added a compact picker, consistent with Focus's
per-child bonus tracking (BAK-126) — the same reasoning applied a second time, now a
consistent pattern across both mini-apps.

## Two real bugs found via manual browser testing, not caught by initial tests
1. **"Already earned" message showed on a genuine first win.** `alreadyWonToday` was
   recomputed reactively from `daysWins` state — but by the time the win UI rendered,
   `setDaysWins` (called in the same event handler) had already committed, making the
   check see "already true" immediately after its own first award. Fixed by capturing
   the pre-check value (`alreadyWonBeforeThisCheck`) synchronously before any state
   mutation, storing it in dedicated state (`wonWithoutNewStars`) for the UI to read.
2. **Confetti was suppressed on replay wins**, contradicting my own stated design
   ("replays still celebrate, only the star award is idempotent"). Same root cause —
   fixed by making confetti fire unconditionally on `status === 'won'`.
   Both bugs were only visible by actually completing the puzzle in the browser and
   reading the resulting UI text/localStorage; my original test suite had a coverage
   gap (it asserted the message's presence on a *second* win, but never asserted its
   *absence* on the first). Added that missing assertion.

## Manually verified live in-browser
Full tap-to-place flow: tray → held (visually lifted) → slot placement → swap-on-occupied
→ lift-back-when-tapping-a-filled-slot-with-nothing-held. Correct board (Thu/Fri/Sat for
the test date) → "AMAZING! ★ +5", confetti, ledger shows exactly +5 attributed to the
right child with no stray keys. Replaying the same day → celebration still fires, message
correctly shows this time, ledger stays at 5 (not 10).
