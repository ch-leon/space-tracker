# Risk Report — 20260715-194107-creature-companion (initial)

**Declared class:** medium

| Signal | Match | Class |
|---|---|---|
| Task label | `feature` | medium |
| Touched paths (planned) | `src/lib/`, `src/design-system/`, `src/features/creature/`, `src/hooks/`, `src/contexts/AppSettingsContext.tsx`, `src/App.tsx`, `src/types.ts` → `src/` | medium |
| Touched paths (planned) | `docs/` | low |
| High-risk paths | none (no `supabase/`, `migrations/`, `auth`, `rls`, `.github/workflows/`, `.env`, `payment`) | — |
| Outward actions | none (no deploy/email/cloud/delete/rotate/force-push) | — |

**Note:** `AppSettingsContext.tsx` contains the PIN-gate code (`enterParentMode`) but the
planned change is a one-line addition to the `ALL_MINI_APPS` array, not auth logic. The
case-insensitive substring rule matches on "auth" only via `AuthContext`/`auth` paths,
which are untouched. Will re-verify against the actual diff before merge-policy.

**Highest class → merge route:** medium → auto-merge after green required checks + passing
fresh-context review. To be re-run against actual touched files before PR.
