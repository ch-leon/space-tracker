## BAK-123 · Activity modal + Family HQ complete

`saveActivity`/`deleteActivity`/`addChild`/`updateChild`/`removeChild` already existed
from BAK-140 — this issue was purely UI + the parent-mode gating its own acceptance
criteria require.

Closes BAK-123.

### Added
- **`design-system/CBDialog.tsx`** — shared modal shell, extracted once a third modal
  needed the overlay/Escape/focus-trap/focus-return pattern (`ParentModeControl` had it
  first, then `ActivityModal`). Render-prop `children` so in-dialog buttons share the
  same `close()` Escape uses. `ParentModeControl` itself untouched.
- **`features/activity-modal/ActivityModal.tsx`** — full create/edit form (type, name,
  hint, 48-emoji picker, stars/time, block, days, assignees, confirm-gated delete).
- **`features/family-hq/`** — `HeroEditorModal` + `FamilyHqPage` (Heroes/Activities/
  Mini-apps), replacing the placeholder.
- Wired the Quests page's deferred "+ ADD PANEL" / ✎ edit affordances.
- Every mutating control is **parent-mode gated** (hidden, not just disabled).

### Two real bugs caught before shipping
1. Native `autoFocus` on the title input steals focus before any React effect runs, so
   capturing "what to restore focus to" in a `useEffect` grabbed the wrong element.
   Fixed by capturing during render on the closed→open transition.
2. Duplicate emoji key in the picker — caught by a React warning during an unrelated test.

### Manually verified live in-browser
Family HQ all three tabs (stats, edit/remove/last-hero-guard, activities table with a
real confirm()-gated delete — verified both decline and confirm paths differ, mini-apps
toggle live-updating the sidebar nav + last-enabled guard), Quests page add-panel
creating a real activity end to end, parent-mode toggle live-hiding/showing every gated
control.

### Checks (all green)
`typecheck` · `lint` · `test` (**146**, +30) · `build`.

### Risk
Labelled `risk:high` in Linear. Diff is local-only (`src/design-system`, `src/features`)
— no auth/migration/payment path — but this is the first PR introducing real
delete/mutate capability, so extra review scrutiny is warranted on the gating logic
specifically, not just the usual medium-risk pass.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
