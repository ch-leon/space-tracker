# Grok Portfolio Delivery System Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a controlled path from the approved delivery-system design to a proven Space Tracker pilot in which Leon authorizes a valid Notion ticket once and receives an independently verified production outcome and receipt.

**Architecture:** Six ordered plans separate read-only discovery, the Notion control plane, the portable repository contract, hosting and release engineering, Grok-to-Cursor orchestration, and optional executor research. Each plan has a hard exit gate. No later plan may compensate for a failed earlier gate.

**Tech Stack:** Notion, Grok Bot, Cursor Cloud Agents, GitHub, React 18, TypeScript, Vite, Vitest, Node.js, the selected hosting provider, and repository-local Markdown/JSON contracts.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

The unproven remit/allowlist wording in the immediately following dated status paragraph is the earlier bounded-handoff-only result. It is superseded for that narrow operational point by the 2026-09-08 supplemental live-settings proof; provider grants, account isolation, retention, secrets, product decisions and later enforcement remain open.

> **2026-09-08 reconciliation/status amendment — current canonical status:** Plan 1 baseline audit work is complete and its original verdict remains **CONDITIONAL** as a historical audit conclusion. The bounded pre-Plan-2 documentation-only handoff is **operational PASS only for narrow routing facts**, based on proof commits `b21fce64cbe8511c3377969b41dd0381cad76ca0` and `55bcc926419ca65a87b2d95a1866ae02935b07eb` plus draft PR [#26](https://github.com/ch-leon/space-tracker/pull/26). The proof identifies the historical Bot name `Space Tracker Delivery`, exact Space Tracker Notion source page `3a70870d-4c44-81ad-818d-f915d7c0f4ac`, repository `ch-leon/space-tracker`, base `leon/pp-delivery-system@fa0db6a07da7d64a4257000e14398933b9c8569f`, Cursor run `bc-4b7756b2-167a-4470-8b92-b079ce084e35`, and one documentation-only changed file. Provider grants, account isolation, unrelated-project exclusion, retained Bot remit, and explicit allowlist retention remain unproven beyond the recorded operational evidence, so **Checkpoint A remains incomplete**.
>
> Plan 2 Notion schema/control-plane implementation and verification are **PASS with dispatch disabled**: the kill switch is on, `PP-1` is Draft after the completed fail-safe rehearsal, there are zero Ready items, and there are zero Delivery Runs. The 2026-09-08 live rehearsal proves Leon-only Ready authorization and changed-Ready-ticket invalidation, but does not complete **Checkpoint B** or the program exit because the normal Delivery Run path is not proven and the retrospective record is not a normal dispatch.
>
> Reconciliation of the preceding historical handoff wording: the statement that retained Bot remit and explicit allowlist retention were unproven applied before the 2026-09-08 live settings review. Those settings now prove the operational remit and allowlists; provider grants, account isolation, retention, secrets, product decisions and later enforcement remain unresolved, so Checkpoint A remains incomplete.
>
> Plan 3 repository-core verification is **structural/offline PASS only**; autonomy remains **OFF**. This narrow result does not complete **Checkpoint C** or the program exit: live adapters/discovery and the other unchecked repository-contract items remain to be proven, alongside authenticated provenance, atomic merge/cancellation, hosting/deploy/smoke/rollback, routines, and three real deliveries.
>
> Plan 4 is the **next planned stage, not active or authorized**. Live hosting work cannot begin until the remaining preceding program gates are satisfied and Leon explicitly approves the provider, visibility, cost, repository permissions, and secrets. Plan 5 remains gated by Plan 4 and live enforcement. The canonical future Bot name is `Space Tracker Delivery Manager`; `Space Tracker Delivery` is historical/pre-rename until Plan 5 configuration. Remote publication is **MERGED** via [PR #29](https://github.com/ch-leon/space-tracker/pull/29) at `2026-09-08T00:45:44Z`; its head branch `leon/publish-portable-core` was `79ef96e896c2bb9be81db4736209c926e876265b`, and merge commit plus current `origin/main` are exactly `55f9406c196f1272adf6caa7a8616169d77ec4a8`. Post-merge [CI run 34174380504](https://github.com/ch-leon/space-tracker/actions/runs/34174380504) succeeded. Autonomy remains **OFF**. PR #28 remains closed/superseded after the same-SHA replacement required by the reserved `leon/pp-*` ticket prefix; it is not evidence of delivery failure. PR #26 remains separate draft/open handoff evidence.

### Current plan status

The rows below report bounded artifact results; a narrow PASS does not mark the corresponding program checkpoint complete.

| Current item | Status | Gate or boundary |
|---|---|---|
| Plan 1 — baseline audit and bounded pre-Plan-2 handoff | **Narrow PASS — audit deliverable and routing facts**; original audit verdict **CONDITIONAL** remains historical | **Checkpoint A incomplete:** live settings prove operational Bot remit/allowlists, but provider grants, account isolation, retention, secrets, product decisions and later enforcement remain open. |
| Plan 2 — Notion schema/control plane | **Narrow PASS — implementation/verification and readiness/invalidation rehearsal with dispatch disabled** | **Checkpoint B/program exit incomplete:** kill switch on; `PP-1` Draft after fail-safe reset; zero Ready items; zero Delivery Runs; normal Delivery Run path remains unproven. |
| Plan 3 — portable delivery core | **Narrow PASS — structural/offline verification only** | **Checkpoint C/program exit incomplete:** live adapters/discovery and other unchecked C items remain; autonomy **OFF** and authenticated operational authority is not proven. |
| Plan 4 — hosting and release engineering | **NEXT PLANNED STAGE — NOT ACTIVE/AUTHORIZED** | Cannot begin live hosting until remaining preceding program gates pass and Leon explicitly approves provider, visibility, cost, repository permissions, and secrets. |
| Plan 5 — Grok/Cursor automation | **GATED** | Requires Plan 4 and live enforcement; canonical future Bot name is `Space Tracker Delivery Manager`. |
| Plan 6 — executor adapter research | **GATED / later** | Research-only until separately approved; no production routing. |
| Remote publication | **MERGED — PR #29** | Merged at `2026-09-08T00:45:44Z`; head `79ef96e896c2bb9be81db4736209c926e876265b`; merge commit and current `origin/main` `55f9406c196f1272adf6caa7a8616169d77ec4a8`; post-merge CI run `34174380504` succeeded; autonomy **OFF**. PR #28 is closed/superseded and PR #26 remains separate draft/open handoff evidence. |

---

## Scope boundary

- Personal projects only. Code Heroes accounts, repositories, connectors, files, and sessions must not be accessed or reused for the pilot; their presence in the shared user environment is not itself a blocker.
- This index coordinates the detailed plans below; it does not authorize live mutations by itself.
- `Archive.zip` is unrelated user data. Every plan must leave it untracked and untouched.
- Existing `CLAUDE.md` and `.agent-loop/` files are preserved. New guidance must complement them.
- Leon's `Ready` transition is the product authorization. The system must still prove all deterministic, independent-review, CI, deployment, smoke, and receipt gates.

## Ordered plan set

The 2026-09-06 pre-Plan 2 handoff is a bounded documentation-only scope/delegation proof after the read-only audit. It is distinct from Plan 5's later delivery ladder, which includes merge and deployment and still requires Plans 1–4. The handoff must prove the exact source, repo, branch/base, native delegated run, and allowed documentation changes without starting the full ladder or changing Notion databases.

| Order | Plan | Result | Hard gate |
|---|---|---|---|
| 1 | [`2026-09-05-space-tracker-baseline-and-capability-audit.md`](2026-09-05-space-tracker-baseline-and-capability-audit.md) | Verified current-state audit and explicit go/no-go facts | No writes outside audit documents |
| 2 | [`2026-09-05-personal-portfolio-notion-control-plane.md`](2026-09-05-personal-portfolio-notion-control-plane.md) | Connected Notion project, document, ticket, and run databases | Schema and sample validation pass |
| 3 | [`2026-09-05-space-tracker-portable-delivery-core.md`](2026-09-05-space-tracker-portable-delivery-core.md) | Versioned work packet, validators, six focused skills, and policy mapping | Repository checks and contract tests pass |
| 4 | [`2026-09-05-space-tracker-hosting-release-engineering.md`](2026-09-05-space-tracker-hosting-release-engineering.md) | Approved hosting ADR followed by preview, production, smoke, and rollback proof | Leon approves any paid/new-cloud-resource choice before creation |
| 5 | [`2026-09-05-grok-cursor-ready-automation.md`](2026-09-05-grok-cursor-ready-automation.md) | Two focused Grok Bots, manual Grok-to-Cursor ladder, then Delivery Manager Ready-item routine | Each rung passes before the next begins |
| 6 | [`2026-09-05-claude-gpt-executor-adapter-research.md`](2026-09-05-claude-gpt-executor-adapter-research.md) | Evidence-based decisions for later Claude/GPT adapters | No production routing is enabled |

## Program checkpoints

### Checkpoint A — baseline known

- [x] Plan 1 baseline audit work is complete and records the actual remote default branch and commit graph.
- [x] Plan 1 records GitHub permissions, runner health, and current required-check behavior, including the historical enforcement and runner gaps; this is audit completion, not a claim that those controls now pass.
- [x] Plan 1 records the Grok and Cursor capabilities observed for Leon's accounts.
- [x] The bounded documentation-only handoff proves the exact Space Tracker Notion source page `3a70870d-4c44-81ad-818d-f915d7c0f4ac`, repository `ch-leon/space-tracker`, base `leon/pp-delivery-system@fa0db6a07da7d64a4257000e14398933b9c8569f`, Cursor run `bc-4b7756b2-167a-4470-8b92-b079ce084e35`, and one allowed documentation-only changed file. It is **PASS for bounded operational routing evidence**, without claiming provider grants, account isolation, or unrelated-project exclusion.
- [x] Retained Bot remit and explicit allowlist evidence are proven by the 2026-09-08 live settings reconciliation; this remains operational evidence only, not provider-grant or account-isolation proof.
- [ ] Product/account decisions remain unresolved where applicable, including live enforcement, runner health, hosting, dependency handling, and Notion scope/retention; the bounded handoff does not close these later gates.

### Checkpoint B — control plane trustworthy

- [x] Plan 2 creates no duplicate Personal Projects database within the scoped `Projects & Ideas` parent; global uniqueness is not claimed.
- [ ] The Space Tracker project relates to seeded Product Document, Work Item, and Delivery Run records. Product Document and Work Item relations are present; Delivery Runs has zero rows, so this item remains unchecked.
- [x] Only Leon can satisfy the documented Ready-authorization rule, as verified in the 2026-09-08 PP-1 rehearsal against the authenticated user identity.
- [x] A changed Ready ticket visibly invalidates its previous version in the 2026-09-08 rehearsal; the result was reset to Draft and no dispatch occurred.
- [x] Database and template verification is captured in `docs/operations/grok-portfolio/notion-control-plane-verification.md`, with the 2026-09-08 live audit reconciliation and its explicit limits.

### Checkpoint C — repository contract enforceable

- [x] Plan 3's valid fixtures pass and invalid fixtures fail for the intended reason, as shown by the structural contract-test evidence in the portable-core verification.
- [x] `AGENTS.md` points to, rather than duplicates, the repository's canonical policies.
- [x] Cursor can discover the project skills from `.agents/skills/`, confirmed by the 2026-09-08 read-only probe.
- [ ] Product Manager and Delivery Manager adapters reference the same versioned portable contract without duplicating it.
- [x] `npm run delivery:check` and the existing full check set pass on the current committed core evidence; the install audit's eight pre-existing advisories (two moderate, six high) are recorded and are not task regressions.

### Checkpoint D — release path reversible

- [ ] Plan 4's hosting ADR is approved before provider resources or secrets are created.
- [ ] Preview and production identify the exact deployed Git commit.
- [ ] A browser smoke journey produces machine-readable evidence.
- [ ] The rollback rehearsal restores and verifies the prior known-good version.

### Checkpoint E — automation proven

- [ ] Documentation-only, preview UI, production, and rollback-rehearsal tickets pass in order.
- [ ] The Product Manager can prepare Draft work but cannot authorize or dispatch it.
- [ ] The Delivery Manager can dispatch only Leon-authorized Ready work and cannot change product scope.
- [ ] Implementer and verifier are separate Cursor runs.
- [ ] Duplicate dispatch and changed-ticket rehearsals produce no duplicate PR or unauthorized delivery.
- [ ] Only after the manual path passes is the quiet Ready-item routine enabled.
- [ ] Three consecutive real deliveries meet every pilot exit criterion before another personal project is added.

## Final verification

From the repository root, run:

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git status --short
```

Expected:

- every command exits `0`;
- only deliberately created plan/audit artifacts are staged or modified;
- `Archive.zip` remains `?? Archive.zip` and is not staged;
- the final Notion Delivery Run matches the PR, merged commit, deployed version, smoke evidence, and rollback state.

## Stop conditions

Stop at the applicable active-step gate and mark that step blocked when any of these is true. The known merge/deployment failures remain gates on those later actions; they do not themselves prohibit the bounded documentation-only scope/delegation proof:

- a capability required for the active step cannot be verified (the conditional documentation-only handoff is the bounded proof step; Plan 2 stays held until it succeeds);
- the selected provider would create an unapproved charge or expose the app beyond the approved audience;
- the Bot accesses, reuses, writes to, or routes pilot work through unrelated Code Heroes data or credentials;
- GitHub cannot enforce the required checks before merge;
- the self-hosted runner would execute untrusted fork code;
- production cannot identify or restore a known-good version;
- Grok or Cursor cannot consume the immutable work packet without silently changing its authority boundaries.

### Exit gate

The rollout is complete only when Checkpoints A–E pass, the final command set is green, three consecutive Space Tracker deliveries meet the approved design's exit criteria, and the Claude/GPT work remains research-only unless separately approved.
