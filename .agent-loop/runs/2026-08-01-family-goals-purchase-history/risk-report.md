# Risk Report — PR #17

## Classification

**Highest risk: HIGH. Needs `deep-review` panel: yes.**

### Path risk (`.agent-loop/risk.yml`)

By literal substring matching against `path_risk`, the diff is **medium**. `git diff --name-only`
over 38 files matches none of the high patterns — no `.github/workflows/`, `.env`, `supabase/`,
`migrations/`, `secrets`, `auth`, `rls`, or `payment`. It matches `src/` and `package.json`-adjacent
config, both medium.

### Why it is nonetheless classified high

`risk.yml`'s own description of the high class is *"Security, data, RLS, auth, migrations,
money, permissions, or irreversible effects."* This change:

- **is the money path** — it rewrites how the star economy computes spendable balance
- **migrates persisted state** — converts `st_purchases` into a new `st_star_spends` key and
  synthesises a reconciliation row
- **touches a parent-mode-gated surface** (permissions), via the goal editor, redeem and delete

The config's own comment settles the tie: *"A high match only routes the change to the robot
panel — never to a human — so over-matching is cheap; under-matching is the risk to avoid."*

Empirical support for erring high: two of the three most serious defects on this branch
(StrictMode discarding the migration; overdrawing the bank via two armed goals) were invisible
to a fully green test suite. One was caught only by manual browser verification, the other only
by fresh-context review. That is the signature of work that warrants the adversarial panel.

### Stated vs actual risk

The PR body declared **high**, matching this assessment. No mismatch.

## Irreversible outward actions

| Action | Status |
|---|---|
| `git push` of the feature branch | Performed — explicitly authorised by Leon |
| `gh pr create` (PR #17) | Performed — explicitly authorised by Leon |
| Merge to `main` | **Not performed.** Awaiting `deep-review` per this classification |
| Deploy / email / Slack / remote data deletion / cloud resources | None |

No secrets touched; `.env*` untouched.

## Rollback

Every commit is independently revertable, and the migration is one-way-safe:

- The legacy `st_purchases` key is read but never written or deleted, so a revert leaves the
  pre-ledger data intact.
- The migration provably preserves the bank total (verified manually: 300 earned / 75 spent →
  bank 225 before and after).
- On revert, `st_star_spends` becomes an orphaned key and `useStars` returns to its own
  `totalStarsSpent` counter, which the migration never modified.

Squash-merge revert line, once merged:

```bash
git revert -m 1 <merge-sha>
```

## Addendum — revert safety is code-only (deep-review panel)

`git revert` restores the code but **cannot undo persisted client state**. After the upgrade,
every purchase, pledge and care spend lives only in `st_star_spends`. A reverted build reads
`st_star_stats.totalStarsSpent` — frozen at upgrade time — plus a stale `st_purchases`, so the
bank silently **inflates** by everything spent after the upgrade, and the post-upgrade purchase
history disappears from view. Re-upgrading does not recover it, because the migration is
skipped once `st_star_spends` exists.

Practical rollback for a device that has already upgraded and then reverted: clear
`st_star_spends` and `st_family_goals`, accepting the loss of post-upgrade goal history, and
let the legacy counter resume. There is no lossless path, which is the strongest argument for
the panel gate rather than a fast merge.
