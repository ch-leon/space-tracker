# Risk Report — Focus pre-reader polish (#79 #80 #81 #82): fresh-context re-review at c1dd306

Declared task risk: **medium**
- #80 carries `risk:medium`.
- All four issues carry `feature`, which risk.yml `task_label_risk.medium` maps to medium.
- #79, #81 and #82 also carry `risk:low`. Highest wins.

Touched-path risk: **medium**
- `src/features/focus/FocusPage.tsx` and `modes.ts` match `src/` (medium).
- `FocusPage.test.tsx` and `modes.test.ts` also match `.test.` (low).
- Fix commit c1dd306 touches a subset of the same files: `FocusPage.tsx`, `FocusPage.test.tsx`, `modes.ts`.

Highest risk: **medium**

Needs deep-review panel: **no**. No high label, and no high path pattern matched.

Irreversible outward actions: **none**
- Client-side UI only: no network, deploy, email, Slack, cloud or remote-data effects.
- The review ran only local checks and a localhost `vite preview` served from the reviewer worktree, which has
  been stopped.

## Evidence
- **Labels** (`gh issue view`):
  - #79 `feature` `polish` `risk:low`
  - #80 `feature` `polish` `risk:medium`
  - #81 `feature` `polish` `risk:low`
  - #82 `feature` `polish` `risk:low`
- **Changed files** (`git diff --name-only c2cacfc...HEAD`, HEAD = c1dd306), 4 files, +408/−31:
  - `src/features/focus/FocusPage.tsx`
  - `src/features/focus/FocusPage.test.tsx`
  - `src/features/focus/modes.ts`
  - `src/features/focus/modes.test.ts`
- **Commits** (`c2cacfc..HEAD`): 463b1c9 (#79), 924887b (#80), e9a5135 (#81), 5bcf29f (#82), c1dd306 (review
  fixes).
- **Policy matches:**
  - medium: `src/` (4 files).
  - low: `.test.` (2 files).
  - high: none. The case-insensitive grep for `.github/workflows/|.env|supabase/|migrations/|secrets|auth|rls|payment`
    returned exit 1.
  - No `package.json` change.
- **Checks at c1dd306** (reviewer worktree), all exit 0:
  - `typecheck` 0
  - `npx vitest run src/features/focus` 0 (35 passed)
  - `lint` 0
  - `test` 0 (53 files, 459 passed)
  - `build` 0
- `delivery:check` was exit 0 at 5bcf29f. c1dd306 touches no `scripts/delivery` or fixture files, so I did not
  re-run it.
- `rls-test` is not applicable (no DB change).
- **Merge base** `c2cacfc` (unchanged).
- The label risk matches the diff: UI-only, one feature folder.

## Decision
- The risk class is **medium**, so this is on the auto-merge route, with no deep-review panel and no Leon
  gate for outward actions.
- **The fresh-context review now PASSES.**
  - B1 is fixed and browser-verified: the rocket is unclipped at idle, 50% and done, and the wake still fills.
  - B2 is fixed and repro-verified, with a control run on the old code, and it has a regression test.
  - No blocking findings remain on any axis.
- The remaining non-blocking follow-ups are listed in `standards-review.md` and `spec-review.md`:
  - S15: reuse `CB_SHADOW` in the selection ring.
  - T7: a layout smoke for `/focus`.
  - N1: the buddy while the creature is away on a trip.
- `.agent-loop/project.yml` still has `auto_merge_enabled: false` (kill switch), so autonomous merge remains
  disabled by repo policy independent of this review. Landing needs the kill switch lifted, or the
  orchestrator's documented manual path.
