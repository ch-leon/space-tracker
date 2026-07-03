## BAK-126 · Focus mission timer mini-app

Closes BAK-126.

### Added
- **`features/focus/`**: `modes.ts` (Micro 5/★2, Quick 10/★4, Deep 15/★6, Hero 25/★10 +
  `formatClock`), `FocusPage.tsx` (pilot picker, mode picker, `endsAt`-based wall-clock
  timer surviving pause/resume, one-shot completion, mission log, SKIP gated behind
  parent mode per the issue's own acceptance criteria).
- **`useStars.addBonusStars`** — Focus/Days bonus stars, attributed per child, feeding
  the same daily jar (can push a day to 100% + trigger a streak) and the lifetime bank.
  Extracted `applyDayOutcome` so task-completion and bonus-award streak logic can't drift.
- **`CBConfetti`** (design-system) + retrofitted into Quests' `Celebration` — the
  `cb-confetti` keyframe has existed since BAK-120 but was never actually used; FEATURE_SPEC
  calls for "confetti + celebration" and the prior implementation only had the KA-POW stamp.

### Two real bugs found
1. **Ledger leak**: `applyDayOutcome`'s return included an internal `streakBonusStars`
   field; both call sites spread the whole object into persisted state, silently leaking
   it into `localStorage` (TS's structural typing doesn't catch extra properties from a
   spread). Found by inspecting `localStorage` during manual verification, not by any
   test. Fixed via destructuring; added a regression test asserting the exact key set.
2. **Test infra**: `userEvent` + `vi.useFakeTimers()` hung on the second interaction in
   every test. Switched to `fireEvent`, which has no internal timer machinery.

### Design decision
Bonus stars are attributed **per child** (Focus already has a pilot selector), unlike the
original demo's un-attributed counter — lets a filtered "<Name>'s jar" view show that
child's own bonus, not just the family aggregate. More correct than the reference, not a
deviation from spec intent.

### Manually verified live in-browser
Full mission lifecycle incl. pause/resume against **real** wall-clock time (not just fake
timers), SKIP, mission log, and the bonus star landing in the real ledger and appearing
immediately on the Quests page (crew filter, jar tally, rocket %) with zero task
completions involved.

### Checks (all green)
`typecheck` · `lint` · `test` (**169**, +23) · `build`.

### Risk
Labelled `risk:high`. Diff is local-only — no auth/migration/payment path — but timer
correctness (pause/resume accuracy, one-shot completion) and the star-ledger integration
warrant careful review regardless of path-based risk.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
