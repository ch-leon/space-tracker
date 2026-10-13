# Provider-Neutral Delivery Contract v2 — Design

**Status:** Design approved in conversation on 2026-09-08; implementation has not started.

**Project:** Space Tracker personal project

**Canonical sources:** Notion holds product intent, ticket state, and Leon's approval. GitHub holds repository state, pull requests, checks, and technical evidence.

## Purpose

Allow independent Space Tracker tickets to be executed by Cursor, Claude, or Codex without changing the approved ticket or asking Leon to explain the project again. Provider switching halfway through a ticket remains supported as a recovery path, but it is not the normal workflow.

## Goals

- Keep one provider-neutral Work Packet as the approved description of the work.
- Let different providers run different tickets concurrently.
- Keep provider choice, model, session identity, cost, and timing in Delivery Runs rather than in the approved packet hash.
- Prevent two providers from claiming the same ticket at the same time.
- Keep each ticket isolated in its own workspace and branch.
- Preserve independent verification, bounded retries, human approval, and plain-language receipts.
- Let any provider update canonical Notion or GitHub records when it has the required access.

## Non-goals

- No automatic provider routing in the first release.
- No provider may mark work `Ready`.
- No provider may change the approved product scope or acceptance criteria.
- No provider may merge or deploy autonomously.
- No migration of existing v1 packets without an explicit new approval.
- No requirement for Leon to read source code, branches, commands, or raw logs.

## User-facing workflows

### Project setup

Inspect the existing project, Notion pages, GitHub repository, product documents, and local guidance. If something is missing, present the smallest proposed setup and ask before creating external resources. Reconcile with existing objects instead of creating duplicates.

### Planning and ideation

Turn a rough idea into a project, epic, feature brief, or decision document. The result is `Draft` until Leon approves the direction.

### Ticket and document creation

Create a Work Item with measurable acceptance criteria, non-goals, dependencies, risks, verification method, and the preferred provider. Creating a ticket never authorizes execution.

### Ticket execution

Leon marks a complete Work Item `Ready`. The coordinator or an explicitly invoked provider creates one Delivery Run, claims the ticket, executes the immutable packet, verifies the result, and records a receipt.

## Contract v2 model

### Immutable Work Packet

The packet hash covers the work itself:

- project and repository identity;
- approved product intent;
- acceptance-criteria IDs and text;
- non-goal IDs and text;
- dependencies and resolved decisions;
- risk and environment;
- exact base commit;
- verification requirements;
- retry and cost limits;
- allowed file or directory scope;
- contract version.

The packet hash does **not** cover the preferred provider, actual provider, model, session URL, run ID, attempt number, cost, or timing. Those are execution facts, not product approval.

### Provider preference

Each Work Item may have a preferred provider: `Cursor`, `Claude`, `Codex`, or `Auto`. This is routing metadata outside the packet hash. In the first release it is selected by Leon or supplied explicitly in the invocation. `Auto` is recorded as a preference only; it does not enable automatic routing until a later approval.

Changing the provider preference does not change the approved packet. An active Delivery Run continues using its recorded provider; a later run may use a different provider against the same packet.

### Delivery Run

Each execution attempt records:

- stable run ID;
- Work Item ID and packet hash;
- requested provider;
- actual provider and model;
- session, agent, or task identity;
- attempt number;
- claimed-at, started-at, and finished-at times;
- workspace, branch, base SHA, and head SHA;
- changed-file list;
- verification and review evidence;
- cost or usage evidence where available;
- terminal state and human-readable summary;
- idempotency key.

Runs are append-only. A failed, cancelled, or handed-off attempt remains visible and is never overwritten.

## Normal parallel flow

`Draft → Ready by Leon → Claimed → Building → Verifying → Human review → Approved → Merged`

Different tickets may be in different states at the same time. Each ticket has one active claim and one isolated execution workspace.

Before claiming, the provider must atomically check:

1. the ticket is still `Ready`;
2. the packet hash is unchanged;
3. the kill switch is off;
4. no active claim or Delivery Run exists for that Work Item and packet hash;
5. the provider and environment are allowed;
6. the retry and cost limits permit another attempt.

If another provider wins the claim, the losing provider exits without creating a second run.

## Recovery flow

Provider switching halfway through a ticket is exceptional:

`Active run → Safely stopped or failed → Handoff recorded → New provider attempt → Building`

The new attempt uses the same packet hash. It must not start until the prior attempt is terminal or has explicitly released its lease. The new provider receives the prior attempt's summary and evidence, not an instruction to replan the product.

## Completion and failure states

- `Draft`: still being shaped; not executable.
- `Ready`: approved by Leon; eligible for a claim.
- `In progress`: one provider owns the active attempt.
- `Needs input`: intent, decision, or acceptance criteria are incomplete.
- `Blocked`: required access, environment, budget, or capability is unavailable.
- `Needs reconciliation`: work or evidence exists but a canonical Notion/GitHub update could not be completed.
- `Review`: implementation exists and awaits independent verification or Leon's decision.
- `Done`: acceptance criteria, required checks, independent review, and receipt are complete.

The system must never report completion when required evidence is missing.

## Provider responsibilities

- **Grok:** optional portfolio coordinator and queue manager. It may prepare work and coordinate approved execution, but cannot make a ticket `Ready`.
- **Cursor:** current pilot executor.
- **Claude:** approved executor and reviewer once its adapter and sandbox proof pass.
- **Codex:** approved executor and reviewer once its adapter and sandbox proof pass.
- **All providers:** follow the same packet, claim, isolation, verification, retry, and receipt contract.

Provider-specific instructions are thin adapters. They must not duplicate or redefine the shared contract.

## Concurrency and file overlap

Different tickets may execute concurrently. Each run uses a separate workspace and branch. If a later ticket is based on a stale commit or overlaps files changed by an earlier ticket, verification must report the conflict and stop for review. The system must not silently rebase, discard, or merge another provider's work.

## Tool-update policy

When a provider has authorised access and writes to Notion or GitHub, it must record the exact object URL, action, resulting status, and idempotency key in the Delivery Run. If access is absent, it must return `needs-reconciliation` and must not claim that the canonical record was updated.

The contract-v2 implementation itself is documentation and repository work only. It does not authorise Notion schema changes, ticket changes, provider routing, merges, deployments, or new credentials.

## Testing and rollout

1. Preserve v1 behaviour for existing Cursor packets.
2. Add v2 fixtures accepted for Cursor, Claude, and Codex.
3. Prove that changing only the provider leaves the packet hash unchanged.
4. Test duplicate claims, stale packets, active-run protection, lease release, retry limits, cost limits, and overlapping-file warnings.
5. Run the same documentation-only sandbox independently with Claude and Codex in separate workspaces.
6. Compare their verification evidence and plain-language receipts.
7. Enable manual provider selection only after both sandbox results pass review.
8. Consider `Auto` routing and scheduled routines only after repeated manual deliveries demonstrate reliable claims, verification, and reconciliation.

## Migration boundary

Contract v1 remains Cursor-only. Existing v1 Work Items and their hashes remain unchanged. A new v2 packet is issued only when the Work Item is in `Draft`, its source is reconciled, and Leon approves the resulting packet as `Ready`. No provider switch is performed by silently editing an existing v1 packet.

## Acceptance criteria for the design

- The approved work remains unchanged when the provider changes.
- Independent tickets can run concurrently without duplicate claims.
- Every attempt has a distinct, append-only Delivery Run.
- Claude and Codex can be added through thin adapters rather than separate workflows.
- A missing connector or failed canonical write is visible as `needs-reconciliation`.
- No provider can authorise, merge, deploy, or claim success without evidence.
- The user-facing experience is expressed as setup, planning, ticket creation, execution, review, status, and recovery—not implementation mechanics.
