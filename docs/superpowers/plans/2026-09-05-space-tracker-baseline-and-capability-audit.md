# Space Tracker Baseline and Capability Audit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace design-time assumptions with a current, read-only evidence pack covering the Space Tracker repository, GitHub enforcement, Notion identifiers, and Leon's Grok/Cursor capabilities.

**Architecture:** Capture authoritative facts into two versioned Markdown reports. Derive recommendations from evidence, but make no branch, repository-setting, connector, database, Bot, routine, hosting, or deployment changes.

**Tech Stack:** Git, GitHub CLI, Node.js/npm, Notion read APIs, Grok Bot UI/docs, Cursor UI/docs, Markdown.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

---

## Read-only rule

This plan may create only these repository files:

- `docs/operations/grok-portfolio/baseline-audit.md`
- `docs/operations/grok-portfolio/capability-audit.md`

Do not fetch with ref updates, switch branches, merge, rebase, push, edit GitHub settings, modify Notion, create connectors, or sign the shared Grok computer into another account. Use `git ls-remote` instead of `git fetch` for remote facts.

### Task 1: Record local and remote Git state

**Files:**
- Create: `docs/operations/grok-portfolio/baseline-audit.md`

- [ ] **Step 1: Verify the repository root and preserve the dirty-state warning**

Run:

```bash
git rev-parse --show-toplevel
git status --short
```

Expected root: `/Users/leoncreed-baker/Documents/Cavehole/Space tracker`.

Expected known unrelated output includes `?? Archive.zip`. If it is absent or additional changes exist, record the exact output before proceeding. Never stage `Archive.zip`.

- [ ] **Step 2: Capture branch and worktree facts without mutation**

Run:

```bash
git branch --show-current
git rev-parse HEAD
git show-ref --heads
git worktree list --porcelain
git ls-remote --symref origin HEAD
git ls-remote --heads origin
```

Expected: commands exit `0`. Record the current branch/SHA, local `main` SHA, remote default branch/SHA, relevant feature branches, and all worktree paths. Label differences as observations, not reconciliation actions.

- [ ] **Step 3: Capture repository workflow facts**

Run:

```bash
git remote -v
sed -n '1,240p' .github/workflows/ci.yml
sed -n '1,240p' .agent-loop/project.yml
sed -n '1,240p' .agent-loop/checks.yml
sed -n '1,240p' .agent-loop/risk.yml
sed -n '1,240p' .agent-loop/done-criteria.md
sed -n '1,240p' .agent-loop/review-rubric.md
sed -n '1,240p' CLAUDE.md
```

Expected: all named files resolve. Record CI commands, runner labels, fork protections, risk gates, merge behavior, outward-action gates, and Claude-specific commit rules separately.

- [ ] **Step 4: Run the current local quality baseline**

Run:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Expected: record each exit code and concise result. A failure is audit evidence; do not fix it in this plan.

- [ ] **Step 5: Write the baseline report**

Create `docs/operations/grok-portfolio/baseline-audit.md` with these exact headings:

```markdown
# Space Tracker Baseline Audit

## Audit metadata
## Dirty-state preservation
## Branch and worktree graph
## Remote and default branch
## Existing agent policies
## Current local checks
## GitHub enforcement
## Hosting and production state
## Notion source state
## Risks and contradictions
## Recommended delivery baseline
## Unresolved decisions
## Evidence commands
```

Under `Recommended delivery baseline`, name an exact base branch and SHA only if the evidence supports it. Otherwise state `BLOCKED` and the smallest non-destructive follow-up needed.

### Task 2: Verify live GitHub enforcement

**Files:**
- Modify: `docs/operations/grok-portfolio/baseline-audit.md`

- [ ] **Step 1: Verify identity and repository metadata**

Run:

```bash
gh auth status
gh repo view ch-leon/space-tracker --json nameWithOwner,visibility,defaultBranchRef,viewerPermission,deleteBranchOnMerge,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed
gh api repos/ch-leon/space-tracker/branches/main/protection
gh workflow list --repo ch-leon/space-tracker --all
gh run list --repo ch-leon/space-tracker --workflow ci.yml --limit 10
```

Expected: record current values and HTTP/CLI failures verbatim. A `404` for branch protection means protection is not configured or not visible; it is not a passing result.

- [ ] **Step 2: Inspect required check and runner evidence**

For the newest completed CI run ID from the previous command, run:

```bash
gh run view RUN_ID --repo ch-leon/space-tracker --json databaseId,status,conclusion,event,headBranch,headSha,jobs,url
```

Replace `RUN_ID` with the returned numeric ID. Confirm whether the self-hosted runner actually picked up the job and whether typecheck, lint, test, and build ran.

- [ ] **Step 3: Record enforcement verdicts**

In `## GitHub enforcement`, give PASS/FAIL/UNKNOWN for:

- default branch identified;
- untrusted fork PRs denied on the self-hosted runner;
- required checks enforced before merge;
- auto-merge available;
- independent-verifier result enforceable;
- deployment workflow present;
- production version and rollback observable.

Do not infer PASS from workflow YAML alone when a repository setting or completed run is required.

### Task 3: Verify Notion scope without writes

**Files:**
- Modify: `docs/operations/grok-portfolio/baseline-audit.md`

- [ ] **Step 1: Read the known Space Tracker project and parent data source**

Use the connected Notion read tools to fetch:

- Space Tracker page: `https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac`
- Active Projects database: `https://app.notion.com/p/bd74f0bf781f4750b7b94d384da847b7`
- Active Projects data source: `collection://67a030ee-cd38-4357-b159-2d5b28bcc755`

Expected: the project exists, its parent is the existing Active Projects database, and the schema currently includes the previously observed project fields. Record any drift.

- [ ] **Step 2: Search only personal-project scope for competing databases**

Search Notion for exact titles `Product Documents`, `Work Items`, and `Delivery Runs`, scoped to Leon's personal project area. Do not inspect or cite Code Heroes content.

Expected: record zero, one, or multiple exact matches with their URLs and parent locations. Plan 2 must reuse an exact valid match or create one only when no suitable match exists.

- [ ] **Step 3: Record stale project facts**

Compare the Notion page's repo/branch/testing/hosting claims to Tasks 1–2. List each mismatch under `## Notion source state`; do not edit the page.

### Task 4: Verify Grok and Cursor account capabilities

**Files:**
- Create: `docs/operations/grok-portfolio/capability-audit.md`

- [ ] **Step 1: Create the report skeleton**

Create the file with:

```markdown
# Grok and Cursor Capability Audit

## Audit metadata
## Grok plan and Bot access
## Grok privacy and retention settings
## Grok connectors and accessible account scope
## Grok routine limits and approvals
## Cursor plan and Cloud Agent access
## Cursor GitHub repository access
## Cursor project-skill discovery
## Native Grok-to-Cursor delegation
## Code Heroes exclusion check
## Capability matrix
## Blockers
## Evidence
```

- [ ] **Step 2: Verify Grok facts in Leon's account**

Using the existing signed-in Grok session, inspect—not change—the Bot, connector, privacy, routine, and Cursor delegation surfaces. Capture screenshots or official account pages where allowed. Do not open Code Heroes systems.

Record PASS/FAIL/UNKNOWN for:

- persistent Bot creation is available;
- Notion pilot reads can be routed to the exact Space Tracker source through an explicit allowlist (record provider grant scope separately);
- Git pilot actions can be routed only to `ch-leon/space-tracker` and the declared branch/base (record provider grant scope separately);
- Cursor Cloud Agent delegation is shown in Leon's product surface;
- routine creation is available;
- approval behavior and routine frequency limits are visible;
- data/privacy controls are acceptable for personal-project content.

- [ ] **Step 3: Verify Cursor facts in Leon's account**

Using the existing signed-in Cursor session, inspect—not change—Cloud Agent, GitHub, privacy, and project skill surfaces. Record PASS/FAIL/UNKNOWN for:

- Cloud Agents are available;
- `ch-leon/space-tracker` is selectable;
- a base branch can be specified;
- agents can open PRs;
- separate implementation and verification runs can be created;
- repository `.agents/skills/` and `AGENTS.md` are supported;
- secrets and environment variables are scoped and not exposed in prompts.

- [ ] **Step 4: Prove the Code Heroes exclusion**

Record only the account/scope metadata needed to identify the exact Space Tracker Notion page and repository; do not enumerate private Code Heroes content. Under Leon's 2026-09-06 accepted-risk decision, shared-user visibility is not a blocker or proof of security isolation. The operational passing condition is an explicit Bot identity/remit, exact starting locations and allowlists, followed by one safe documentation-only handoff showing correct source and repo/branch routing. Stop if the Bot accesses, reuses, writes to, or routes pilot work through unrelated Code Heroes data or credentials.

- [ ] **Step 5: Complete the capability matrix**

Use columns: `Capability`, `Required for`, `Observed state`, `Evidence`, `Verdict`, `Next action`.

The final report verdict is:

- `GO` only when required Notion/Git capabilities, Cloud Agents, separate verifier runs, and operational scope controls have observed passing evidence, with other applicable readiness gates satisfied;
- `CONDITIONAL` under Leon's 2026-09-06 decision: shared computing is accepted and Notion/Git access is USER-CONFIRMED, while exact scoped routing and native delegation remain UNKNOWN pending one safe documentation-only handoff;
- `NO-GO` if the handoff proves incorrect routing, actual unrelated-project access/reuse, or an unsupported required delegation path. Mere visibility or an unobserved capability awaiting that proof does not establish this verdict.

### Task 5: Verify and commit only the audit artifacts

- [ ] **Step 1: Scan for unsupported claims and placeholders**

Run:

```bash
rg -n "TBD|TODO|assume|probably|appears to" docs/operations/grok-portfolio/baseline-audit.md docs/operations/grok-portfolio/capability-audit.md
```

Expected: no matches. Use `UNKNOWN` plus a concrete next action instead of speculation.

- [ ] **Step 2: Confirm scope**

Run:

```bash
git status --short
git diff -- docs/operations/grok-portfolio/baseline-audit.md docs/operations/grok-portfolio/capability-audit.md
```

Expected: only the two audit files are intentional changes; `Archive.zip` remains untracked.

- [ ] **Step 3: Commit**

```bash
git add docs/operations/grok-portfolio/baseline-audit.md docs/operations/grok-portfolio/capability-audit.md
git commit -m "docs(delivery): record baseline and capability audit"
```

### Exit gate

Plan 1 is CONDITIONAL as of 2026-09-06. Do not start Plan 2 until one safe documentation-only handoff proves Grok reads Space Tracker Notion page `3a70870d-4c44-81ad-818d-f915d7c0f4ac` and natively delegates only into `ch-leon/space-tracker` on the declared branch/base. Retain Bot identity/remit, allowlists, source identity, repository/base/working branch, Cursor run identity, and documentation-only changed-file evidence. Shared-computer visibility alone is not a blocker; actual unrelated Code Heroes access/reuse is a stop condition. The amendment grants no authority for product-code edits, merging, deployment, secrets changes, or other irreversible actions.
