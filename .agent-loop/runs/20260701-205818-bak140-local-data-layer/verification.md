# Verification — BAK-140 · Local data layer + contexts

**Branch:** leon/bak-140-local-data-layer-contexts · **Risk:** medium (local only; `AuthContext` path matches "auth" → touched-path escalates to high → robot deep-review).

## Required checks (all PASS)
| Check | Result |
|---|---|
| `npm run typecheck` | ✅ |
| `npm run lint` | ✅ (0 errors) |
| `npm test` | ✅ 45 tests (was 30; +15 across storage/Family/AppSettings) |
| `npm run build` | ✅ PWA generated |

## What landed
- `src/types.ts` — full domain model (Child, Activity, Completion, BonusStarEvent, Purchase, Reward, DailyProgress/Variety, enums).
- `src/lib/storage.ts` (`usePersistentState`), `lib/date.ts` (`todayIso`/`dowOf`), `lib/id.ts` (`newId`).
- `src/data/` — `seed.ts` (demo family), `avatars.ts` (placeholder avatar/colour options).
- `src/contexts/` — `AuthContext` (local implicit family), `FamilyContext` (children/activities/completions + CRUD, per-date completion, last-child guard, completion pruning), `AppSettingsContext` (selectedDay=today, filterChild, sound→CBSound, PIN parent-mode, mini-app toggles with ≥1 guard).
- Providers wired in `App.tsx`.

## Tests added
- `storage.test.ts` (4) — default/persist/read/corrupt-fallback.
- `FamilyContext.test.tsx` (7) — seed, addChild, per-date completion toggle+scope, deleteActivity cascade, removeChild guard+cascade, saveActivity upsert+prune.
- `AppSettingsContext.test.tsx` (4) — today default, mini-app last-guard + order, PIN adopt/validate, sound.

## Notes
- Contexts are the stable seam; the Supabase swap (BAK-141) reimplements the same interfaces.
- PIN hashed via `hashStr` (adequate for a local kid-gate; real hashing in the Supabase pass).
- Context files carry an intentional `react-refresh/only-export-components` disable (provider + hook colocated).
