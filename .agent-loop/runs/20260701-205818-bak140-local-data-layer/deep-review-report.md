# Deep-Review Panel — BAK-140

Routed to the robot panel because the diff touches the `auth` high-risk path
(`src/contexts/AuthContext.tsx`). 3 independent fresh-context reviewers.

**Panel result: 1 blocker found → FIXED in-run → now clear.**

| Lens | Verdict | Summary |
|---|---|---|
| Security / Risk | ✅ clear | AuthContext is a harmless local stub; no secrets committed; PIN kid-gate correctly not presented as real security (deferred to BAK-141); no outward actions; single local family → no cross-tenant leak. |
| Correctness | ⛔→✅ **BLOCK (fixed)** | `removeChild` last-child guard only protected the roster; `setActivities`/`setCompletions` ran unconditionally → a refused removal silently wiped the surviving child's assignments + completions. |
| Spec-faithfulness | ✅ clear | Data model + context split + "derived never stored" + resolved product decisions all faithful; correctly scoped (data layer only). Flagged a stray reviewer probe file (removed). |

## Blocker resolution
- **Fix:** `FamilyContext.removeChild` now early-returns the whole operation when `children.length <= 1` (reads `children` from closure; added to deps). `src/contexts/FamilyContext.tsx`.
- **Regression test:** strengthened the removeChild test to give the last child a completion + assignment, then assert both survive the refused removal. `src/contexts/FamilyContext.test.tsx`.
- **Re-verified:** typecheck · lint · test (45) · build all green.

## Non-blocking follow-ups (carry to later issues)
- BAK-141: replace `hashStr` PIN with a real salted KDF server-side; never trust the client gate.
- Focus/Days issues: enforce `BonusStarEvent` idempotency (Days unique-per-day; Focus one-row-per-mission) at the write path.
- Crew filter / Family HQ: clear a dangling `AppSettings.filterChild` when its child is removed.
- `DailyProgress.completed_at` to be added when streak logic lands.

Decision: blocker fixed + covered by test; security & spec clear → deep-review passed → merge-policy may merge with `--deep-review passed`.
