## BAK-140 · Local data layer + contexts (temporary, pre-Supabase)

Unblocks building the full app UI before Supabase exists. Introduces a localStorage-backed
data layer **behind the real context interfaces** — screens are written against stable APIs,
and the Supabase pass ([BAK-141](https://linear.app/bakinglions/issue/BAK-141)) swaps the
implementation, not the screens.

Closes BAK-140.

### Added
- `src/types.ts` — domain model (Child, Activity, Completion, BonusStarEvent, Purchase, Reward, DailyProgress/Variety, enums).
- `src/lib/` — `storage.ts` (`usePersistentState`), `date.ts` (`todayIso`/`dowOf`), `id.ts` (`newId`).
- `src/data/` — `seed.ts` (demo family), `avatars.ts` (placeholder avatar/colour options).
- `src/contexts/` — `AuthContext` (local implicit family), `FamilyContext` (children/activities/**per-date** completions + CRUD, last-child guard, completion pruning), `AppSettingsContext` (selectedDay=today, filterChild, sound→CBSound, PIN parent-mode, mini-app toggles w/ ≥1 guard). Wired in `App.tsx`.

### Checks (all green)
`typecheck` · `lint` · `test` (**45**, +15) · `build`.

### Risk
Medium — local only, no real auth/secrets. `AuthContext` path matches the `auth` high-risk
rule, so this routes through the robot deep-review panel. The real auth/RLS work is tracked
in BAK-141.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
