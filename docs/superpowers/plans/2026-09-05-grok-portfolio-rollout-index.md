# Grok Portfolio Delivery System Rollout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish a controlled path from the approved delivery-system design to a proven Space Tracker pilot in which Leon authorizes a valid Notion ticket once and receives an independently verified production outcome and receipt.

**Architecture:** Six ordered plans separate read-only discovery, the Notion control plane, the portable repository contract, hosting and release engineering, Grok-to-Cursor orchestration, and optional executor research. Each plan has a hard exit gate. No later plan may compensate for a failed earlier gate.

**Tech Stack:** Notion, Grok Bot, Cursor Cloud Agents, GitHub, React 18, TypeScript, Vite, Vitest, Node.js, the selected hosting provider, and repository-local Markdown/JSON contracts.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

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

- [ ] Plan 1 reports the actual remote default branch and commit graph.
- [ ] Plan 1 confirms GitHub permissions, runner health, and current required-check behavior.
- [ ] Plan 1 confirms Grok and Cursor capabilities available to Leon's accounts.
- [ ] Plan 1 records the exact Space Tracker Notion/repo starting locations, Bot identity/remit and allowlists; one safe documentation-only handoff proves native Grok-to-Cursor delegation and correct repo/branch routing with no Code Heroes access or reuse. Plan 2 stays held until this proof succeeds.
- [ ] Leon accepts or corrects any product/account decision recorded as unresolved.

### Checkpoint B — control plane trustworthy

- [ ] Plan 2 creates no duplicate Personal Projects database.
- [ ] The Space Tracker project relates to seeded Product Document, Work Item, and Delivery Run records.
- [ ] Only Leon can satisfy the documented Ready-authorization rule.
- [ ] A changed Ready ticket visibly invalidates its previous version in the rehearsal.
- [ ] Database and template verification is captured in `docs/operations/grok-portfolio/notion-control-plane-verification.md`.

### Checkpoint C — repository contract enforceable

- [ ] Plan 3's valid fixtures pass and invalid fixtures fail for the intended reason.
- [ ] `AGENTS.md` points to, rather than duplicates, the repository's canonical policies.
- [ ] Cursor can discover the project skills from `.agents/skills/`.
- [ ] Product Manager and Delivery Manager adapters reference the same versioned portable contract without duplicating it.
- [ ] `npm run delivery:check` and the existing full check set pass.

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
