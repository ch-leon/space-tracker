# Grok Portfolio Delivery System — Design

**Status:** Approved design (2026-09-05)

**Operating amendment — 2026-09-06:** Leon's accepted-risk decision and user confirmation amend the pilot conditions below; they are not new account observations. The capability/Plan 1 verdict is **CONDITIONAL**. Plan 2 remains held until one safe documentation-only handoff proves the exact Notion source, repository/branch routing, and native Grok-to-Cursor delegation. This amendment does not authorize product-code edits, merging, deployment, secrets changes, or other irreversible actions; the complete delivery path below remains a future gated design.

**Bot-topology amendment — 2026-09-07:** Leon approved a two-Bot Space Tracker pilot. `Space Tracker Product Manager` owns product context, backlog preparation, and Draft ticket quality. The existing `Space Tracker Delivery` Bot becomes `Space Tracker Delivery Manager` and owns validation, locking, Cursor delegation, verification orchestration, bounded retries, and delivery receipts. Neither Bot may mark a Work Item `Ready`, implement product code, approve its own technical evidence, merge, or deploy. Fresh Cursor agents remain the implementer and independent verifier. This is role and context separation, not a security boundary; both Bots share Leon's Grok computer.

### 2026-09-07 premerge verification and environment-evidence clarification

This dated clarification preserves the approved `Ready` authorization and the
existing post-merge deployment/smoke goals while resolving their premerge
phase boundary. The overall independent-verifier verdict remains exactly
`PASS` or `FAIL`. Each acceptance-criterion verdict is exactly `PASS`,
`FAIL`, or `DEFERRED`; `DEFERRED` is permitted only for a `Live` criterion in
`Preview` or `Production` when its approved sequence requires post-merge
deployment. `Automated` and `Visual` criteria never defer, and a `Local` Live
criterion must execute locally and be `PASS` or `FAIL`.

The deferred Live result has this exact shape and no deployed URL or commit:

```json
{
  "verdict": "DEFERRED",
  "method": "Live",
  "evidenceUrl": null,
  "evidence": {
    "Live": {
      "phase": "post-merge",
      "result": "DEFERRED",
      "journey": "the approved post-merge live journey",
      "expected": "the approved observable outcome",
      "requiredEvidence": "deployed commit and smoke evidence",
      "receiptGate": "scripts/delivery/validate-receipt.mjs"
    }
  }
}
```

Before merge, `environmentEvidence` is exact and phase-aware: `Local` uses
`{"environment":"Local","deployment":"not-required","smoke":"not-required"}`;
`Preview` uses
`{"environment":"Preview","deployment":"post-merge-required","smoke":"post-merge-required","receiptGate":"scripts/delivery/validate-receipt.mjs"}`;
`Production` uses the same shape with `"environment":"Production"`.
The premerge Preview/Production object contains no fabricated URL or commit.
After merge, the Delivery Manager's receipt gate must convert every deferred
criterion to actual Live `PASS`, with the deployed commit and live smoke
evidence, before the Work Item can become `Done`. Thus verifier `PASS` means
merge-ready only when its non-deferred criteria and checks pass; it never
means deployed, smoke-tested, or `Done`.

The premerge verifier's required checks are exactly these five name/command
pairs, once each: `delivery:check` / `npm run delivery:check`, `typecheck` /
`npm run typecheck`, `lint` / `npm run lint`, `test` / `npm test`, and `build` /
`npm run build`. It derives one additional `rls-test` / `npm run test:rls`
only when committed scope matches `supabase/`, `migrations/`, or
case-insensitive `auth`/`rls`, or the packet explicitly requires RLS. Other
packet-specific checks belong to their AC evidence; other High-risk proof
belongs to AC evidence or `riskReview`, not invented required-check labels.

### 2026-09-06 operating decision and evidence classes

- **USER DECISION:** The repository is `ch-leon/space-tracker`. `leon/bak-family-goals-purchase-history` is an old feature branch and documentation import source only, never the repository identity or automation baseline. The clean setup branch is `leon/pp-delivery-system`, based on `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless the ticketing integration requires an exact generated name.
- **OBSERVED — local setup check, 2026-09-06:** Before importing the ten approved documentation artifacts, the setup worktree was clean and its HEAD and local `origin/main` both resolved to that SHA. This does not re-verify remote account, CI, hosting, or runtime capabilities.
- **USER-ACCEPTED OPERATIONAL CONSTRAINT:** All Grok Bots for this user share one computer. This is explicitly not a security/isolation boundary. Operational isolation comes from the Bot's explicit identity/remit, exact starting locations, allowlists, and instructions never to access or reuse unrelated projects.
- **Exact pilot starting locations:** the Space Tracker Notion page `3a70870d-4c44-81ad-818d-f915d7c0f4ac` ([Space Tracker](https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac)) and `ch-leon/space-tracker` on the declared setup or ticket branch and immutable base commit. Code Heroes work is out of scope. Its presence in the shared user environment is not itself a blocker; stop if the Bot accesses, reuses, writes to, or routes pilot work through unrelated Code Heroes data or credentials.
- **USER-CONFIRMED:** Leon confirms Grok has Notion and Git access. Exact page/repository scope and native Grok-to-Cursor delegation remain **UNKNOWN** until one safe documentation-only handoff is observed. The proof must retain the source page identity, Bot identity/remit and allowlist, selected repository/base/working branch, delegated Cursor run identity, and documentation-only changed-file evidence. No unrelated project source or credential may be used.
- **UNCHANGED DATED AUDIT EVIDENCE:** Unprotected `main`, disabled GitHub Auto-merge, missing required-check/verifier enforcement, the runner failure, unverified secret scope/retention requirements, and missing GitHub-observable hosting/version/rollback evidence remain as reported. Accepted shared-computer risk does not upgrade any of these findings.

**Pilot project:** Space Tracker

**Scope:** Personal projects only; Code Heroes is explicitly excluded

**Primary outcome:** Leon can approve product intent by moving a well-formed Notion item to `Ready`; the system then implements, independently verifies, merges, deploys, smoke-tests, and records the result without requiring Leon to review code.

## 1. Decisions

The design is based on these approved decisions:

1. Build a portfolio-ready system and pilot it with Space Tracker.
2. Use split authority:
   - Notion is authoritative for portfolio direction, product specifications, decisions, and delivery tickets.
   - Git is authoritative for code, architecture decisions, technical plans, tests, workflows, and delivery automation.
3. Grok Bot is the portfolio manager and coordinator.
4. Cursor Cloud Agents are the first automated code executor.
5. Claude and GPT are future executors behind the same delivery contract; they are not launch dependencies.
6. Leon alone authorizes delivery by moving a ticket to `Ready`.
7. `Ready` authorizes the complete automated path: implementation, independent verification, merge, deployment, live smoke testing, and delivery receipt.
8. Leon is not a code reviewer. Trust comes from objective acceptance criteria, independent verification, deterministic checks, evidence, and rollback.
9. Existing `CLAUDE.md` and `.agent-loop/` workflows must be preserved and complemented, not silently replaced.

## 2. Goals and non-goals

### Goals

- Give Leon one portfolio view across personal projects.
- Make project specifications, plans, decisions, tickets, status, and evidence accessible to Grok and approved execution agents.
- Turn a `Ready` ticket into a reproducible, auditable delivery.
- Allow executor choice to change without changing the ticket or quality bar.
- Detect stale inputs, duplicate dispatch, incomplete acceptance criteria, failed verification, and failed deployments.
- Keep quiet when no work is actionable and ask Leon only for product decisions or blocked external prerequisites.
- Produce receipts that let a non-developer verify the delivered outcome without reading code.

### Non-goals for the pilot

- Code Heroes projects, data, accounts, repositories, or workflows.
- Automated Claude or GPT execution.
- A custom orchestration service, job queue, or policy engine.
- Multiple simultaneous Space Tracker deliveries.
- Separate Notion databases for releases, sprints, teams, or an agent catalog.
- Replacing Git history, GitHub checks, `CLAUDE.md`, or `.agent-loop/` with Notion or Grok memory.
- Making the Supabase backend operational as part of the delivery-system setup. Supabase remains product work delivered through the system later.

## 3. Source-of-truth boundaries

| Information | Canonical source | Other surfaces |
|---|---|---|
| Portfolio priorities and project status | Notion | Grok may summarize with links |
| Product roadmap, product spec, user-visible outcome | Notion Product Documents | Repo docs may link to the canonical page |
| Product decisions | Notion Product Documents | Technical consequences may be recorded in an ADR |
| Delivery tickets and acceptance criteria | Notion Work Items | Work packets snapshot the approved version |
| Technical design and implementation plan | Git | Ticket links to exact path and commit |
| Architecture decisions | Git `docs/adr/` | Notion may hold a short linked summary |
| Code and tests | Git | Never copied into Notion as canonical text |
| PR and CI state | GitHub | Notion receipt links to the authoritative run |
| Delivery evidence | GitHub/artifact storage plus append-only Notion Delivery Run | Ticket shows the final summary |
| Bot memory and cloud-computer files | Non-canonical working state | May cache handoffs, never replace Notion or Git |

### Conflict rule

Grok must not silently resolve a conflict by copying one source over another. If a ticket contradicts a newer product decision, technical plan, base commit, or deployment state, Grok must:

1. stop dispatch;
2. set the Work Item to `Blocked` or `Needs input` as appropriate;
3. link both conflicting sources;
4. state the smallest decision required from Leon.

For new or materially revised product documents, Notion is canonical. Existing product documents already committed to Git remain canonical at their current path until an explicit migration item is approved; a Notion catalog record links to them during that transition. Historical documents are never rewritten merely to make the hierarchy uniform.

## 4. System architecture

Visual companion: [Space Tracker AI delivery system](../../operations/grok-portfolio/space-tracker-delivery-system.png) ([editable Excalidraw source](../../operations/grok-portfolio/space-tracker-delivery-system.excalidraw)).

```text
Leon
  |
  | shares an idea, objective, or decision
  v
Space Tracker Product Manager
  |-- maintains product context and backlog hygiene
  |-- turns ideas into Draft work packets
  `-- proposes measurable acceptance criteria
  |
  v
Notion control plane
  |-- Personal Projects
  |-- Product Documents
  |-- Work Items
  `-- Delivery Runs
  |
Leon reviews and changes a valid ticket to Ready
  |
  v
Space Tracker Delivery Manager
  |-- validates readiness and staleness
  |-- snapshots the delivery contract
  |-- creates a dispatch lock and Delivery Run
  `-- delegates to Cursor Cloud Agent
          |
          v
     isolated branch / PR
          |
          v
     fresh independent verifier
          |
          v
     GitHub required checks -> merge -> deploy
          |
          v
     live smoke test -> receipt or rollback
          |
          `--------------------------> Notion
```

### Components

#### Notion control plane

Notion holds product intent and delivery status. It is not an execution filesystem and does not contain canonical copies of technical plans or code.

#### Space Tracker Product Manager

The Product Manager owns the quality of intent before authorization:

- maintain current product context, objectives, decisions, and backlog hygiene;
- turn Leon's rough ideas and conversations into `Inbox` or `Draft` items;
- propose specifications, dependencies, measurable acceptance criteria, non-goals, risks, and verification methods;
- surface conflicts and decisions that require Leon;
- prepare concise portfolio and project updates linked to authoritative sources.

The Product Manager may create or refine `Inbox`, `Draft`, and `Needs input` items. It must not mark an item `Ready`, create a Delivery Run, dispatch an executor, edit product code, merge, or deploy.

#### Space Tracker Delivery Manager

The Delivery Manager owns the operational path after Leon authorizes a ticket:

- inspect only `Ready`, unblocked Space Tracker work;
- validate authorization, ticket version, source freshness, risk, environment, rollback policy, and budget;
- atomically claim the approved packet and prevent duplicate active dispatches;
- snapshot the immutable work packet and create the append-only Delivery Run;
- delegate implementation and independent verification to separate Cursor agents;
- enforce attempt, time, and cost limits;
- reconcile evidence and write the non-technical receipt;
- report completion, failure, or a required decision.

The Delivery Manager must not change product scope, weaken acceptance criteria, mark an item `Ready`, implement product code, accept its own unsupported claim as evidence, merge, or deploy.

The two Bots have distinct roles, conversations, and enabled adapters, but Grok Bots for one user share a persistent computer, files, browser sessions, and logins. Bot names are not a security boundary. Each description must contain the exact Space Tracker Notion and Git starting locations, explicit source/action allowlists, and the instruction never to access or reuse unrelated projects, including Code Heroes. Notion and Git remain the handoff record; Bot memory and chat are not canonical project state.

#### Cursor executor

Cursor receives one immutable work packet and works in an isolated branch or Cloud Agent environment. The implementer follows the repository workflow, writes red-first tests where applicable, runs the complete required check set, and opens a PR.

#### Independent verifier

The verifier must be a fresh agent/context that did not implement the change. It receives the approved ticket snapshot, the technical plan, and the proposed diff. It returns a strict PASS or FAIL with evidence. It does not silently fix its own findings.

#### GitHub CI/CD

GitHub is the merge and deployment enforcement point. Required checks and the independent-verifier verdict must pass before auto-merge. Deployment starts from the merged commit, and the deployed commit/version is captured in the receipt.

## 5. Notion data model

### 5.1 Personal Projects

Extend the existing `Active Projects` database rather than creating a competing portfolio.

| Property | Type | Purpose |
|---|---|---|
| Name | Title | Project name |
| Status | Status/select | Building, Maintained, Paused, Shipped, Archived |
| Current objective | Rich text | One current outcome, not a general description |
| Health | Select | On track, Attention, Blocked, Unknown |
| Repository | URL | Canonical repository URL |
| Default branch | Rich text | Delivery base branch after reconciliation |
| Production URL | URL | Live smoke-test target |
| Preview URL | URL | Pre-production target when supported |
| Deployment target | Select/rich text | Hosting provider and environment |
| Coordinator | Rich text | Owning Grok Bot name |
| Kill switch | Checkbox | Prevents all new dispatch for the project |
| Last verified | Date | Last successful source reconciliation |
| Work Items | Relation | Related delivery work |
| Product Documents | Relation | Related product knowledge |
| Delivery Runs | Rollup/relation | Recent execution history |

Existing `Backend`, `Platform`, `Tech`, `Type`, and `Tagline` properties can remain. A filesystem path may be retained as local context, but the GitHub URL is the portable repository identifier.

### 5.2 Product Documents

Product Documents hold product-level knowledge. Technical implementation content stays in Git.

| Property | Type | Purpose |
|---|---|---|
| Title | Title | Document title |
| Project | Relation | Owning project |
| Document type | Select | Roadmap, Product spec, Decision, Research, Brief |
| State | Status/select | Draft, In review, Approved, Superseded, Archived |
| Version | Rich text/number | Human-readable version |
| Supersedes | Relation | Previous document when applicable |
| Approved date | Date | Approval record |
| Related Work Items | Relation | Work governed or informed by the document |
| Canonical location | Select | Notion or Git |
| Canonical link | URL | Required when the authoritative content is in Git |
| Last reconciled | Date | Last source check |

### 5.3 Work Items

Work Items are the canonical delivery tickets.

| Property | Type | Purpose |
|---|---|---|
| Title | Title | Observable outcome, not an implementation activity |
| Ticket ID | Unique ID | Stable identifier, using a personal-project prefix |
| Project | Relation | Required owning project |
| Type | Select | Epic, Feature, Bug, Chore, Research |
| Status | Status | Lifecycle state below |
| Parent | Self relation | Epic/parent relationship |
| Dependencies | Self relation | Items that must complete first |
| Blocks | Rollup/relation | Reverse dependency view |
| Priority | Select | Critical, High, Medium, Low |
| Risk | Select | Low, Medium, High |
| Target milestone | Rich text/select | Lightweight grouping until releases justify a database |
| Owner | Person/rich text | Product owner |
| Due date | Date | Optional commitment |
| Source | URL/relation | Request, research, or decision that created the item |
| AC readiness | Formula/select | Missing, Invalid, Valid |
| Executor | Select | Auto, Cursor, Claude, GPT, Manual; only Auto/Cursor enabled in pilot |
| Environment | Select | Local, Preview, Production |
| Technical plan | URL | Exact GitHub/path reference |
| Base branch | Rich text | Expected delivery base |
| Retry limit | Number | Maximum implement/verify attempts; default 2 |
| Cost limit | Number/rich text | Optional task budget |
| Ready authorized by | Person | Must identify Leon |
| Ready authorized at | Date | Approval timestamp |
| Ticket version | Rich text | Hash of approved ticket body and delivery fields |
| Base commit | Rich text | SHA captured at dispatch |
| Active dispatch ID | Rich text | Idempotency/lease key |
| Active Run | Relation | Current Delivery Run |
| Pull request | URL | Current/final PR |
| Deployed version | Rich text | Released commit/version |
| Production evidence | URL | Live result or receipt |

#### Ticket body template

Every delivery ticket page uses these sections:

1. **Outcome** — the user-visible or operational result.
2. **Context** — why the result matters and relevant sources.
3. **User story** — optional when the outcome is already clearer.
4. **In scope** — explicit boundaries.
5. **Out of scope** — nearby work that must not be inferred.
6. **Acceptance criteria** — numbered `AC-1` through `AC-n`.
7. **Verification plan** — a method and expected evidence for every AC.
8. **Risks and constraints** — data, security, migration, cost, UX, or availability concerns.
9. **Technical references** — exact Git links/paths, never stale pasted copies.
10. **Delivery receipt** — written by Grok after the terminal outcome.

An acceptance criterion must state an observable result and one of these methods:

- `Automated`: test, typecheck, lint, build, schema validation, or other deterministic command.
- `Visual`: screenshot/video plus an explicit comparison or measurable UI condition.
- `Live`: post-deployment request or browser journey against the deployed version.

Criteria such as “looks good,” “works properly,” or “is production-ready” are invalid without a measurable definition. Grok moves such a ticket to `Needs input` and proposes a rewrite.

### 5.4 Delivery Runs

Delivery Runs are append-only. A retry creates a new Run instead of rewriting prior evidence.

| Property | Type | Purpose |
|---|---|---|
| Run ID | Unique ID | Stable execution identifier |
| Work Item | Relation | Owning ticket |
| Project | Relation/rollup | Owning project |
| Attempt | Number | Attempt number |
| Status | Status | Queued, Implementing, Verifying, Deploying, Passed, Failed, Rolled back, Cancelled |
| Executor | Select | Cursor initially |
| Implementer | Rich text | Agent/run identity |
| Verifier | Rich text | Independent agent/run identity |
| Ticket version | Rich text | Approved snapshot hash |
| Base commit | Rich text | Starting SHA |
| Head commit | Rich text | Produced SHA |
| Branch | Rich text | Isolated working branch |
| Pull request | URL | PR link |
| CI evidence | URL | Required-check run |
| Verifier verdict | Select | PASS or FAIL |
| Verifier evidence | URL/files | Review and AC evidence |
| Deployment | URL | Deployment run |
| Deployed version | Rich text | Actual live version |
| Smoke evidence | URL/files | Live verification evidence |
| Rollback version | Rich text | Restored version if rollback occurs |
| Failure class | Select | Input, implementation, verification, CI, deployment, smoke, integration, budget |
| Failure summary | Rich text | Exact actionable cause |
| Started at / Finished at | Date | Duration and audit |

## 6. Work Item lifecycle

```text
Inbox -> Draft -> Needs input -> Ready -> In progress -> Verifying -> Deploying -> Done
                    ^                      |             |            |
                    |                      `-------------+------------+-> Blocked
                    |
                 resolved
```

- `Inbox`: captured but not shaped.
- `Draft`: Grok is refining intent and ACs.
- `Needs input`: one or more product decisions or prerequisites are missing.
- `Ready`: Leon has authorized the approved snapshot.
- `In progress`: a dispatch lock and active Delivery Run exist.
- `Verifying`: implementation has produced a PR and independent verification is active.
- `Deploying`: merge gates passed and CI/CD is publishing the merged commit.
- `Done`: live smoke testing passed and the receipt is complete.
- `Blocked`: progress stopped with a specific cause and required next action.
- `Cancelled`: Leon no longer wants the item delivered.

### Ready invariants

Before dispatch, all of these must be true:

- Project is active and its kill switch is off.
- Leon is recorded as the Ready authorizer.
- Outcome, in-scope, and out-of-scope statements are unambiguous.
- Every AC has a verification method and expected evidence.
- All dependencies are Done.
- No related decision is Draft, In review, or contradicted by the ticket.
- Risk, environment, retry limit, and rollback policy are declared.
- Repository, default branch, and required technical references resolve.
- No active dispatch exists for the Work Item.
- No other Space Tracker delivery is active during the pilot.

If an approved ticket changes after authorization, the calculated ticket version changes. The Delivery Manager must clear the previous readiness validation and return the item to `Draft`; Leon re-authorizes the new version.

## 7. Portable delivery contract

The workflow core is stored in Git and referenced by thin platform adapters.

Proposed repository shape:

```text
AGENTS.md
.agents/
  skills/
    packet-authoring/
      SKILL.md
      references/
        work-packet.md
        evidence-contract.md
    claim-and-dispatch/
      SKILL.md
    isolated-execution/
      SKILL.md
    verify-and-review/
      SKILL.md
    bounded-retry-and-debug/
      SKILL.md
    delivery-run/
      SKILL.md
scripts/
  delivery/
    validate-ticket.*
    verify-receipt.*
    smoke-test.*
    rollback.*
```

`AGENTS.md` contains the platform-neutral project contract and explicitly points to the canonical PRD, glossary, ADRs, checks, risk policy, and done criteria. It complements `CLAUDE.md`; Claude-specific behavior and history remain in `CLAUDE.md` and `.claude/`.

Project skills contain the reusable delivery procedures. Deterministic helpers validate inputs and receipts so a different model cannot relax a gate by interpretation.

The minimum portable catalogue is:

1. **`packet-authoring`** — produce a complete, versionable work packet with stable acceptance-criterion and non-goal identifiers, verification methods, risk, scope, dependencies, and required evidence.
2. **`claim-and-dispatch`** — enforce Leon's `Ready` gate, the kill switch, source freshness, budget, and an atomic `packet ID + packet hash` claim before creating a unique run ID.
3. **`isolated-execution`** — define the platform-neutral base-SHA, branch/workspace, scoped-change, test, commit, and PR contract.
4. **`verify-and-review`** — require a fresh verifier, the exact reviewed commit SHA, objective evidence for every acceptance criterion, required checks, and a strict PASS or FAIL.
5. **`bounded-retry-and-debug`** — reproduce and diagnose failures, preserve previous attempts, cap time/cost/retries, and escalate ambiguity or repeated failure to Leon.
6. **`delivery-run`** — append one immutable record per attempt with packet version, executor, branch, commits, PR, checks, evidence, cost, retry count, and terminal result.

The catalogue adapts control-flow ideas from Finn-loop, Superpowers, Compound Engineering, and Matt Pocock's skills. Project-owned text and code will be written for this workflow rather than copied wholesale. Any later direct reuse must be recorded with its source and licence notice.

### Platform adapters

- **Product Manager adapter:** a thin saved Grok skill that opens the registered Space Tracker Notion and Git sources and applies `packet-authoring`. It may prepare Draft work but cannot authorize or dispatch it.
- **Delivery Manager adapter:** a thin saved Grok skill that reads the current repository contract, applies `claim-and-dispatch`, creates Delivery Runs, delegates to Cursor, enforces `bounded-retry-and-debug`, and publishes via `delivery-run`. It is not a second canonical workflow.
- **Cursor adapter:** Cursor discovers the versioned `.agents/skills/` package and `AGENTS.md` in the repository.
- **Claude adapter (later):** preserves `CLAUDE.md`, adds only the minimum skill/command wrapper necessary to consume the same work packet and evidence schema.
- **GPT adapter (later):** uses the relevant Codex, ChatGPT Work, CLI, or API execution surface only after a separate capability and credential review.

## 8. Delivery sequence

1. **Authorize:** Leon changes a validated Work Item to `Ready`.
2. **Detect:** during the pilot, Leon may ask Grok to deliver the item immediately. A low-frequency, silent Ready-item routine is enabled only after the manual path is reliable.
3. **Validate:** the Delivery Manager applies every Ready invariant and source-staleness check without changing scope or acceptance criteria.
4. **Lock:** the Delivery Manager atomically claims the approved packet version, creates an idempotent dispatch ID, writes a queued Delivery Run, and changes the item to `In progress`.
5. **Snapshot:** the Delivery Manager records the ticket version, base commit, linked product-document versions, workflow-contract version, risk, environment, and rollback policy.
6. **Dispatch:** the Delivery Manager starts one Cursor Cloud Agent with the immutable work packet.
7. **Implement:** Cursor creates an isolated branch, proves tests red before the behavioral change when applicable, implements the smallest scoped change, runs required checks, and opens a PR.
8. **Verify:** a fresh Cursor agent checks the diff, reruns the ticket's verification plan, and writes a PASS/FAIL report mapped to every AC.
9. **Remediate:** on FAIL, the Delivery Manager returns the report to the implementer and creates a new Delivery Run attempt within the approved limits. The original report remains immutable.
10. **Merge:** after required CI and independent verification pass, GitHub auto-merges the PR.
11. **Deploy:** CI/CD deploys the merged commit to the declared environment.
12. **Smoke test:** a fresh live check verifies the changed outcome against the deployed URL and confirms the reported version/commit.
13. **Close:** on PASS, the Delivery Manager completes the Delivery Run and Work Item, and writes the non-technical receipt.
14. **Roll back:** on live failure, automation rolls back where supported, verifies the restored version, records both versions, and marks the ticket `Blocked`.

## 9. Evidence and the non-developer receipt

Leon should be able to judge the outcome without reading a diff. The receipt contains:

- what changed in product language;
- the exact acceptance-criteria table with PASS/FAIL and evidence per AC;
- before/after screenshots or video for visual changes;
- the live URL and steps exercised;
- PR, merged commit, deployed version, and deployment run;
- automated-check results;
- independent-verifier identity and verdict;
- known limitations and explicitly deferred work;
- rollback status and undo path.

The item cannot become `Done` if a receipt field required by its risk/environment is missing.

## 10. Failure handling

### Input or intent failure

Do not dispatch. Move to `Needs input` and ask one focused question. Do not make a product decision merely to keep automation moving.

### Stale source or changed ticket

Invalidate the Ready snapshot, remove the unused dispatch lock, return to `Draft`, and describe the changed source.

### Duplicate dispatch

The active dispatch ID and one-active-project-run rule make repeated routine runs idempotent. A second trigger links to the existing run and exits without spawning an agent.

### Implementation or verification failure

Retry only with the verifier's concrete evidence and within the ticket's retry limit. Each attempt receives a new Delivery Run. On exhaustion, set `Blocked`.

### CI unavailable

Do not substitute local success for authoritative CI. Mark `Blocked` with the exact infrastructure failure and preserve the PR.

### Deployment failure

Do not mark Done. Record the failed deployment and verify whether the previous production version remains active. Roll back if the platform partially published the new version.

### Smoke-test failure

Roll back automatically where configured, verify the restored version, mark `Blocked`, and retain the failed production evidence.

### Cost or usage exhaustion

Stop before exceeding the ticket limit, release resources that are safe to release, preserve partial work, and mark `Blocked` with the next recoverable step.

### Kill switch

The project-level kill switch prevents new dispatch immediately. Existing runs stop at their next safe boundary unless continuing is required to restore a known-good production state.

## 11. Security and access

- Use least-privilege grants where available and enforce an operational allowlist for the personal Notion portfolio and `ch-leon/space-tracker`; broader shared-environment visibility alone is not a blocker.
- Do not sign the shared Grok computer into Code Heroes systems for this pilot.
- Treat every Grok Bot belonging to the same user as capable of reaching the shared computer's files and sessions.
- Stop if the Bot accesses, reuses, writes to, or routes pilot work through unrelated Code Heroes data or credentials.
- Keep secrets out of prompts, tickets, repositories, receipts, screenshots, and run logs.
- Use platform secret stores and environment-scoped credentials.
- Do not allow untrusted fork PRs to run on Leon's self-hosted runner.
- Require RLS tests for future Supabase schema changes as already specified by Space Tracker.
- Record the executor, verifier, source commit, and deployment version for every run.

## 12. Space Tracker current-state constraints

The following are historical design-time observations from 2026-09-05, preserved for audit context. The 2026-09-06 clean setup baseline above supersedes their branch/base instructions:

- the checked-out branch is `leon/bak-family-goals-purchase-history` at `9354fbd`;
- local `main` is behind `origin/main` by three commits;
- an unrelated `Archive.zip` is untracked and must be preserved;
- GitHub CI runs typecheck, lint, Vitest, and build on a self-hosted macOS runner;
- `.agent-loop/` already defines risk, checks, independent review, auto-merge, and append-only receipts;
- the current policy treats deployment and cloud-resource creation as human-gated outward actions, so the approved `Ready` authorization must be mapped explicitly rather than bypassed silently;
- there is no deployment workflow or confirmed production host;
- the Notion Space Tracker page was last updated on 2026-07-24 and is stale relative to the repository;
- no `AGENTS.md`, project `.agents/skills/`, or Cursor-specific project setup exists yet;
- the application still uses the localStorage persistence seam and has no live Supabase adapter.

These Git observations were made from the local checkout on 2026-09-05 without refreshing the remote. The clean setup now uses `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`; the old feature branch is not an automation baseline. Preserve existing branches and unrelated data. Other dated constraints remain findings, not newly verified facts.

## 13. Pilot rollout

### Phase 0 — Reconcile the baseline

- Use the clean setup branch `leon/pp-delivery-system` from the evidenced `origin/main` baseline; import only the ten approved documentation artifacts from the old feature branch, with no commit or product-code import.
- Before Plan 2/Phase 1, observe one safe documentation-only handoff proving the exact Space Tracker Notion source and `ch-leon/space-tracker` repo/branch routing through native Grok-to-Cursor delegation. Keep later delivery/merge/deployment work held.
- Preserve `Archive.zip` and unrelated worktrees/branches.
- Verify the self-hosted runner, branch protections, required checks, auto-merge capability, and repository access.
- Select hosting that supports preview deployments, production deployments, observable versions, and deterministic rollback.
- Define a small live smoke journey for the existing PWA.

### Phase 1 — Build the Notion control plane

- Extend the existing personal Projects database.
- Create Product Documents, Work Items, and Delivery Runs with relations, views, and templates.
- Add the Ready authorization fields and readiness views.
- Reconcile the Space Tracker page with current source links while preserving useful historical content.
- Seed only the minimum pilot records.

### Phase 2 — Install the portable core

- Add complementary `AGENTS.md` guidance.
- Add the six project-level portable skills and deterministic validators.
- Map `.agent-loop/` risk, checks, review, done criteria, and receipts into the common contract.
- Add deployment, smoke, rollback, and receipt validation only after the hosting target is selected.

### Phase 3 — Prove Grok to Cursor

- Verify eligible Grok/Cursor plans, current privacy settings, GitHub access, Notion access, Cloud Agent delegation, and approval behavior.
- Reconfigure the existing `Space Tracker Delivery` Bot as `Space Tracker Delivery Manager` with the narrow Delivery Manager adapter.
- Create `Space Tracker Product Manager` with the narrow Product Manager adapter.
- Enable only the skills each Bot needs for its role.
- Generate a work packet from a non-Ready ticket without writing code.
- Compare the packet with the authoritative Notion and Git sources.

### Phase 4 — Safe delivery ladder

1. Documentation-only ticket: dispatch, PR, CI, independent verification, merge, and receipt.
2. Low-risk UI ticket: deploy to preview and verify visual evidence.
3. Production ticket: deploy and perform the live smoke test.
4. Controlled rollback rehearsal: use a safe, reversible test condition to prove failure detection and restoration without harming real data.

Each rung must pass before the next begins.

### Phase 5 — Enable Ready automation

- Start with on-demand delivery after Leon marks a ticket Ready.
- After the manual trigger is reliable, add a low-frequency Grok routine that scans only Ready, unblocked items and stays silent when none exist.
- Keep one active delivery per project.
- Consider parallel delivery only after three consecutive clean end-to-end Space Tracker deliveries and an explicit design update.

## 14. Pilot exit criteria

The pilot succeeds when all of these are demonstrated:

1. A ticket authorized by Leon reaches production without Leon reviewing code.
2. Every AC has independent evidence tied to the approved ticket version.
3. Implementer and verifier are distinct runs/contexts.
4. The merge occurs only after required CI and verifier PASS.
5. The live smoke test verifies the deployed commit/version.
6. A failure blocks or rolls back without being reported as Done.
7. Duplicate triggers do not create duplicate agents or PRs.
8. A changed Ready ticket invalidates its authorization.
9. The Notion receipt matches GitHub and deployment state.
10. The project kill switch prevents new dispatch.
11. Three consecutive real Space Tracker deliveries complete with no missing receipts or manual code intervention.

## 15. Follow-up research tasks

These are separate, bounded tasks rather than assumptions embedded in implementation:

1. **Grok/Cursor capability and account audit:** verify current plan eligibility, privacy settings, native Cloud Agent delegation, GitHub access, Notion access, approval behavior, and routine limits.
2. **Space Tracker hosting and rollback selection:** compare viable deployment targets against preview, production, version visibility, PWA support, secrets, cost, and rollback requirements.
3. **Claude executor adapter:** identify the supported execution surface and prove the common work packet and receipt against a sandbox ticket.
4. **GPT executor adapter:** identify whether Codex, ChatGPT Work, CLI, or API is the appropriate executor, then prove the same contract.
5. **Portfolio expansion:** after the Space Tracker exit criteria pass, reconcile and onboard the next personal project through its own project-specific design and access review.

## 16. Implementation boundary

This document approves the design, not live setup. Writing the implementation plan is the next step. Until that plan is reviewed, do not:

- create or modify Notion databases;
- create Grok Bots, skills, routines, or connectors;
- change Cursor, GitHub, hosting, Supabase, or privacy settings;
- modify `CLAUDE.md`, `.agent-loop/`, branch protections, auto-merge, or CI/CD;
- reconcile or merge branches;
- deploy Space Tracker.

## 17. Official capability references

- Grok Bot overview and shared-computer model: <https://docs.x.ai/grok-bot/overview>
- Grok Bot skills and routines: <https://docs.x.ai/grok-bot/skills-routines-and-automations>
- Grok Bot and Cursor Cloud Agent delegation architecture: <https://docs.x.ai/grok-bot/teams-and-enterprises>
- Cursor Agent Skills and project skill locations: <https://prod.cursor.com/docs/skills>
- Cursor Cloud Agents: <https://prod.cursor.com/help/ai-features/background-agents>
