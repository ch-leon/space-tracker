# CLAUDE.md — Space Tracker

Kid-facing **family routine tracker** with a "Comic Book" visual identity. iPad-first PWA.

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
src/design-system/   isolated Comic Book primitives + tokens (CBDots, CBBurst, CBCaption,
                     CBBubble, CBCrewDot, cbPanel). NEVER inline these styles elsewhere.
src/lib/             supabase.ts · audio.ts · hash.ts · stars.ts
src/contexts/        Auth · Family · AppSettings
src/hooks/           useActivities · useStars · useViewport · ...
src/features/        shell · quests · focus · days · shop · family-hq · activity-modal · auth
supabase/migrations/ schema + RLS as SQL (every table family-scoped; child tables get own RLS)
```

## Design-token rules
- All colour/type comes from the fixed `CB` palette in Tailwind `@theme` — no ad-hoc hex.
- Comic Book invariants: 3.5px solid ink (`#15110d`) borders; **hard, non-blurred** offset
  shadows (`Npx Npx 0 0 ink`); no rounded corners except circles; Ben-Day halftone on
  colour surfaces; `Bangers` for display, `Comic Neue 700` for body.
- Per-item rotation is **deterministic** via `hashStr(id)` — never random (no re-render jitter).
- Honour `prefers-reduced-motion` globally.

## Testing rules
- Vitest + React Testing Library. **TDD** for `src/lib/stars.ts` and pure logic.
- Every DB change ships an **RLS test** proving a different family cannot read/write the rows.
- Test observable behaviour through public interfaces, not internals.

## Git / PR conventions
- Branch per issue: `leon/bak-<n>-<slug>` (Linear's suggested name — auto-links the PR).
- Conventional, scoped commits; PRs link the Linear issue and have green CI.
- End commit messages with: `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`
- Never commit secrets — `.env*` is git-ignored; use `.env.example`.

## Workflow gates
| Gate | Who | When |
|---|---|---|
| Spec approval | Leon | before planning — DONE (PRD + foundation spec) |
| Kickoff direction + risk policy | Leon | before implementation — DONE |
| Irreversible outward actions | Leon | per occurrence (the only per-change human gate) |
| Engineering review | robot (fresh-context + deep-review panel) | every PR; high-risk gets the panel |

---

## Agent Loop Workflows

This repo uses Leon's `dev-loop` plugin for autonomous development.

### Human Role

Leon sets product direction at kickoff and accepts the risk of irreversible outward
actions. Leon is NOT the engineering reviewer and is NOT a per-PR gate.

### Workflow Files

Read before running dev-loop workflows:

- `.agent-loop/project.yml` — repo identity, PR target, autonomy kill-switch
- `.agent-loop/checks.yml` — required verification commands
- `.agent-loop/risk.yml` — task-label / path risk + irreversible outward actions
- `.agent-loop/review-rubric.md` — fresh-context review requirements
- `.agent-loop/done-criteria.md` — what must exist before merge

### How Work Lands

- Builders create branches, commits, PRs, and merges autonomously.
- Required checks from `.agent-loop/checks.yml` must pass.
- A fresh-context review (separate session) must pass before merge.
- Low/medium-risk changes auto-merge.
- High-risk changes auto-merge only after the `deep-review` adversarial panel passes;
  if the panel finds a blocker, the merge is held and logged to the digest.
- Irreversible outward actions (deploy, send email/Slack, delete remote data, create cloud
  resources) stop for Leon's explicit yes/no — the only human gate.
- Every merge or hold is appended to `.agent-loop/digest.md` with a ready `git revert`
  line, so Leon can scan and undo anything after the fact.

### Runtime Artifacts

Each run writes under `.agent-loop/runs/<run-id>/`: at minimum `trace.jsonl`,
`verification.md`, review reports, `risk-report.md`, `deep-review-report.md` (high
risk), and `pr-body.md`.
