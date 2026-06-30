# ADR 0002 — Model completion per (activity, child, date)

**Status:** Accepted · **Date:** 2026-07-01

## Context
The original tracker tracked completion as a dateless `completedBy: string[]` array on each
activity. Activities are **recurring** (they appear on every weekday in `days[]`). A dateless
array cannot express "Mia completed Brush Teeth on Tuesday but not Wednesday" — it conflates
all occurrences of a recurring activity into one completion set.

## Decision
Model completion as its own table: **`completion(activity_id, child_id, date)`**, unique on
the triple. The board for a given day reads completions where `date = selectedDate`.

## Consequences
- **Positive:** correct per-occurrence semantics for recurring activities; clean basis for
  streaks, completion history, and daily progress; each row is independently RLS-scoped.
- **Negative / trade-offs:** more rows than a single array; "is this activity done today"
  becomes a query/join rather than an in-object check (mitigated by loading the day's
  completions into `FamilyContext`).
- **Note:** this is a deliberate, surfaced improvement over the handoff's behavioral spec —
  recorded so the divergence from `FEATURE_SPEC.md`'s `completedBy[]` is intentional, not a bug.
