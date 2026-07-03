## BAK-125 (part 1/2) · Star economy engine

TDD'd pure economy logic + a hook layering the star ledger over `FamilyContext`. The
Quests comic page UI (rocket, celebration, mosaic) is a separate, immediately-following
PR that consumes this — kept out to keep this one reviewable.

### Added
- **`lib/stars.ts`**: `isLuckyDay`, `possibleForDay`, `earnedForDay`, `starGoalForDay`,
  `progressPercent`, `streakBonus`, `availableStars`.
- **`lib/completions.ts`**: extracted `toggleCompletionIn`, shared by `FamilyContext` and
  the new hook.
- **`lib/date.ts`**: `dateForDayInWeek` (weekday label → calendar date in the current week).
- **`hooks/useStars.ts`**: `statsFor`, `toggleTaskCompletion`, `spendStars`, plus the
  persisted ledger (lifetime earned/spent, streak, completion history).

### Design decision (flagging for visibility)
The day picker selects a day-of-week, but completions need a real calendar date
(ADR-0002). Resolved as "that weekday, in the current Mon–Sun week." Documented in
`verification.md`.

### TDD caught a real bug
Writing the "toggle off then back on, same day" test first surfaced a genuine defect:
the streak bonus could be re-awarded within the same day. Fixed with a permanent
per-date `streakAwardedDates` flag; the regression test is included and uses a
streak-3 (nonzero-bonus) scenario specifically so it would have caught the original bug.

### Checks (all green)
`typecheck` · `lint` · `test` (**97**, +36) · `build`.

### Risk
Labelled `risk:high` in Linear from the original Supabase-migration-era scoping. This
diff is local-only (`src/lib`, `src/hooks`) — no auth/migrations/payment path. Recommend
treating this PR as medium; the real Supabase/RLS work is tracked under BAK-141.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
