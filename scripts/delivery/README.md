# Delivery contract and offline artifact gates

These validators prove structural consistency and immutable Git relationships. The live serialized Notion adapter supplies account, run, Cursor, PR, and kill-switch observations that these offline validators cannot authenticate by themselves. The strict transaction-capable dispatcher remains OFF. Origin binding compares repository identity after stripping transport credential rewrites (`url.*.insteadOf` / embedded userinfo); it still rejects a different host or path.

## Manual Local pilot preflight

Before the temporary manually serialized Notion pilot writes a claim or starts Cursor,
validate its fully materialized packet with:

```sh
node scripts/delivery/validate-manual-pilot.mjs --packet <packet-path>
```

This gate includes the normal immutable packet contract, requires the Cursor-bound v1
packet, and rejects non-Local work, prose/globs/non-normalized or duplicate paths,
delivery artifacts, secret-bearing `.env`/secrets/credentials paths, and external actions excluded from the Local route. It accepts
large and High-risk repository packets because size and risk are governed by the
packet's declared verification, review, and rollback plan rather than a file-count
approval boundary. Any non-zero exit blocks the attempt. It does not claim a ticket,
authorise `Ready`, start an agent, authenticate evidence, merge, deploy, or replace the
final provenance verifier.

The operational flow is:

```text
Product Manager Ready -> Delivery Manager claim -> Cursor Auto implementer
-> fresh Cursor Auto verifier -> PASS + green checks -> gated automatic merge
```

The Product Manager must not implement or verify. The Delivery Manager must not change
intent, implement, or self-verify. A verifier `FAIL`, stale state, changed scope, missing
evidence, red/missing checks, or kill switch `ON` must never merge. Leon is consulted only
for undeclared new spend, credential/account/permission changes, destructive remote
actions, production data migrations without proven rollback, or unresolved material
privacy, legal, or family-policy decisions.

## Commit topology

Starting at the packet base, v1 requires three single-parent commits:

1. Implementation: the attempt's `work-packet.json` plus exactly the packet's `intent.inScope` regular-file paths.
2. Evidence: `implementation.json`, its SHA-256 sidecar, and any explicitly permitted legacy summary paths. For attempt N > 1 only, this commit must also newly add `delivery/runs/<ticket.version>-attempt-N/retry-context.json`.
3. Verifier: only the same attempt's `verification.json`.

Retry context is forbidden for attempt 1. For later attempts it must be canonical JSON, at most 1 MiB, absent from the implementation commit, and unchanged in the verifier commit. Its exact schema is `validateRetryContext` in `lib/provenance.mjs`: immutable ledger and authorization paths, commits and SHA-256 digests, prior expected structural observations, and recursively required earlier retry context. The supplied context must equal the committed bytes' parsed value; it is not authority to retry. Missing prior Git objects or retained workspace proofs fail closed.

## Operational inputs

Both `validate-verification.mjs` and terminal `validate-receipt.mjs` require `--retry-context RETRY_JSON` for attempts greater than one. The input must be the exact committed sibling above, not an external copy. GitHub's PR gate derives that path from the current attempt, checks its presence, and uses full fetched history; unavailable prior objects block validation.

Terminal receipts additionally require the complete `--verification`, `--verification-head`, and `--receipt-sha256` group. The receipt is read once through a bounded descriptor and must be canonical JSON matching the supplied digest. A caller digest is a byte binding, not authentication or append-only proof.

`delivery:check` may pass by proving expected capability-unavailable exits and positive offline fixtures; this does not enable auto-merge. The standalone work-packet CLI preserves legacy regular-file symlinks but uses the same bounded descriptor reader. Operational committed artifacts reject symlink inputs.

## Contract versions: what was approved vs. who ran it

The work packet answers **what was approved**. The Delivery Run answers **who ran it,
with which model, and what happened**. Keeping those apart is the whole point of
contract v2.

**Contract v1 is unchanged and stays Cursor-only.** Existing v1 packets keep their
current hash, keep `delivery.executor: "Cursor"`, and keep every current error path
and message. Nothing in this repository migrates a v1 packet to v2; a v2 packet is
issued only when the Work Item is back in `Draft` and the Space Tracker Product Manager
authorises it as `Ready`.

**Contract v2 removes the provider from the packet.** A v2 packet has no
`delivery.executor`. Supplying one is rejected at `delivery.executor` with
`provider_in_packet`. The v2 identity snapshot covers the approved project, intent,
acceptance criteria, sources, risk, environment, base commit, retry limit, cost limit
and the contract version — and nothing about the provider, model, session, run,
attempt or timing. Changing which provider is preferred therefore cannot change
`ticket.version` or `dispatchId`.

**Provider preference is routing metadata.** `lib/providers.mjs` holds the offline
registry: `Cursor`, `Claude` and `Codex` may execute or independently verify;
`Manual` may only appear on a receipt as human-run evidence; `Auto` is a recordable
preference. No adapter in this library calls a provider CLI, API or any other
external service.

**Cursor Auto is enabled only in the current serialized Cursor adapter.** The adapter
requests Cursor `default`/`auto` separately for the fresh implementer and fresh verifier
and records both requested Auto and the model Cursor served. Generic provider-neutral v2
Auto routing is still not enabled: `validateManualDispatch("Auto")` continues to return
`automatic_routing_not_enabled` until that separate adapter is implemented.

**A v2 receipt adds a `run` record** carrying the run ID, work item, packet version,
requested and actual provider, `executionTarget`, model, session, attempt,
claim/start/finish times, workspace, branch, base and head commits, changed files,
idempotency key and a plain-language summary. `executionTarget` is exactly
`managed-cloud` or `self-hosted`; it is a run fact, not packet identity. Managed
Cloud Agents are valid isolated execution targets and do not require Cursor Remote
Control. `validateRunAppendOnly` rejects reusing an existing run ID or idempotency
key for different facts; prior failed, cancelled or blocked runs stay valid history
and are never rewritten.

For a live RLS criterion, the selected execution target must have the declared
Supabase runtime variables available through its provider secret boundary. The
service-role key is never copied into a packet, repository, prompt, log, receipt,
or screenshot. Missing secret access or network access is a blocker, not a reason
to downgrade the criterion to a local-only claim.

For contract-v2 verification, the implementer's Delivery Run records
`run.executionTarget`, and the independent verifier artifact records its own
top-level `executionTarget`. Both values are required to be `managed-cloud` or
`self-hosted`; the v1 verifier artifact remains unchanged and Cursor-only.

**Claims are checked offline.** `lib/claims.mjs` is a pure library: it takes a ledger
as input and returns a proposed ledger, never touching the filesystem or a network.
It returns stable codes — `not_ready`, `packet_mismatch`, `kill_switch_on`,
`active_claim`, `active_run`, `retry_limit_exceeded`, `cost_limit_exceeded`,
`provider_not_allowed`, `automatic_routing_not_enabled`, `idempotency_conflict` and
`needs_reconciliation` — and reports overlapping files or a stale base commit as
review *warnings*, never as a silent rebase or merge.

**Known limitation.** The independent verifier artifact (`lib/verification.mjs`) is
still contract v1 and Cursor-only. A v2 receipt with status `Passed` therefore still
requires a Cursor-shaped verifier artifact today. The committed Claude and Codex v2
receipt fixtures record full provider, model and session identity against the
unchanged approved packet and stop at a non-`Passed` terminal state for exactly this
reason. Generalising the verifier artifact belongs to the follow-up provider-adapter
slice, before provider selection is enabled for real tickets.
