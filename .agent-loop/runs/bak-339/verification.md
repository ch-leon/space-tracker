# BAK-339 verification

## Commands

| Check | Command | Result |
|---|---|---|
| typecheck | `npm run typecheck` | pass |
| lint | `npm run lint` | pass |
| test | `npm test` | pass (408) |
| build | `npm run build` | pass |

## Delivered

- `src/lib/supabase.ts` client seam + `loadOrCreateFamily`
- Real `AuthContext` (supabase magic-link; local SEED_FAMILY fallback when env unset)
- `/login` UI + `RequireAuth` gate around Shell/Quests
- Header **SIGN OUT** in supabase mode
- Vitest forced to local auth mode (no accidental live client in unit tests)

## Leon checklist (dashboard)

Authentication → URL Configuration:
- Site URL: `http://localhost:5173`
- Redirect URLs: `http://localhost:5173` (and `http://localhost:5173/**` if required)

Email magic link / OTP is on by default for new projects.
