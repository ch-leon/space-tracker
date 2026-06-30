# Space Tracker

A kid-facing **family routine tracker** with a bold "Comic Book" visual identity. Kids
complete daily routines to earn stars, climb a rocket toward a daily goal, build streaks,
and spend stars in a Star Shop. iPad-first PWA.

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind v4 (PWA via `vite-plugin-pwa`)
- **Backend:** Supabase — Postgres + Auth + Row-Level Security + Realtime
- **Auth:** one family account + child profiles + PIN-gated parent mode

## Docs
- Product requirements: [`docs/PRD.md`](docs/PRD.md)
- Foundation design (data model, build order): [`docs/superpowers/specs/2026-07-01-foundation-design.md`](docs/superpowers/specs/2026-07-01-foundation-design.md)
- Domain glossary: [`CONTEXT.md`](CONTEXT.md)
- Architecture decisions: [`docs/adr/`](docs/adr/)

## Status
Bootstrapping. Built with the dev-loop workflow (aggressive autonomy; policy in
`.agent-loop/`). See the PRD for the v1 scope and issue graph.

## Development
> Scaffolding lands in the first issue (skeleton + design system). Until then this repo
> holds the specs and project context.
