# Risk report — Cafe mini-game

- **Labels:** feature → medium.
- **Paths:** `src/` (medium), `docs/` (low), `.agent-loop/` (low). No `supabase/`, `auth`,
  `.env`, `.github/workflows/`, `package.json` dependency changes. `src/types.ts` gains one
  union member; `src/contexts/AppSettingsContext.tsx` gains one list entry.
- **Star economy:** new code only calls the existing `useStars().addBonusStars` once per
  child per day (idempotency via `st_cafe_wins`, mirrors Days). No balance stored.
- **Outward actions:** none.
- **Highest class: medium.** Policy: auto-merge after fresh-context review — but the
  global kill switch (`auto_merge_enabled: false`) is on, so the PR is HELD for Leon.
