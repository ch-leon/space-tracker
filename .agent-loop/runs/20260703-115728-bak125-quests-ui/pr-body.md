## BAK-125 (part 2/2) · Quests comic page

Completes BAK-125 (star economy + rocket + celebration) and delivers BAK-124's scope
(Quests core — comic page + completion), which was never separately started under the
local-first re-sequencing.

Closes BAK-125. Closes BAK-124.

### Added
- **`features/quests/shapePlan.ts`** — deterministic mosaic shapes from `hashStr` +
  structural role, **no hand-tuned per-id lookup table** (the risk flagged at kickoff:
  the design prototype's `SHAPE_PLAN` only looks good for its own demo data). Verified
  against 200 arbitrary ids.
- The full comic page: `DayPicker`, `CrewFilter`, `RocketRail` (desktop) / `HeroBanner`
  (phone), `StoryPanel`, `ChapterStrip`, `Celebration`, `RocketArt` (isolated, per the
  handoff's "keep the rocket swappable" note).
- `lib/stars.ts`: `possibleForChildOnDay`, `earnedForChildOnDay`, `blockTaskCounts`.

### Manually verified live in-browser (desktop + mobile)
Full interaction loop: day picker, crew filter, tap-to-complete, DONE! stamps, "N/M
CLEARED" counts, rocket rail progress, full-day celebration (fires + dismisses on tap),
mobile single-column + HeroBanner layout. Screenshots taken at each step during
verification.

### A real bug caught by browser testing (not by types or unit tests)
Filtering to one child correctly relabeled the header "LEO'S JAR" but the star tally
kept showing the whole family's total, not that child's own. Fixed + regression-tested
(`possibleForChildOnDay`, scoped `dayStats`). Details in `verification.md`.

### Checks (all green)
`typecheck` · `lint` · `test` (**115**, +16) · `build`.

### Risk
Both issues are labelled `risk:high` from the original Supabase-era scoping. This diff
is local-only (`src/features/quests`, `src/lib`) — no auth/migration/payment path.
Recommend medium, consistent with part 1/2's reclassification.

### Known deferral
"+ ADD PANEL" and the edit-pencil are not built — they belong to the activity modal
(BAK-123, not yet started). No dead buttons shipped.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
