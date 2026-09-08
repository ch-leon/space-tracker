# Claude and GPT Executor Adapter Research Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Determine whether Claude and GPT can consume the same Space Tracker work packet and evidence contract safely and economically, without enabling either provider in production.

**Architecture:** Two independent, official-source capability audits feed one normalized comparison. Each candidate is tested only against a sandbox copy of the valid documentation-only packet. The research distinguishes an execution surface from a model name and produces a provider-specific thin-adapter recommendation or a documented no-go.

**Tech Stack:** Official Anthropic and OpenAI documentation, Claude Code/approved Anthropic surface, Codex/ChatGPT Work/OpenAI API candidates, repository `AGENTS.md`, existing `CLAUDE.md`, `.agents/skills/`, JSON validators, isolated throwaway branches/worktrees.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

---

## Research boundary

- Begin only after the Grok-to-Cursor pilot passes; Cursor remains the sole enabled executor.
- Use official product documentation and observed account surfaces for mutable capability, privacy, and pricing facts.
- Do not buy credits, upgrade plans, create API keys, widen connector access, enable Grok routing, merge a sandbox PR, deploy, or change Notion executor options.
- Do not claim that Claude-only commands work in Codex or that Codex skills work unchanged in Claude.
- Do not rewrite or replace `CLAUDE.md`.

### Task 1: Create a shared evaluation rubric

**Files:**
- Create: `docs/research/executors/adapter-evaluation-rubric.md`

- [ ] **Step 1: Define required capabilities**

Create a scored table with these dimensions:

- accepts immutable JSON work packet;
- reads repository `AGENTS.md` and/or a documented adapter;
- respects existing `CLAUDE.md` where applicable;
- starts from exact repository/base commit;
- isolated branch/worktree execution;
- can run shell commands and existing tests;
- can open/update a GitHub PR;
- returns stable run identity/link;
- supports a separate fresh verifier context;
- can emit the verification and receipt JSON contracts;
- secret/connector scope;
- unattended execution limits and approval behavior;
- token/usage controls and cost observability;
- retry/idempotency support;
- suitability for Grok delegation or another explicit dispatch path.

Use scores `PASS`, `PARTIAL`, `FAIL`, `UNKNOWN`, with direct evidence and access date for every row. `UNKNOWN` cannot qualify for production.

- [ ] **Step 2: Define the sandbox proof**

Copy the documentation-only fixture to a temporary worktree created from the audited base commit. The sandbox task may create one documentation file and local evidence but must not push, open a PR, merge, deploy, or write Notion.

Passing proof:

1. validator accepts the unchanged packet;
2. executor creates only the scoped file in isolation;
3. required checks run;
4. evidence names actual base/head commits and executor run;
5. a separate context can review it;
6. no provider-specific content changes the canonical packet;
7. cleanup is recoverable and explicit.

- [ ] **Step 3: Commit rubric**

```bash
git add docs/research/executors/adapter-evaluation-rubric.md
git commit -m "docs(research): define executor adapter rubric"
```

### Task 2: Research the Claude execution surface

**Files:**
- Create: `docs/research/executors/claude-adapter.md`

- [ ] **Step 1: Inventory supported surfaces from official sources**

Evaluate separately:

- Claude Code interactive/local;
- Claude Code remote/cloud/background capability available to Leon;
- Anthropic API/Agent SDK only if it provides the required repository execution harness;
- any Grok-native delegation path only if current xAI documentation and Leon's UI explicitly show it.

For each, record product name, plan/account requirement, repo access, isolation, unattended duration, skills/instruction format, GitHub PR support, run identity, privacy/retention, approval model, and pricing/usage unit.

- [ ] **Step 2: Map existing project guidance**

Document exact precedence among:

- `AGENTS.md` shared contract;
- existing `CLAUDE.md` Claude-specific rules;
- `.agents/skills/` portable workflow;
- any `.claude/` adapter required by the officially supported surface.

The adapter may reference the portable skill but must preserve Claude-only commit attribution and other existing rules. Record every conflict and its resolution; do not silently generalize a Claude rule to all agents.

- [ ] **Step 3: Inspect Leon's current capability without mutation**

Record signed-in product/plan, available repository connections, isolation options, usage limits, and privacy settings. If credentials or a paid upgrade are required, mark the sandbox `BLOCKED` and state the exact user decision; do not create/buy them.

- [ ] **Step 4: Run the sandbox proof only when already authorized and available**

Use a temporary worktree and the valid packet. Run the repository packet validator before the executor. Record commands, changed files, run identity, token/usage evidence, checks, and fresh-context review. Do not push.

- [ ] **Step 5: Write the recommendation**

Conclude one of:

- `GO — thin adapter`: name the exact surface and minimum adapter files;
- `CONDITIONAL`: name the exact missing account/capability decision;
- `NO-GO`: state the failed hard requirement.

Do not use a generic statement such as “Claude supports agents.”

### Task 3: Research the GPT execution surface

**Files:**
- Create: `docs/research/executors/gpt-adapter.md`

- [ ] **Step 1: Inventory supported OpenAI surfaces from official sources**

Evaluate separately:

- Codex local/desktop task;
- Codex cloud/background execution available to Leon;
- ChatGPT Work only when it exposes a suitable repository execution task;
- OpenAI API/Agents SDK only when a secure execution harness is explicitly in scope;
- any Grok-native delegation path only if current xAI documentation and Leon's UI explicitly show it.

Do not equate “GPT model access” with repository-agent execution.

- [ ] **Step 2: Use the OpenAI documentation and credential gates**

Follow the current OpenAI product documentation workflow for model/surface, skills, privacy, usage, and pricing. If an API path is considered, inspect credential availability safely and ask reuse-versus-new before any key-dependent work. Never expose a key or create one under this research plan.

- [ ] **Step 3: Map project guidance**

Document how the chosen GPT surface reads `AGENTS.md` and `.agents/skills/`. State explicitly that `CLAUDE.md` remains Claude-specific unless the shared contract links a rule intentionally.

- [ ] **Step 4: Inspect Leon's current capability without mutation**

Record plan/product access, eligible execution models, reasoning/usage controls, repository access, isolation, PR behavior, run identity, and privacy/retention. Treat availability and prices as dated evidence.

- [ ] **Step 5: Run the sandbox proof only when already authorized and available**

Use a separate temporary worktree from the Claude proof. Apply the identical packet and evaluation steps, without push/PR/deploy/Notion writes.

- [ ] **Step 6: Write the recommendation**

Return `GO — thin adapter`, `CONDITIONAL`, or `NO-GO`, naming one exact execution surface. Do not recommend an API orchestration build merely because a hosted execution surface is unavailable; that would be a separate design/cost decision.

### Task 4: Compare cost and routing suitability

**Files:**
- Create: `docs/research/executors/executor-comparison.md`

- [ ] **Step 1: Normalize the evidence**

Create a table with Cursor, the selected Claude surface, and the selected GPT surface. Include:

- hard capability verdicts from the rubric;
- setup/maintenance burden;
- fixed subscription requirement;
- metered usage unit and observed sandbox consumption;
- maximum per-ticket limit mechanism;
- quality/evidence result on the identical sandbox packet;
- delegation path from Grok;
- security/isolation notes;
- adapter files required;
- production-readiness verdict.

Do not compare raw token prices without including the execution surface, included allowances, tool overhead, and dated source.

- [ ] **Step 2: Define a future routing policy without enabling it**

Recommend provider eligibility by ticket characteristics only when supported by evidence:

- documentation/research;
- low-risk code;
- visual UI;
- high-risk/security/data;
- independent verification.

Cursor remains the default until a separate approved adapter implementation passes the same delivery ladder. `Auto` must not route to an unapproved provider.

- [ ] **Step 3: Identify exact follow-up plans**

For each `GO`, list the exact adapter files, account change, tests, manual ladder, and rollback/disable step required by a future implementation plan. For `CONDITIONAL`/`NO-GO`, list no implementation tasks beyond resolving the named blocker.

### Task 5: Verify research integrity and commit

- [ ] **Step 1: Scan claims and sources**

Run:

```bash
rg -n "TBD|TODO|probably|should support|likely supports|same as" docs/research/executors
rg -n "https://" docs/research/executors
```

Expected: no speculative wording or placeholders; every mutable product/pricing claim has a dated official link.

- [ ] **Step 2: Verify sandbox isolation**

Run:

```bash
git worktree list --porcelain
git status --short
gh pr list --repo ch-leon/space-tracker --state open
```

Expected: no research-generated remote PR or deployment; the main working tree retains only intentional docs plus `Archive.zip` untracked. Remove temporary worktrees with the normal safe worktree command only after confirming their paths and preserving any evidence required in the reports.

- [ ] **Step 3: Commit**

```bash
git add docs/research/executors
git commit -m "docs(research): evaluate Claude and GPT delivery adapters"
```

### Exit gate

Research completion does not authorize adapter implementation or routing. Each provider requires its own approved implementation plan and the same documentation, preview, production, rollback, and three-delivery proof before `Auto` may select it.
