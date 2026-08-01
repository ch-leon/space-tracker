# Standards Review — PR #17

Fresh-context reviewer, no prior context on the change. Axes per `.agent-loop/review-rubric.md`.

## Blocking

**1. Dead edit seam in the goal editor — no UI path could reach it.** `GoalsPage.tsx`
declared `editTarget` but the only writer set it to `undefined`, so `GoalEditorModal`'s
`initial` prop, its `EDIT GOAL` branch, and `saveGoal`'s update half of the upsert were all
unreachable in production while being unit-tested — the suite read as if editing worked.
Both sibling editors (`FamilyHqPage` for heroes and activities) wire real entry points, so
this was a deviation from the house pattern rather than an instance of it.

**Resolved** — `GoalPanel` now renders a parent-mode "Edit goal" control, `GoalsPage` passes
`onEdit`, and a page-level test asserts editing upserts in place rather than duplicating.

## Non-blocking — addressed

- **Wrong hover primitive on tappable crew dots.** `PledgeControl` used `cb-interactive`;
  all five existing tappable `CBCrewDot` call sites use `cb-bump`, which `global.css`
  documents for circular tokens. Switched.
- **Form error not announced.** `GoalEditorModal`'s inline error lacked `role="alert"`,
  unlike every other inline form error in the repo. Added.
- **`cb-pop` used without `cb-lift`.** Documented as a pair; `cb-pop` is also absent from
  the transition list, so its hover shadow snapped 5px→7px unaeased on a panel that is not
  itself clickable — a false affordance. Removed.
- **`clampPledge` docstring overstated the guarantee.** Claimed to be "the single place
  overdraw is prevented" while enforcement actually lived in the render path. This turned
  out to be the same root cause as the spec review's blocking overdraw bug; the docstring is
  now accurate *and* the guarantee is real (commit-time re-clamp).
- **`vite.config.ts` replaced vitest's default `exclude` instead of extending it,** dropping
  built-in patterns. Now spreads `configDefaults.exclude`.
- **Redundant `CBCrewDot` prop construction.** `child={{ name, avatar }}` where `Child` is
  structurally assignable; all other call sites pass the child through. Simplified.

## Non-blocking — accepted as follow-up

- **Star-bank header duplicated between `GoalsPage` and `ShopPage`**, including an ad-hoc
  `4px` border and `5px` shadow that bypass the exported `CB_BORDER` (3.5px) / `CB_SHADOW`.
  It matches the existing `ShopPage` code so it is not a regression in this diff, but at two
  copies it is the natural next `design-system` primitive. Not extracted here to avoid an
  unrelated refactor inside a high-risk change.

## Clean

- **Design tokens.** No ad-hoc hex in new source; all shadows hard `Npx Npx 0 0 ink`, no
  blur; the single `rounded-full` is on a circle; per-goal rotation deterministic via
  `hashStr`. Reduced motion is covered by the global rule and nothing new bypasses CSS.
- **Architecture boundaries.** Design-system primitives consumed, never re-inlined; pure
  logic in `src/lib/` with the id generator injected for purity; persistence behind a context
  on the `usePersistentState` seam.
- **"Derived, never stored" is strengthened.** `totalStarsSpent` deleted from `StarStats`;
  `spendStars` replaced by non-mutating `canAfford` so unconverted callers become typecheck
  errors; `available` derives from one append-only list.
- **`StarLedgerContext` is a deep enough module** — derived views plus verbs, mirroring
  `FamilyContext.saveActivity`'s upsert shape.
- **Vocabulary** extends `CONTEXT.md` correctly, with the glossary updated in the same branch.
- **Scope.** The `AppProviders` extraction is warranted (a fourth provider would otherwise be
  hand-added at seven render sites) and is a pure move.
