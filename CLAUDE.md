# CLAUDE.md — Space Tracker

Kid-facing **family routine tracker** with the Cozy Pixel Workshop / MC visual identity. iPad-first PWA.

Follow `AGENTS.md` for the development process (issues, build, check, prove, play-test, merge).

## Overview & docs
- Product requirements: `docs/PRD.md`
- Foundation design (data model, build order): `docs/superpowers/specs/2026-07-01-foundation-design.md`
- Domain glossary: `CONTEXT.md`
- Architecture decisions: `docs/adr/`

## Architecture
- **Frontend:** React + Vite + TypeScript + Tailwind v4; PWA via `vite-plugin-pwa`.
- **Backend:** Supabase — Postgres + Auth (magic link) + Row-Level Security + Realtime.
- **Auth:** one family account; child **profiles** (not logins); **PIN-gated** parent mode.
- State behind contexts: `AuthContext`, `FamilyContext`, `AppSettingsContext`.
- Pure economy logic in `src/lib/stars.ts` (TDD'd). **Star balances are derived (earned −
  spent), never stored.**

## Layout
```
src/design-system/   isolated MC primitives + tokens (mcPanel, MC palette). NEVER inline
                     these styles elsewhere. Legacy CB modules are not the app skin.
src/lib/             supabase.ts · audio.ts · hash.ts · stars.ts
src/contexts/        Auth · Family · AppSettings
src/hooks/           useActivities · useStars · useViewport · ...
src/features/        shell · quests · focus · days · shop · family-hq · activity-modal · auth
supabase/migrations/ schema + RLS as SQL (every table family-scoped; child tables get own RLS)
```

## Design-token rules
- All colour/type comes from the `MC` palette in Tailwind `@theme` — no ad-hoc hex.
- Cozy Pixel Workshop chrome: 2px solid `MC.ink` borders; soft shadow
  `0 4px 12px rgba(26, 35, 50, 0.12)`; `rounded-xl` panels; circles for crew dots.
  No ink offset shadows, Ben-Day halftone, or action-burst stamps.
- Display type is `Press Start 2P`. Body is `Nunito`. These are the faces named in the
  28 Aug draft.
- Honour `prefers-reduced-motion` globally.

## Testing rules
- Vitest + React Testing Library. **TDD** for `src/lib/stars.ts` and pure logic.
- Every DB change ships an **RLS test** proving a different family cannot read/write the rows.
- Test observable behaviour through public interfaces, not internals.

## Conventions
- Conventional, scoped commits. One focused change per PR (`Closes #N`).
- Never commit secrets — `.env*` is git-ignored; use `.env.example`.

## Checks

What CI runs on every PR:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run test:rls` is live-DB only. It is not part of CI.

## Cloud environment

Cursor cloud agents and Claude Code on the web both start from
`scripts/cloud-setup.sh`. It is idempotent. It makes sure Node is 20 (the major
`.github/workflows/ci.yml` uses) and runs `npm ci` when `node_modules` is
missing or `package-lock.json` has changed.

- Cursor reads `.cursor/environment.json` and runs the script as `install`.
- Claude Code on the web runs it from a SessionStart hook in
  `.claude/settings.json`, and only when `CLAUDE_CODE_REMOTE=true`. If setup
  fails, the hook logs that and the session still starts.
