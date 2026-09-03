# BAK-338 verification

## Commands

| Check | Command | Result |
|---|---|---|
| typecheck | `npm run typecheck` | pass |
| lint | `npm run lint` | pass |
| test | `npm test` | pass (398) |
| build | `npm run build` | pass |
| rls (optional) | `npm run test:rls` | skipped without `SUPABASE_SERVICE_ROLE_KEY` (expected) |

## Migration

- `supabase/migrations/20260903204400_foundation_schema_rls.sql`
- Tables: family, child, activity, activity_assignee, completion, bonus_star_event, purchase, daily_progress, daily_variety, app_settings
- RLS on every table; `current_family_id()` helper; Days partial unique index
- `app_settings.parent_pin_hash` + `parent_pin_salt` for salted KDF (not client `hashStr`)

## Apply gate

Applying to project `aptmsbimtuccduodzmsj` requires Leon's explicit yes (outward action).
Not applied yet.
