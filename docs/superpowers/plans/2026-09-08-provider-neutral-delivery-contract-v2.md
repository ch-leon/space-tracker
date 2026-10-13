# Provider-Neutral Delivery Contract v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a backward-compatible provider-neutral delivery contract so Claude, Codex, Cursor, and later other approved providers can execute separate approved Space Tracker tickets without changing the approved work hash, duplicating claims, or losing run evidence.

**Architecture:** Keep contract v1 unchanged and Cursor-only. Add contract v2 beside it in the repository-owned Node delivery library. A v2 Work Packet contains only approved work and execution limits; provider preference is routing metadata outside the packet hash. A v2 Delivery Run/receipt records requested and actual provider, model, session identity, attempt, workspace, verification, and terminal outcome. Add a small provider registry and claim ledger library for deterministic offline checks. Do not change Notion, GitHub, merge, deployment, credentials, or the existing Grok/Cursor pilot in this slice.

**Tech Stack:** Node.js ESM, built-in `node:test`, JSON fixtures, SHA-256 canonical JSON, existing delivery CLI and `npm` checks.

**Spec:** [`docs/superpowers/specs/2026-09-08-provider-neutral-delivery-contract-v2-design.md`](../specs/2026-09-08-provider-neutral-delivery-contract-v2-design.md)

**Implementation baseline:** Start from local `main` at `646b738` after verifying that the portable delivery core files exist. The design and this plan are currently committed on the research worktree branch; copy those documentation commits into the implementation worktree before starting code changes. Do not base implementation on the research branch's later hosting-only history because that branch does not contain the portable core.

---

## Scope and safety gates

- [ ] Preserve every contract v1 behavior and fixture. Existing v1 packets remain Cursor-only, retain their current hash, and continue to pass the current delivery suite.
- [ ] Treat provider preference as non-authorizing metadata. It cannot make a ticket `Ready`, change a packet hash, claim a ticket, merge, deploy, or approve evidence.
- [ ] Keep all writes inside the implementation worktree. Do not call Notion, GitHub APIs, `gh`, provider CLIs, or external services from tests or implementation.
- [ ] Keep `CLAUDE.md` intact and treat `AGENTS.md` as the shared contract. Do not replace Claude-specific guidance with a provider-neutral copy.
- [ ] Do not add automatic routing in v2. `Auto` may be validated as a preference value but must be rejected by the manual dispatch gate until a later approved rollout.
- [ ] Do not report the pilot or live control plane as enabled. This slice proves repository contracts only.

## Task 1: Add red-first v2 contract tests and fixtures

**Files:**
- Modify: `scripts/delivery/tests/contracts.test.mjs`
- Modify: `scripts/delivery/tests/receipt-bridge.test.mjs` only where shared fixture helpers need to understand v2
- Create: `scripts/delivery/tests/provider-neutral.test.mjs`
- Create: `scripts/delivery/fixtures/valid-v2-work-packet.json`
- Create: `scripts/delivery/fixtures/valid-v2-receipt.json`
- Create: `scripts/delivery/fixtures/valid-v2-claude-receipt.json`
- Create: `scripts/delivery/fixtures/valid-v2-codex-receipt.json`

- [ ] **Step 1: Define v2 fixture shape in tests.** Build a v2 packet from the existing valid v1 fixture by removing `delivery.executor`, changing `contractVersion` to `2`, and recalculating `ticket.version` and `dispatchId` through the public helpers. Keep the same project, intent, acceptance criteria, and exact base commit so the fixture is documentation-only and deterministic.
- [ ] **Step 2: Add failing packet tests.** Cover: v2 Cursor, Claude, and Codex packets validate; a v2 packet has no provider field in its hash snapshot; changing only an external provider preference leaves the packet version unchanged; adding `delivery.executor` to a v2 packet is rejected as provider data in the immutable packet; v1 non-Cursor behavior remains rejected; v2 `Auto` is not an execution authorization.
- [ ] **Step 3: Add failing Delivery Run tests.** Cover: requested provider differs from actual provider without changing packet identity; actual provider and model are required; run/session identity and idempotency key are required; two attempts have distinct run IDs and preserve both records; provider values are restricted to `Cursor`, `Claude`, `Codex`, and `Manual`; blank or unsafe run URLs are rejected; a receipt cannot claim `Done`-equivalent success without verification evidence.
- [ ] **Step 4: Add failing claim tests.** Cover: a Ready packet can be claimed once; a second active claim is rejected; a stale packet hash is rejected; an active run blocks a duplicate claim; a terminal prior run permits a later attempt only within the retry limit; a changed packet requires fresh Ready approval; kill switch on rejects a claim.
- [ ] **Step 5: Run the red tests.** Run `npm run delivery:test`. Expected result: the new v2 tests fail because the v2 packet/receipt/claim APIs do not yet exist; the existing v1 tests remain green.
- [ ] **Step 6: Commit the red tests.** Run `git add scripts/delivery/tests scripts/delivery/fixtures` and commit with `test(delivery): define provider-neutral contract v2`.

## Task 2: Implement versioned packet hashing and provider registry

**Files:**
- Modify: `scripts/delivery/lib/contracts.mjs`
- Create: `scripts/delivery/lib/providers.mjs`
- Modify: `scripts/delivery/validate-work-packet.mjs` only if the CLI needs to report v2 validation without changing its output contract
- Modify: `scripts/delivery/README.md`

- [ ] **Step 1: Add explicit contract-version dispatch.** Keep v1 constants, shape rules, Cursor-only executor validation, and v1 messages unchanged. Add v2 validation paths selected by `packet.contractVersion === 2`; reject all other versions with a stable supported-version error.
- [ ] **Step 2: Define the v2 packet shape.** Require the approved project, ticket, intent, sources, risk, environment, retry, rollback, cost, base commit, and verification fields already enforced by v1. Remove `delivery.executor` from the v2 shape. Reject unknown fields with a v2-specific message that explains provider choice belongs in routing metadata, not the immutable packet.
- [ ] **Step 3: Make the v2 snapshot provider-neutral.** Keep the existing v1 `ticketSnapshot` result for v1 packets. For v2 packets, omit `delivery.executor` and every provider/session/run/timing field. Include `contractVersion` in the v2 snapshot so a v1 packet cannot share a v2 identity accidentally. Continue excluding status, authorization timestamp, dispatch ID, attempt, provider preference, model, run ID, cost spent, and timing.
- [ ] **Step 4: Add provider registry exports.** In `providers.mjs`, export the allowed providers, preference validation, and manual-dispatch validation. `Cursor`, `Claude`, and `Codex` are executable providers; `Manual` is receipt-only/manual evidence; `Auto` is a preference value but returns a deterministic `automatic_routing_not_enabled` error when dispatch is requested. No provider adapter should call an external service from this library.
- [ ] **Step 5: Update the README.** Explain in plain language that the packet answers “what was approved” and the Delivery Run answers “who ran it, with which model, and what happened.” Document v1 compatibility, v2 packet/provider separation, and the fact that this release does not enable Auto routing.
- [ ] **Step 6: Run the focused tests.** Run `npm run delivery:test`. Expected result: packet and provider tests pass; claim and receipt tests remain red until Tasks 3 and 4.
- [ ] **Step 7: Commit.** Run `git add scripts/delivery/lib/contracts.mjs scripts/delivery/lib/providers.mjs scripts/delivery/validate-work-packet.mjs scripts/delivery/README.md` and commit with `feat(delivery): add provider-neutral packet contract v2`.

## Task 3: Implement append-only Delivery Run validation

**Files:**
- Modify: `scripts/delivery/lib/contracts.mjs`
- Modify: `scripts/delivery/validate-receipt.mjs` only where contract-version dispatch is required
- Modify: `scripts/delivery/tests/contracts.test.mjs`
- Modify: `scripts/delivery/tests/receipt-bridge.test.mjs` only to preserve v1 coverage
- Modify: `scripts/delivery/fixtures/valid-v2-receipt.json`
- Modify: `scripts/delivery/fixtures/valid-v2-claude-receipt.json`
- Modify: `scripts/delivery/fixtures/valid-v2-codex-receipt.json`

- [ ] **Step 1: Add v2 receipt fields.** Keep all existing evidence and outcome fields. Add a required `run` object containing `runId`, `workItemId`, `packetVersion`, `requestedProvider`, `actualProvider`, `model`, `sessionId`, `attempt`, `claimedAt`, `startedAt`, `finishedAt`, `workspace`, `branch`, `baseCommit`, `headCommit`, `changedFiles`, `idempotencyKey`, and a human-readable summary. Keep provider/run metadata out of the packet hash.
- [ ] **Step 2: Validate receipt identity against the packet.** Require the v2 receipt's work-item ID, packet version, attempt, and base commit to match the v2 packet. Require `runId` and `idempotencyKey` to be nonblank and distinct for different attempts. Require actual provider/model/session/workspace facts even when requested and actual provider are the same.
- [ ] **Step 3: Enforce append-only semantics at the contract boundary.** Add a helper that compares a new run record with an existing run record and rejects reuse of an existing `runId` or idempotency key for different facts. Do not edit or overwrite prior records in the library. A prior failed, cancelled, or blocked run remains valid history.
- [ ] **Step 4: Preserve v1 receipt behavior.** v1 receipts continue using their current implementer/verifier actor fields and Cursor-only expectations. Existing v1 fixture and receipt-bridge tests must pass without fixture migration.
- [ ] **Step 5: Run focused receipt tests.** Run `npm run delivery:test`. Expected result: all v1 and v2 packet/receipt tests pass except claim tests if Task 4 is not complete.
- [ ] **Step 6: Commit.** Run `git add scripts/delivery/lib/contracts.mjs scripts/delivery/validate-receipt.mjs scripts/delivery/tests scripts/delivery/fixtures` and commit with `feat(delivery): validate append-only provider delivery runs`.

## Task 4: Implement deterministic claim and retry guards

**Files:**
- Create: `scripts/delivery/lib/claims.mjs`
- Create: `scripts/delivery/tests/claims.test.mjs`
- Create: `scripts/delivery/fixtures/claim-ledger.json`
- Modify: `scripts/delivery/README.md`

- [ ] **Step 1: Define the offline claim ledger.** Represent each claim with Work Item ID, packet version, provider preference, run ID, attempt, lease ID, claimed-at, lease expiry, terminal status, and idempotency key. Treat the ledger as input data; the pure library returns a new proposed ledger and never writes files itself.
- [ ] **Step 2: Add atomic-style compare-and-set validation.** Export functions that validate a claim against current Ready state, packet version, kill switch, provider preference, retry limit, cost limit, and active lease. Return stable error codes for `not_ready`, `packet_mismatch`, `kill_switch_on`, `active_claim`, `active_run`, `retry_limit_exceeded`, `provider_not_allowed`, and `idempotency_conflict`.
- [ ] **Step 3: Model recovery correctly.** A new provider may claim the same packet only after the prior lease is terminal or explicitly released. It receives the prior run summary/evidence reference. It does not receive permission to replan or modify acceptance criteria. A changed hashed field returns `needs_reconciliation`/fresh-approval-required instead of allowing a claim.
- [ ] **Step 4: Add overlap detection as a warning.** Compare changed-file lists from prior terminal runs against the new run's declared file scope. Return a review-required warning for overlap or stale base commits; do not silently rebase, discard, or merge.
- [ ] **Step 5: Run claim tests.** Run `npm run delivery:test`. Expected result: all contract, provider, receipt, and claim tests pass.
- [ ] **Step 6: Commit.** Run `git add scripts/delivery/lib/claims.mjs scripts/delivery/tests/claims.test.mjs scripts/delivery/fixtures/claim-ledger.json scripts/delivery/README.md` and commit with `feat(delivery): guard provider claims and retries`.

## Task 5: Add contract-v2 fixtures and CLI coverage

**Files:**
- Modify: `scripts/delivery/check-fixtures.mjs`
- Modify: `scripts/delivery/tests/cli.test.mjs`
- Modify: `scripts/delivery/tests/packet-read.test.mjs`
- Modify: `scripts/delivery/fixtures/valid-v2-work-packet.json`
- Modify: `scripts/delivery/fixtures/valid-v2-receipt.json`
- Create: `scripts/delivery/fixtures/invalid-v2-provider-in-packet.json`

- [ ] **Step 1: Add positive fixture checks.** Make the fixture checker validate v1 and v2 packets, and validate v2 receipts against the matching v2 packet where the existing checker supports receipt fixtures.
- [ ] **Step 2: Add negative CLI checks.** Verify the work-packet CLI rejects provider fields embedded in a v2 packet, stale packet versions, and unsupported provider preferences. Keep bounded input handling, regular-file checks, stable one-line JSON, and no raw input leakage intact.
- [ ] **Step 3: Run CLI and fixture tests.** Run `npm run delivery:test` and `node scripts/delivery/check-fixtures.mjs`. Expected result: all tests pass and the fixture checker prints its existing success output.
- [ ] **Step 4: Commit.** Run `git add scripts/delivery/check-fixtures.mjs scripts/delivery/tests scripts/delivery/fixtures` and commit with `test(delivery): cover provider-neutral CLI boundaries`.

## Task 6: Verify the complete repository change

**Files:**
- Modify only files already listed in Tasks 1–5.

- [ ] **Step 1: Inspect scope.** Run `git status --short` and `git diff --name-only main...HEAD`. Confirm no `Archive.zip`, secrets, Notion exports, unrelated app files, or Code Heroes paths are staged or modified.
- [ ] **Step 2: Run delivery verification.** Run `npm run delivery:check`. Expected result: PASS, including v1 and v2 fixtures and all delivery tests.
- [ ] **Step 3: Run application verification.** Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Expected result: each exits 0. If an existing baseline failure appears, record it as a limitation with the command and observed result; do not broaden the change to fix unrelated application behavior.
- [ ] **Step 4: Run a final v1/v2 identity check.** Use the repository CLIs on the committed fixtures to show v1 Cursor validation still passes, v2 Claude and Codex packets validate, and changing only provider preference leaves the v2 packet version unchanged. Save only non-sensitive summaries in the Claude session result; do not add generated logs.
- [ ] **Step 5: Commit verification-only documentation if needed.** Do not create a commit for empty verification output. If a concise README or design-status correction is required, use an explicit `docs(delivery): record contract v2 verification` commit and keep it separate from implementation.
- [ ] **Step 6: Return a plain-language handoff.** Report the implementation commit(s), verification result, remaining gates, and explicit non-results: no Notion/GitHub updates, no Auto routing, no provider sandbox proof, no merge, and no deployment.

## Later follow-up, not part of this implementation run

After this slice is independently reviewed, create a separate plan for thin Claude and Codex adapters and documentation-only sandbox runs in separate workspaces. That follow-up must prove each provider can consume the same v2 packet, create one Delivery Run, update authorised canonical tools or return `needs-reconciliation`, and produce a plain-language receipt. Only after those manual runs pass review should provider selection be enabled for real tickets; Auto routing and scheduled routines remain later decisions.
