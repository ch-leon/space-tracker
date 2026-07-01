# Dev-loop Digest

Append-only log of merges and holds. Each entry carries an undo line.

---

## 2026-07-01 · BAK-120 · Skeleton + design system — **HELD (checks_failed)**

- **PR:** https://github.com/ch-leon/space-tracker/pull/1 (branch `leon/bak-120-1-skeleton-design-system`)
- **Gate:** `MERGE_BLOCKED checks_failed`
- **Risk:** declared low; path-escalated to **high** via `.github/workflows/ci.yml` (would need deep-review panel — not reached, blocked earlier on checks).
- **Local checks:** ✅ typecheck · lint · test (9) · build all green.
- **Fresh-context review:** ✅ PASS (no blocking findings) — see `runs/20260701-092010-bak120-skeleton/review-report.md`.
- **Why held:** GitHub Actions could not run — account billing: *"The job was not started because recent account payments have failed or your spending limit needs to be increased."* This is an **account/infra blocker, not a code failure.**
- **Action needed (Leon):** fix GitHub billing/spending limit for the `ch-leon` org → re-run CI → PR auto-merges once green (after the robot deep-review panel, since the CI-yaml path makes it high-risk).
- **Undo (nothing merged):** `gh pr close 1 && git push origin --delete leon/bak-120-1-skeleton-design-system` (and delete the local branch). No commits on `main`.
- **Resolution:** superseded — the hosted-runner billing block was worked around by moving CI to a self-hosted macOS runner (label `space-tracker`); see the MERGED entry below.

---

## 2026-07-01 · BAK-120 · Skeleton + design system — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/1 → squashed to `main` as `8d61b1c`.
- **Gate:** `MERGE_ALLOWED` (high_risk_deep_review_passed).
- **Risk:** declared low; path-escalated to **high** via `.github/workflows/ci.yml` → robot deep-review panel required.
- **Checks:** ✅ green on CI (self-hosted macOS runner) + locally: typecheck · lint · test (9) · build.
- **Fresh-context review:** ✅ PASS. **Deep-review panel:** ✅ unanimous clear (correctness · security/risk · spec-faithfulness) — `runs/20260701-092010-bak120-skeleton/deep-review-report.md`.
- **CI note:** moved to a self-hosted macOS runner because GitHub-hosted runners are billing-blocked on this account (see `docs/ci-self-hosted-runner.md`). Fork-PR execution is gated off.
- **Follow-ups filed:** BAK-138 (token-sync tests), BAK-139 (CBSound tests).
- **Undo:** `git revert 8d61b1c` (revert the squashed skeleton commit on `main`).

---

## 2026-07-01 · BAK-138 + BAK-139 · Review follow-up tests — **MERGED**

- **PR:** https://github.com/ch-leon/space-tracker/pull/2 → squashed to `main` as `d6d2fdb`.
- **Gate:** `MERGE_ALLOWED` (low_risk_checks_passed_review_passed) — test-only, no high-risk path, no deep-review.
- **Scope:** two low-risk test-only follow-ups from the BAK-120 review, bundled. `tokens.test.ts` (CB↔@theme sync guard + structural invariants + reduced-motion) and `audio.test.ts` (CBSound behaviour). Tests 9 → 30.
- **Checks:** ✅ green on CI (self-hosted) + locally: typecheck · lint · test (30) · build.
- **Fresh-context review:** ✅ PASS — `runs/20260701-105329-bak138-139-review-tests/review-report.md`.
- **Undo:** `git revert d6d2fdb`.
