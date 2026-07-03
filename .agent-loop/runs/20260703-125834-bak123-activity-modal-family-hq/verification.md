# Verification — BAK-123 · Activity modal + Family HQ

**Branch:** leon/bak-123-activity-modal-family-hq. `saveActivity`/`deleteActivity`/
`addChild`/`updateChild`/`removeChild` already existed from BAK-140 — this issue was
purely UI + the parent-mode gating its own acceptance criteria require.

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ |
| `npm test` | ✅ **146 tests** (was 116; +30) across 20 files |
| `npm run build` | ✅ |

## What landed
- **`design-system/CBDialog.tsx`** — shared modal shell (overlay, Escape, Tab focus-trap,
  focus-return), extracted once a third modal needed it (per the note left in
  `ParentModeControl.tsx` from BAK-122). Uses a render-fn `children` prop so in-dialog
  buttons get the same `close()` (with focus-restore) that Escape uses. `ParentModeControl`
  itself is left untouched — already merged, working, no need to churn it.
- **`features/activity-modal/ActivityModal.tsx`** — full create/edit form: type, name
  (required), hint, 48-emoji picker, stars/time, time block, days (multi), assignees
  (multi, defaults to the first child if none picked), delete with `window.confirm`.
- **`features/family-hq/`** — `HeroEditorModal` (avatar grid, name, colour) and
  `FamilyHqPage` (Heroes / Activities / Mini-apps tabs), replacing the placeholder.
- **Quests page**: wired the "+ WRITE PANEL ONE!" (empty state) and "TO BE CONTINUED…
  ADD A PANEL!" CTAs, plus a per-panel ✎ edit icon — all deferred from the earlier PR,
  now that the modal exists.
- **Parent-mode gating**, per this issue's own acceptance criteria: every mutating
  control is inaccessible when `!parentMode`. Add/edit/delete/remove controls (Heroes,
  Activities, Quests page) are **hidden** entirely; the **mini-app toggles are `disabled`**
  rather than hidden (a deliberate difference — kids can still see which mini-apps exist,
  just can't flip them). A "🔒 Ask a parent to unlock editing" notice shows on Family HQ.
  *(Corrected after review flagged this doc originally overstated "hidden" everywhere.)*

## Two real bugs caught before they shipped
1. **Focus-capture race**: the title input's native `autoFocus` attribute steals focus
   *before* any React effect runs (the browser applies `autofocus` during DOM insertion),
   so capturing "what to restore focus to" inside a `useEffect` captured the wrong
   element. Fixed by capturing during **render** (not an effect) on the closed→open
   transition, and moving focus into the field explicitly afterward in the right order.
2. **Duplicate emoji key** (`🧦` appeared twice in the picker) — caught by a React key
   warning during a totally unrelated test run, not by design review.

## Manually verified live in-browser
- Family HQ: Heroes tab (stats, edit/remove gated by parent mode, last-hero-can't-be-
  removed), Activities tab (table, edit pre-fills the modal, delete asks
  `window.confirm` — verified both decline and confirm paths actually differ), Mini-apps
  tab (toggle live-updates the sidebar nav; last-enabled correctly refuses to disable).
- Quests page: "+ ADD PANEL" creates a real activity that appears in the correct block,
  defaults to the first child, updates the day's possible-stars total immediately.
- Parent-mode toggle live-hides/shows every gated control across both pages.

## Design decision
"Delete asks for confirmation" (FEATURE_SPEC) is implemented via `window.confirm` rather
than a custom toast/dialog — simplest correct option, native and testable
(`vi.spyOn(window, 'confirm')`), and the spec doesn't mandate a specific mechanism.
