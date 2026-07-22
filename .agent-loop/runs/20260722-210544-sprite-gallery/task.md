# Task: Sprite Dev Gallery

**Run:** 20260722-210544-sprite-gallery
**Issue:** No Linear issue (Linear MCP unauthenticated). Source of truth:
spec `docs/superpowers/specs/2026-07-22-sprite-gallery-design.md`,
plan `docs/superpowers/plans/2026-07-22-sprite-gallery.md` (both approved by Leon 2026-07-22).
**Branch:** `claude/sprite-gallery` (off origin/main at 659e577)

**Acceptance criteria:** dev-only /sprites route; species × clip grid through real
CBSprite; loaded-sheet counters; 2×/4×/6× scale toggle; reduced-motion note; CBSprite
per-src load cache (no fallback flash on clip switch); all required checks green.

**Risk class:** medium (paths: src/ medium, docs/ low; dev-only route, no economy change).
**Execution:** subagent-driven (sonnet implementer, one wave — 3 small plan tasks),
fresh-context review, PR, merge-policy.
