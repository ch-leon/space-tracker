# Deep Review Panel — PR #17

High-risk gate. Three independent fresh-context reviewers, each with a distinct lens, each
instructed to find a reason NOT to merge and to default to `block` when uncertain. None was
told what the others or the earlier fresh-context review had found.

## Verdicts

| Lens | Verdict | Blocking findings |
|---|---|---|
| Correctness (logic, edge cases, data integrity) | **clear** | 0 |
| Security / risk (auth, persistence, irreversible effects, blast radius) | **block** | 1 |
| Spec faithfulness (criteria met, no creep, no gaps) | **clear** | 0 |

**Panel result: FAILED on the first pass** (one blocker) → merge held, per `deep-review`'s
"prefer false holds over false merges". Blocker fixed in-run at `35ac378`; see below.

## Blocking finding — resolved

**"WE DID IT!" was a one-tap, unconfirmed, permanently unrecoverable action.**
`src/features/goals/GoalPanel.tsx`

A parent in parent mode — perhaps only there to fix a goal's title — could mis-tap `WE DID IT!`
and immediately stamp `redeemedAt`. From that moment there is **no recovery path in the app at
all**: `deleteGoal` no-ops on a redeemed goal, the trophy shelf renders no controls, there is
no `unredeemGoal`, and `redeemGoal`'s own guard blocks a re-stamp. Recovery required
hand-editing localStorage. The button also sat directly above the `Edit goal` / `Delete goal`
row on a touch-first iPad UI.

What made this blocking rather than a nit: **the confirmation gradient was inverted.** Every
comparable control in the codebase confirms first — `removeChild` and `deleteActivity` use
`window.confirm`, the shop uses a two-tap arm, and `deleteGoal` — added in this same PR and
strictly *less* destructive, since it refunds — already had a two-step inline confirm with an
explicit star-count warning. The only unrecoverable action in the feature was the only one
without a confirm.

**Resolved** — redeem now takes a second confirming tap ("Got the real reward? This can't be
undone." → `YES, WE DID IT` / `NOT YET`), and arming one confirm cancels the other so
"refund everything" and "burn everything" can never be on screen together. Three new tests
plus manual verification in the running app: one tap warns and redeems nothing, `NOT YET`
backs out, only the second tap archives, and the bank is unchanged throughout.

## Non-blocking findings actioned in-run

- **A corrupt `st_purchases` silently inflated the bank, permanently** — raised independently
  by the correctness and security reviewers, which is why it was actioned despite being
  non-blocking. One `try` wrapped both legacy reads, so an unreadable purchase list also
  discarded a readable `totalStarsSpent` and persisted an empty ledger — refunding every star
  the family had ever spent, and strictly worse than pre-change behaviour, which would have
  lost only the itemised history. Keys are now read independently, with two tests.
- **`removePledge` had no redeemed-goal guard** while `deleteGoal` did — a trap for the next
  caller, on a balance-bearing API. Guard added.
- **Non-integer goal costs were accepted** — a ★2.5 goal wrote a fractional spend and offered
  a child "Pledge 2.5 stars". Now requires a whole number ≥ 1.
- **Parent-mode gating of edit/delete had no test**, though the spec names it. Added.
- **Spec/code contradictions** where the panel judged the code right and the spec stale:
  `tada` on reaching, zero-clamped steps omitted rather than disabled, the `canAfford` rename.
  Spec amended in all three places, plus a misattributing code comment removed.

## Non-blocking findings accepted as follow-up

- **Overdraw is reachable only if two pledge commits land in one React batch.** The
  correctness reviewer proved it with synthetic `fireEvent` calls inside a single `act()` but
  could *not* reproduce it from real gestures — React 18 flushes discrete events in a
  microtask, so separate taps always re-render in between, and iOS Safari does not emit
  `click` for concurrent touch points. Reported as unproven. The structural point stands and
  is worth a follow-up: the only authority over "don't overdraw" is a prop snapshot in a leaf
  component, and `addPledge` will record any amount it is handed (including a negative one).
  A commit-time clamp inside the ledger would make the invariant enforceable at the data layer.
- **Corrupt-but-valid-JSON under `st_star_spends` white-screens the app.** Pre-existing
  `usePersistentState` behaviour across every key, but the blast radius is new: this provider
  sits above the router, so there is no partial-failure mode.
- **Revert safety is code-only, not state-only.** `git revert` restores the code, but
  post-upgrade spends live only in `st_star_spends`; a reverted build reads the frozen
  `totalStarsSpent` and stale `st_purchases`, so the bank inflates by everything spent after
  the upgrade. No git operation can undo persisted client state — recorded in
  `risk-report.md` and the digest entry.
- **`removePledge` has no UI consumer**, so a parent cannot undo one mis-attributed pledge;
  the only recovery is deleting the whole goal, which refunds every pledge.
- **Star-bank header duplicated** between `GoalsPage` and `ShopPage` — the natural next
  design-system primitive, deliberately not extracted inside a high-risk change.
- **Pre-existing, unchanged by this PR:** `enterParentMode` adopts the first PIN on a family
  that never set one, so a child can self-grant parent mode — and goal redeem/delete now sit
  behind that same door. Worth its own issue.
- **Progress rail** is the Quests rail's visual family but not a reuse of it.
- Two `PurchaseHistory` display-only notes: date-group keys assume date-monotonic rows, and
  the `legacy` reconciliation row counts toward "★N SPENT ON REWARDS" despite originally being
  creature care.

## Panel result after fixes

The single blocker is resolved and verified. Required checks green: typecheck, lint,
**40 files / 358 tests**, build. On the evidence of this run the panel's hold was correct —
the blocker was a real, unrecoverable, kid-facing data-loss path that neither the author, the
test suite, nor two of the three panel lenses caught.
