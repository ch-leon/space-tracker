# Risk Report — BAK-120 · Skeleton + design system

**Run:** 20260701-092010-bak120-skeleton
**Declared risk (labels):** `risk:low`

## Initial classification (labels)
- Label `risk:low` → low.

## Path-based (expected touched paths)
- `package.json`, `src/`, `vite.config.ts`, `tsconfig*.json` → medium (`src/`, `package.json`).
- `.github/workflows/ci.yml` → **high** path match (`.github/workflows/`).

## Reconciliation
The `.github/workflows/` path match raises the touched-path risk to **high** even though the
issue is a low-risk scaffold. Per `risk.yml`, a high match routes to the robot deep-review
panel (never a human) — cost is cheap. This is the foundational CI workflow, not a deploy
pipeline, and contains no secrets/credentials. Final risk for merge-policy is determined by
re-classification against the actual diff at review time.

## Outward actions
None. No deploy, no cloud resource creation, no secret rotation. `.env` is git-ignored; no
secrets committed.
