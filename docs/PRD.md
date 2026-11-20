# Space Tracker — Product Requirements (v1)

**Status:** Approved kickoff direction (2026-07-01)
**Source of truth for design:** [`docs/superpowers/specs/2026-07-01-foundation-design.md`](superpowers/specs/2026-07-01-foundation-design.md)
**Visual + behavioral reference:** design handoff (`README.md` = visual, `FEATURE_SPEC.md` = behavioral, `prototype/` = React sandbox — reference only, not shipped).

## Problem
Families need a fun, low-friction way for kids to see and complete their daily routines,
earn rewards, and build streaks — on a shared tablet. Existing kid-tracker UIs feel
generic and soft. Space Tracker gives routines the Cozy Pixel Workshop identity —
parchment panels, pixel display type, companion sprites — that kids actually want to open.

## Solution
An iPad-first PWA where a household logs in once, sets up child profiles and recurring
activities, and kids mark tasks done to earn stars. Stars climb a rocket toward a daily
goal, feed streak bonuses, and are spent in a Star Shop. Focus, Days, Cafe, and Read & Feed award
bonus stars into the same jar.

## Audience (v1)
**Your own family first** — a personal PWA installed on your household's iPad(s), not
publicly distributed yet. Architecture keeps the door open to internal beta / public later.

## User stories
- As a **parent**, I log the family in once and set up each child (name, avatar, colour).
- As a **parent**, behind a PIN I add/edit/delete recurring activities (task or event),
  choose icon, stars, time block, days, and who they're assigned to.
- As a **kid**, I tap my face on an activity to mark it done; the rocket climbs and my star
  count goes up immediately.
- As a **kid**, I run a Focus mission or play the Days game to earn bonus stars.
- As a **kid**, I spend my stars in the Star Shop on treats, unlocks, and big rewards.
- As a **family**, we pool stars into shared goals — several at once — and see who
  contributed what; a parent confirms the real-world reward once we've saved enough.
- As a **family**, we can see everything we've redeemed from the Star Shop and what it cost.
- As a **family**, our state syncs across our devices in real time.

## Implementation decisions (see spec for detail)
- React + Vite + TypeScript + Tailwind v4; PWA via `vite-plugin-pwa`.
- Supabase: Postgres + Auth (magic link) + Row-Level Security + Realtime.
- One family account; child **profiles** (not logins); **PIN-gated** parent mode gates
  add/edit/delete + mini-app toggles.
- Completion modelled per **(activity, child, date)** — a recurring-aware improvement over
  the original dateless `completedBy[]`.
- Focus + Days bonus stars unified in `bonus_star_event`; Days win idempotent per day.
- Reward catalog stays **static in code** for v1 (the seam the future avatar shop reuses).
- Star balances are **derived** (earned − spent), never stored, so they can't drift.

## Testing decisions
- Vitest + React Testing Library; **TDD** for `lib/stars.ts` (the economy) and pure logic.
- Every DB issue ships an **RLS test** proving cross-family access is denied.
- Small Playwright E2E for the critical path (login → add activity → complete → spend).
- CI on every PR: typecheck · ESLint · Vitest · build.

## Execution model
GitHub issues and pull requests are the source of truth. The process (issue, build,
independent check, green CI, play-test, squash-merge) lives in `AGENTS.md`. An
independent checker approves the exact head SHA before merge. Product, schema,
CI-guardrail, spend, and account changes escalate to Leon.

## Out of scope (v1)
Individual per-person logins; custom avatar uploads; the pixel-avatar shop + mini-games
(planned future direction — design toward, don't build); multi-family sharing beyond one
account; i18n; push notifications; offline-write conflict resolution; the prototype Tweaks
panel / palette switcher; Potty & Aether mini-apps; web-based drag interactions.

## Future direction (not v1)
Kids spend stars to **buy and upgrade pixel-graphic avatars**, used in **mini-games**. The
star ledger, mini-app registry, and `bonus_star_event` already accommodate this; future
work adds a per-child inventory/ownership table and game modules.
