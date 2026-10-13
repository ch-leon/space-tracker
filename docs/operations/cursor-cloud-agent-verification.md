# Cursor Managed Cloud verification runbook

This is the provider adapter for new Space Tracker contract-v2 work. It does
not alter existing v1 packets, and it does not make a ticket executable by
itself.

## What this solves

Cursor Managed Cloud Agents run in an isolated hosted environment. They do not
need Cursor Remote Control, which is a separate self-hosted-machine capability.
Use this lane when the packet is authored for it and the Delivery Run records
`executionTarget: "managed-cloud"`.

The packet's `delivery.environment` remains the product/release environment:
`Local`, `Preview`, or `Production`. It is not the same as the run's execution
target.

## Preconditions

Before starting either agent, the Delivery Manager must have:

1. a complete contract-v2 packet in Notion and Git;
2. Leon's `Ready` authorization for that exact packet/version;
3. the exact repository, base branch, base commit, scope, acceptance criteria,
   risk, retry limit, cost limit, environment, and rollback path;
4. a clean managed Cloud Agent workspace from that exact base; and
5. a distinct fresh verifier session and workspace reserved for after the
   implementer stops.

No Cloud Agent run may repair or reinterpret a v1 packet. If the product
environment, RLS requirement, scope, or evidence plan changes, create a new
Draft packet and obtain new `Ready` authorization.

## Runtime secret boundary

Configure these names in the Cursor Cloud Agent environment's runtime secret
store when the packet requires live Supabase checks:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
```

The values are entered and retained in the provider's secret UI. They must not
be printed, echoed, pasted into a packet, committed to Git, included in a
prompt, written to a receipt, or captured in a screenshot. The service-role key
is a test-environment credential for the declared project only; it is not a
production deployment credential.

If a secret is missing, unreadable, or cannot be proven to belong to the
declared project, stop. Do not substitute a local `.env`, omit the RLS test, or
claim a pass from unit tests.

## Execution sequence

```text
Ready packet
  -> Cursor Managed Cloud implementer (executionTarget=managed-cloud)
  -> implementation/evidence commit and PR
  -> fresh Cursor Managed Cloud verifier (executionTarget=managed-cloud)
  -> PASS + required checks + packet-specific checks
  -> normal merge/deploy/smoke/receipt gates
```

The implementer and verifier must be separate fresh sessions. Both runs record
the target mechanically: the implementer's v2 Delivery Run records
`run.executionTarget`, and the v2 verifier artifact records its own top-level
`executionTarget`. The v1 verifier artifact remains exact and does not gain this
field. A verifier must inspect the exact commit and evidence, not trust the
implementer's summary.

For a live RLS acceptance criterion, run the packet-declared suite against the
declared Supabase project and record the safe result. For PP-14's RLS shape,
the objective result is `9 executed, 0 skipped`; the actual URL, commit, run
identity, and artifact evidence still come from the fresh authorized run.

The standard checks remain:

```text
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
```

Any required check, live RLS proof, verifier identity, or evidence artifact that
cannot be established is a blocker. Green tests do not authorize merge,
deployment, or `Done` by themselves.

## Current PP-14 boundary

PR #96 and PP-14 attempt 3 remain unchanged. They were produced under an
immutable v1 packet that declares the self-hosted Mac environment, and their
missing retry/provenance evidence cannot be repaired by adding a Cloud Agent
claim afterward. To use this lane for PP-14, Leon must create a fresh
packet/version with the managed-cloud verification method and authorize it
`Ready`. That new run must preserve the old PR and attempt history rather than
rewriting it as attempt 4.

The current GitHub `delivery-verification` workflow still runs on the approved
self-hosted Mac. This runbook does not migrate that CI runner; an unavailable
runner remains a separate delivery blocker.

## Stop conditions

- packet is not `Ready`, has stale identity, or conflicts with Notion;
- the Cloud Agent starts from the wrong base, dirty workspace, or wrong repo;
- runtime secrets or Supabase reachability are unavailable;
- RLS tests are skipped, partially run, or aimed at an undeclared project;
- implementer and verifier identities or execution targets are not distinct and
  observable;
- required checks, packet-specific evidence, or the exact artifact topology is
  missing; or
- the PR head, base, scope, or kill switch changes during delivery.

Every stop preserves the run and its evidence. Do not overwrite a prior attempt,
publish a fabricated verifier result, merge, deploy, or change the ticket to
`Done`.
