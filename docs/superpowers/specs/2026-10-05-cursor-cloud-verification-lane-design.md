# Cursor Cloud Verification Lane — Design

**Status:** Approved for inline implementation from Leon's 2026-10-05 “get it done” instruction.

**Project:** Space Tracker

## Problem

The current delivery contract names Cursor Auto but does not record whether a
run happened in Cursor Managed Cloud or on the self-hosted Mac. The PP-14
attempt-3 packet is an immutable v1 packet whose environment says
`space-tracker-mac`; it cannot be silently translated to a Cloud Agent run.
Remote Control is unavailable for the team, so a new ticket packet needs a
provider-neutral, observable managed-cloud lane.

## Goals

- Make Cursor Managed Cloud a supported execution and independent-verification
  target for new contract-v2 runs.
- Record the execution target as a Delivery Run fact, outside the immutable
  product packet hash.
- Keep live RLS verification mandatory when the packet requires it.
- Keep provider secrets in Cursor's runtime secret boundary; never place them
  in packets, Git, Notion, prompts, or evidence.
- Preserve separation between implementation and fresh independent verification.
- Leave PP-14 attempt 3, its packet, evidence history, and draft PR #96
  unchanged.

## Non-goals

- No migration, repair, or new attempt for PP-14 in this change.
- No Remote Control enablement, team-admin change, GitHub workflow migration,
  merge, deployment, or hosting change.
- No automatic provider routing; a Delivery Manager still selects Cursor and
  the managed-cloud target for a new Ready packet.
- No secret rotation or creation of a new Supabase project.

## Design

### 1. Immutable packet versus run target

Contract-v2 packets continue to describe approved product work only. They do
not gain a provider or machine field. The v2 Delivery Run gains a required
`executionTarget` field with one of:

- `managed-cloud` — the provider's hosted isolated agent environment;
- `self-hosted` — an approved provider-owned or team-owned worker such as the
  existing Mac runner.

The field is validated with the existing v2 receipt contract and is excluded
from `ticketSnapshot`, `ticket.version`, and `dispatchId`. Provider, model,
session, execution target, timing, and run identity remain operational facts.

### 2. Managed Cloud flow

For a new packet, the serialized flow is:

```text
Draft -> Product Manager Ready -> Cursor Managed Cloud implementer
      -> fresh Cursor Managed Cloud verifier -> PASS + green checks
      -> normal merge/deploy/smoke gates
```

The implementer and verifier use separate fresh Cloud Agent sessions and
isolated workspaces from the exact packet base. The implementer's v2 Delivery
Run records `run.executionTarget`; the independent v2 verifier artifact records
its own top-level `executionTarget`. A self-hosted run records `"self-hosted"`;
the two values must not be inferred from a local path or an agent's prose
summary. The existing v1 verifier artifact remains unchanged.

### 3. Live RLS and secrets

The packet's product environment (`Local`, `Preview`, or `Production`) is
separate from its execution target. A packet with a live RLS acceptance
criterion still requires the declared Supabase project and all required
runtime variables in the Cloud Agent environment:

- `VITE_SUPABASE_URL`;
- `VITE_SUPABASE_ANON_KEY`; and
- `SUPABASE_SERVICE_ROLE_KEY`.

The service-role key is a Cursor Runtime Secret. It is never printed, echoed,
committed, copied into a packet, or included in a receipt. If the Cloud Agent
cannot load the approved secret or reach the declared project, the run is
Blocked/Failed according to the existing delivery rules; it is not converted
into a green local-only result.

### 4. Failure and rollback boundary

Missing Cloud Agent access, missing runtime secrets, unavailable network,
unproven run identity, or a missing fresh verifier stops the run before PASS.
The existing immutable packet, retry, evidence, merge, deployment, smoke, and
rollback gates remain unchanged. A changed environment or acceptance criterion
requires a new Draft packet and new Ready authorization.

## Testing and rollout

- Add contract tests for accepted managed-cloud/self-hosted targets, rejected
  values, and exclusion from v2 packet identity.
- Update the v2 fixtures to include the execution target.
- Document the Cloud Agent setup and the exact secret names without values.
- Run the full delivery and application check set before handoff.
- Enable the lane for new v2 packets only after this repository change is
  reviewed. PP-14 remains a separate reconciliation decision.

## Expected outcome

A future Delivery Run can prove, mechanically and without relying on Cursor
Remote Control, that both the implementation and the independent verification
used the managed Cloud Agent target. The process still fails closed when the
live RLS environment or independent evidence is unavailable.
