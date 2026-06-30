# ADR 0001 — Supabase (Postgres) as the backend

**Status:** Accepted · **Date:** 2026-07-01

## Context
Space Tracker is greenfield and needs a cloud database with auth and multi-device sync. The
data is genuinely relational: families → children → activities (many-to-many assignees and
days), per-date completions, a purchase ledger, and daily stats. Candidates considered:
Supabase (Postgres), Firebase (Firestore), Convex.

## Decision
Use **Supabase**: Postgres + built-in Auth + Row-Level Security + Realtime.

## Consequences
- **Positive:** relational model fits the star economy and aggregations cleanly; per-family
  RLS gives strong data isolation; Realtime gives live multi-device sync; schema + RLS live
  in-repo as SQL migrations; generous free tier; SQL is a portable, standard skill.
- **Negative / trade-offs:** RLS must be written carefully for every table (including child
  tables reachable only via FK); creating the cloud project requires the owner's login (not
  automatable from a headless session) — migrations are kept in-repo and applied manually.
- **Rejected:** Firestore (document model awkward for relational star aggregations);
  Convex (excellent DX but newer/smaller ecosystem, less standard mental model).
