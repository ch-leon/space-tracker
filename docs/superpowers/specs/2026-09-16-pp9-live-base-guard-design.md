# PP-9 Live Base Guard Design

## Problem

The temporary manual pilot allowlist pins PP-9 to a literal Git commit. Because
the allowlist itself is stored on `main`, merging any allowlist correction moves
`main` and immediately makes the embedded commit stale. Re-authorizing the Work
Item cannot resolve that self-referential loop.

## Decision

Keep PP-9 narrowly allowlisted by its exact Notion URL, Space Tracker repository,
Local environment, and C1-only product scope. Replace its literal allowlist SHA
with a live-base invariant:

1. Leon authorizes one exact base commit on the PP-9 Work Item.
2. At preflight and again immediately before the Notion claim, the Delivery
   Manager resolves `refs/remotes/origin/main` and requires it to equal that
   authorized commit exactly.
3. The immutable packet records the resulting commit as both its approved base
   and workflow commit.
4. The implementer starts from that exact commit. The existing execution guard
   stops if `origin/main` changes before the first push or pull request.

PP-4 retains its existing fixed historical base because this change is only for
the PP-9 product-code pilot.

## Boundaries

- No broader ticket, repository, environment, provider, scheduler, parallel
  coordinator, retry, merge, or deployment permission is added.
- Leon remains the only actor who can set `Ready` and approve the later merge.
- The kill switch must be `OFF`, no Space Tracker Delivery Run may be active,
  and Notion must be re-fetched after the serialized claim.
- PP-9 remains limited to the four C1 source modules, two focused tests, and its
  append-only delivery evidence.
- The strict transaction-capable dispatcher remains unchanged and `OFF`.

## Failure Handling

Missing refs, a non-40-character base, a mismatch between the authorized base
and `origin/main`, a changed source, or any concurrent run stops before a Notion
write or Cursor session. No agent updates the authorized base silently. A later
`main` change invalidates the attempt under the existing stale-input rule.

## Verification

The manual-pilot regression test must fail when the PP-9 rule embeds a literal
base SHA, and pass only when the skill and operator guide require the authorized
base to equal current `origin/main`. Existing assertions continue to cover the
exact PP-9 URL, Local C1 scope, serialization, kill switch, independent
verification, 60-minute cap, no silent retry, and Leon's later merge decision.

Run the focused regression test first, then the complete repository gates:

```text
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check
```
