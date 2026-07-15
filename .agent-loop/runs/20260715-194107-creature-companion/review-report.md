# Fresh-Context Review — 20260715-194107-creature-companion

**Reviewer:** fresh-context subagent (no prior involvement), full `git diff main...HEAD`
**Checks re-run by reviewer:** typecheck PASS · lint PASS · test 217/217 PASS · build PASS

## Verdict: PASS (no blocking findings)

## Axes

- **STANDARDS:** design-system primitives reused (cbPanel/CBDots/CBCaption/CBCrewDot);
  CBSprite correctly placed in design-system with tests; deterministic hashStr rotation;
  reduced-motion self-check justified (global CSS rule covers CSS animations only);
  feature/hook/lib placement matches repo layout; Shop denial pattern faithfully copied.
- **SPEC:** fully implemented — starter flow, one-per-child (guarded inside the state
  updater), derived-never-stored stats, flat 2/2/3 costs via useStars ledger, cosmetic
  neglect, toggleable mini-app, sprite-in-panel + emoji fallback, existing audio cues.
  No scope creep. Persistence matches the amended spec (localStorage seam, no DB change).
- **RISK:** confirmed **medium** — src/ + .gitignore only; no auth/supabase/migrations/
  workflows/secrets; no outward actions.
- **TESTS:** behavioral, spec-anchored; existing tests extended not weakened.

## Non-blocking findings → disposition

| # | Finding | Disposition |
|---|---|---|
| 1 | species.ts hardcoded hex duplicating CB palette | **Fixed** in 9d76c39 |
| 2 | transientClip carries over on hero switch | **Fixed** in 9d76c39 |
| 3 | Missing "NEED ★N" affordance parity with Shop | **Fixed** in 9d76c39 |
| 4 | CBSprite re-probes sheet per clip change (emoji flash between clips) | Follow-up: address when real sprite art lands (cache load state per src; subscribe to reduced-motion changes) |
| 5 | Misleading test name (says "disabled", asserts tap-refusal) | **Fixed** in 9d76c39 |
| 6 | Decay windows 24/36/48h vs spec's "roughly a day" | Flagged to Leon in PR body for play-test tuning (constants in lib/creature.ts) |

Post-fix gate re-run: typecheck/lint/test/build all green (217/217).
