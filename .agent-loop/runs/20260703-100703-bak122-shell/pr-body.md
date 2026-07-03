## BAK-122 · Shell + routing + PIN parent-mode

Turns the app from a `/preview`-only page into a real navigable Space Tracker.

Closes BAK-122.

### Added
- `hooks/useViewport.ts` — phone/rail/narrow breakpoints.
- `features/shell/` — `Shell` (sidebar ≥640 / safe-area bottom tab bar <640 + `Outlet`), `Nav`, `Header` (brand, sound toggle, parent-mode control), `ParentModeControl` (PIN modal against BAK-140's `AppSettingsContext`).
- Placeholder pages for Quests/Focus/Days/Shop/Family HQ, each labelled with its own tracking issue — routing is fully real end-to-end; screens land separately.
- `App.tsx` rewired to the Shell + nested routes; opted into React Router v7 future flags.

### Checks (all green)
`typecheck` · `lint` · `test` (**58**, +13) · `build`.

### Manually verified in-browser
Desktop sidebar + active-route highlighting, mobile bottom tab bar (safe-area aware), sound toggle, and the full PIN parent-mode flow (set → unlock → exit) — confirmed via DOM state, not just screenshots.

### Risk
Medium — UI/routing only; no new high-risk (auth/db/migration) paths. The PIN gate reuses BAK-140's existing local `AppSettingsContext`, nothing new there.

### Notes
"+ NEW PANEL" header button intentionally deferred to the activity modal (BAK-123) — no dead button shipped.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
