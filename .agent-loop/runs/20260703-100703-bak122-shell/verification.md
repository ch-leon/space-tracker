# Verification — BAK-122 · Shell + settings

**Branch:** leon/bak-122-shell-settings · **Risk:** medium (`src/`; no auth/db/migration paths touched — parent-mode is the already-built local PIN gate from BAK-140, no new high-risk path).

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ (0 errors/warnings, incl. router future-flag noise resolved) |
| `npm test` | ✅ 58 tests (was 45; +13) across 10 files |
| `npm run build` | ✅ PWA generated |

## Manual browser verification (Preview tool, dev server)
- Desktop (1200px): sidebar renders with logo tile + nav; active route (Quests, then Family) highlighted yellow with hard shadow; header sticky with brand tag, sound toggle, lock icon.
- Mobile (375×812): sidebar replaced by a safe-area-aware bottom tab bar with all 5 items; active item highlighted; no duplicate nav landmarks.
- Parent-mode PIN flow: clicking the lock opens a modal ("SET A PIN" on first use); submitting adopts the PIN, closes the modal, flips the header control to "Exit parent mode" (`aria-pressed=true`) — confirmed via DOM inspection, not just screenshot.
- Sound toggle flips `aria-pressed` and title text.

## What landed
- `hooks/useViewport.ts` — phone/rail/narrow breakpoints + resize listener.
- `features/shell/` — `Shell` (sidebar/bottom-bar layout + Outlet), `Nav` (shared item renderer, NavLink active styling), `Header` (brand, sound toggle, parent-mode control), `ParentModeControl` (PIN modal wired to the BAK-140 `AppSettingsContext`), `navItems.ts`, `ComingSoonPanel`.
- Placeholder pages for Quests/Focus/Days/Shop/Family HQ (routes are fully real; screens land in their own issues) — each labelled with its tracking issue.
- `App.tsx` rewired to `Shell` + nested routes; React Router v7 future flags opted into (removes deprecation warnings).

## Notes
- "+ NEW PANEL" header button intentionally deferred — it belongs to the activity modal (BAK-123); no dead/no-op button shipped.
- Nav landmark uniqueness asserted in tests (`getAllByRole('navigation')` length 1) to guard against the nested-`<nav>` a11y smell caught while building.
- `@testing-library/user-event` added as a devDependency (standard RTL companion; more realistic than `fireEvent`).
