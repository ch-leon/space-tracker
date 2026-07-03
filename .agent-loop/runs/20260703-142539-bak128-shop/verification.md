# Verification — BAK-128 · Star Shop

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **188 tests** (was 182; +6) across 25 files |
| `npm run build` | ✅ |

## What landed
- **`features/shop/rewards.ts`**: the fixed `CB_REWARDS` catalog (4 Treats, 2 one-time
  Unlocks, 2 Big rewards) — explicitly code, not data, per the issue's own framing
  ("the seam the future avatar shop generalises").
- **`features/shop/ShopPage.tsx`**: star-bank wallet header (available/spent), three
  category sections, price-tag burst per card, REDEEM!/NEED ★N button, "✓ UNLOCKED!"
  for one-time rewards, "redeemed N×" for repeatables, transient "YES!!" burst on
  purchase, denied-shake + nope sound on an unaffordable tap.
- **`types.ts`**: added `description` to `Reward` (needed by the card copy; was missing
  from the original BAK-140 type stub).
- Purchases persist to `st_purchases` (a `Purchase[]`); the star ledger's existing
  `spendStars` (already overspend-safe, built in BAK-125) is the single source of truth
  for whether a purchase is allowed — the UI never decides that on its own.

## Correctness — no overspend, no double-charge
`spendStars` in `useStars.ts` was already correct going into this feature (checks
`availableStars(...) < cost` before committing the spend) — this issue's job was to
wire the UI to *actually* call it and never bypass it for the "looks affordable"
decision. Verified both directions:
- **Mutation-tested the happy path**: temporarily short-circuited the `spendStars` guard
  in `buy()` (`if (false && !stars.spendStars(...))`) — 4 of 6 tests failed immediately
  (overspend test, one-time-unlock-charged-once test, repeatable-double-buy math, and
  the redeemed-count test), confirming the suite actually pins the no-overspend and
  correct-charging behavior rather than just exercising the UI. Reverted before commit.
- One-time rewards: the "owned" branch removes the buy button entirely once purchased
  (not just disables it), so there's no code path back into `buy()` for an owned reward.

## Manually verified live in-browser
- Seeded 60 stars → bought "15 min screen time" (★25) → bank correctly dropped to 35,
  "25 spent so far", "redeemed 1×" shown, `st_purchases` has exactly one clean entry.
- Clicked "Stay up +30 min" (★50) while only holding 35 → shake class applied
  transiently, ledger and purchases list **unchanged** (still totalStarsSpent: 25).
- Topped up to 200 stars → bought "Hero cape" (one-time, ★80) → card shows
  "✓ UNLOCKED!" with no button in the DOM at all (can't be re-triggered), ledger shows
  exactly one ★80 purchase (totalStarsSpent: 105 = 25 + 80, not double-charged).
- Verified mobile layout (375×812): wallet card and reward cards stack to a single
  column cleanly, bottom tab bar (Shop highlighted) unaffected.
- No console warnings/errors at any point.
