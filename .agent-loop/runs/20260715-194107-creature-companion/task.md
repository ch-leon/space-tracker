# Task: Creature Companion mini-app (v1)

**Run:** 20260715-194107-creature-companion
**Issue:** No Linear issue (Linear MCP unauthenticated this session). Source of truth:
- Spec: `docs/superpowers/specs/2026-07-15-creature-companion-design.md` (approved by Leon 2026-07-15)
- Plan: `docs/superpowers/plans/2026-07-15-creature-companion.md` (8 tasks, complete code per step)

**Branch:** `claude/tamagotchi-creature-feature-86160e` (session worktree branch; deviates
from `leon/bak-<n>-<slug>` convention because no BAK issue exists — noted as known limitation)

**Acceptance criteria (from spec):**
1. New toggleable "Creature" mini-app alongside Quests/Focus/Days.
2. Starter flow: pick 1 of ≥3 species, name it; one creature per child.
3. Hunger/cleanliness/energy derived from append-only care events, real-time decay (~a day to empty).
4. Feed 2★ / Clean 2★ / Train 3★ via the existing star ledger; denied UX matches Shop.
5. Neglect is cosmetic only (mood/sprite state), fully recoverable.
6. Pixel-sprite player in the design system: comic-panel framed, reduced-motion-safe, emoji fallback pre-art.
7. TDD for lib/creature.ts; RTL tests for page behaviors; all required checks green.

**Risk class:** medium (label: feature; paths: src/ medium, docs/ low; no supabase/auth/migrations; no outward actions)

**Execution:** sequential sonnet subagents (max_parallel_agents: 1), waves:
A) plan Tasks 1–2, B) Tasks 3–4, C) Tasks 5–6, D) Tasks 7–8, then fresh-context review → PR → merge-policy.
