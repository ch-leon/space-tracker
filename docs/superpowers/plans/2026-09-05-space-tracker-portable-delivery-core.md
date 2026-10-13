# Space Tracker Portable Delivery Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Grok, Cursor, Claude, and GPT one repository-owned delivery contract that deterministically rejects stale, incomplete, duplicate, or unsupported work and evidence.

**Architecture:** Platform-neutral guidance lives in `AGENTS.md` and six narrowly scoped project skills. Plain Node.js ESM modules canonicalize and validate immutable JSON work packets, claims, verification artifacts, and append-only delivery receipts. Thin Grok and Cursor adapters consume this repository-owned contract; the new layer maps to existing `.agent-loop/` policy by reference and does not replace `CLAUDE.md`.

**Tech Stack:** Node.js built-in `node:test`, ES modules, JSON fixtures, Markdown skills, Git/GitHub, existing npm/Vitest/TypeScript quality checks.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

**2026-09-07 topology amendment — USER APPROVED:** Build six portable skills: `packet-authoring`, `claim-and-dispatch`, `isolated-execution`, `verify-and-review`, `bounded-retry-and-debug`, and `delivery-run`. `Space Tracker Product Manager` may use only the authoring/context path. `Space Tracker Delivery Manager` may validate, claim, dispatch, orchestrate verification, enforce retry limits, and publish receipts. Fresh Cursor agents implement and verify. Neither Grok Bot may mark `Ready`, implement code, approve its own evidence, merge, or deploy.

---

## File structure

| File | Responsibility |
|---|---|
| `AGENTS.md` | Platform-neutral repository entrypoint and precedence rules |
| `.agents/skills/packet-authoring/SKILL.md` | Convert product intent into a complete versionable work packet |
| `.agents/skills/packet-authoring/references/work-packet.md` | JSON field contract, hashed fields, and lifecycle |
| `.agents/skills/packet-authoring/references/evidence-contract.md` | Evidence requirements by AC method/risk/environment |
| `.agents/skills/claim-and-dispatch/SKILL.md` | Validate Ready authority, kill switch, hash, budget, and atomic claim |
| `.agents/skills/isolated-execution/SKILL.md` | Implement one validated packet in an isolated Cursor workspace and open a PR |
| `.agents/skills/verify-and-review/SKILL.md` | Fresh-context exact-commit PASS/FAIL review |
| `.agents/skills/bounded-retry-and-debug/SKILL.md` | Diagnose verification failures within attempt, time, and cost limits |
| `.agents/skills/delivery-run/SKILL.md` | Reconcile evidence and maintain append-only run/receipt records |
| `scripts/delivery/lib/contracts.mjs` | Canonicalization, hashing, work-packet and receipt validation |
| `scripts/delivery/validate-work-packet.mjs` | CLI validator for dispatch input |
| `scripts/delivery/validate-receipt.mjs` | CLI validator for terminal evidence |
| `scripts/delivery/lib/verification.mjs` | Independent verifier artifact validation |
| `scripts/delivery/validate-verification.mjs` | PR verification-gate CLI |
| `scripts/delivery/tests/contracts.test.mjs` | Red-first contract tests |
| `scripts/delivery/fixtures/*.json` | Stable valid and invalid examples |
| `package.json` | `delivery:test` and `delivery:check` scripts |
| `.github/workflows/delivery-verification.yml` | Stable required check for personal-project delivery PRs |
| `.agent-loop/project.yml` | Point existing orchestration at the shared packet/receipt contract |
| `.agent-loop/checks.yml` | Add deterministic delivery-contract validation |

## Contract version 1

A work packet contains exactly these top-level fields:

```json
{
  "contractVersion": 1,
  "dispatchId": "PP-1:sha256-ticket-version",
  "ticket": {
    "id": "PP-1",
    "notionUrl": "https://www.notion.so/...",
    "title": "Observable outcome",
    "status": "Ready",
    "authorizedBy": "NOTION_USER_ID",
    "authorizedAt": "2026-09-05T01:00:00.000Z",
    "version": "sha256-lowercase-hex"
  },
  "project": {
    "name": "Space Tracker",
    "notionUrl": "https://www.notion.so/...",
    "repository": "https://github.com/ch-leon/space-tracker",
    "baseBranch": "main",
    "baseCommit": "40-lowercase-hex",
    "killSwitch": false
  },
  "delivery": {
    "executor": "Cursor",
    "environment": "Local",
    "risk": "Low",
    "attempt": 1,
    "retryLimit": 2,
    "rollbackPolicy": "Revert the documentation commit",
    "costLimit": null
  },
  "intent": {
    "outcome": "Observable result",
    "context": "Why it matters",
    "inScope": ["One explicit item"],
    "outOfScope": ["One explicit boundary"],
    "acceptanceCriteria": [
      {
        "id": "AC-1",
        "result": "Observable result",
        "method": "Automated",
        "verification": "git diff --check",
        "expectedEvidence": "Exit 0 and changed-file list"
      }
    ]
  },
  "sources": {
    "productDocuments": [{"url": "https://www.notion.so/...", "version": "2026-09-05"}],
    "technicalPlan": "https://github.com/ch-leon/space-tracker/blob/COMMIT/docs/...",
    "workflowCommit": "40-lowercase-hex"
  }
}
```

The ticket version is SHA-256 of canonical JSON containing only the approved ticket delivery fields: ticket ID/title, project URL, repository, base branch/commit, delivery risk/environment/executor/retry/cost/rollback settings, intent, product-document versions, technical-plan reference, and workflow commit. It excludes volatile status, authorization timestamps, dispatch ID, attempt number, and run evidence. The validator recomputes this hash and rejects a mismatch.

A receipt contains `contractVersion`, `runId`, `dispatchId`, `attempt`, the complete approved `ticket` identity/version, `implementer`, `verifier`, `git`, `checks`, `acceptanceCriteria`, `deployment`, `smoke`, `rollback`, `status`, `startedAt`, and `finishedAt`. `status: "Passed"` is valid only when every AC is PASS, every required check is PASS, verifier is distinct from implementer, and required environment evidence exists.

### Task 1: Add red-first work-packet tests

**Files:**
- Create: `scripts/delivery/tests/contracts.test.mjs`
- Create: `scripts/delivery/fixtures/valid-work-packet.json`
- Create: `scripts/delivery/fixtures/valid-receipt.json`
- Modify: `package.json`

- [ ] **Step 1: Add the Node test script**

Add without changing existing scripts:

```json
"delivery:test": "node --test scripts/delivery/tests/*.test.mjs"
```

- [ ] **Step 2: Create a complete valid work packet fixture**

Create `valid-work-packet.json` using the v1 structure above. Use deterministic fixture values:

- ticket `PP-1`;
- authorized user `leon-notion-user-fixture`;
- repository `https://github.com/ch-leon/space-tracker`;
- base/workflow commit `1111111111111111111111111111111111111111`;
- one Automated AC;
- `Local`, `Low`, Cursor, attempt 1, retry limit 2.

Initially set `ticket.version` and `dispatchId` to the values generated by the hash helper once Task 2 exists. The tests must generate expected values from the canonical snapshot rather than embed a second hashing algorithm.

- [ ] **Step 3: Write failing work-packet tests**

Import these not-yet-created exports from `../lib/contracts.mjs`:

```js
canonicalJson
ticketSnapshot
ticketVersion
dispatchIdFor
validateWorkPacket
```

Cover these exact cases:

1. canonical JSON sorts object keys recursively but preserves array order;
2. changing a volatile field (`authorizedAt`, `attempt`, `dispatchId`) does not change `ticketVersion`;
3. changing outcome, scope, an AC, risk, environment, base branch, base commit, source version, or workflow commit changes `ticketVersion`;
4. `dispatchIdFor(packet)` is `${ticket.id}:${ticket.version}`;
5. the valid fixture returns `[]` errors;
6. non-Ready status is rejected;
7. kill switch on is rejected;
8. wrong repository or missing base commit is rejected;
9. executor other than Cursor is rejected for pilot contract v1;
10. attempt greater than retry limit is rejected;
11. missing in-scope/out-of-scope entry is rejected;
12. missing/duplicate/non-sequential AC IDs are rejected;
13. invalid AC method or blank expected evidence is rejected;
14. mismatched ticket hash is rejected;
15. mismatched dispatch ID is rejected.

- [ ] **Step 4: Run the red test**

Run:

```bash
npm run delivery:test
```

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `scripts/delivery/lib/contracts.mjs`.

- [ ] **Step 5: Commit the red test**

```bash
git add package.json scripts/delivery/tests/contracts.test.mjs scripts/delivery/fixtures/valid-work-packet.json scripts/delivery/fixtures/valid-receipt.json
git commit -m "test(delivery): define work packet and receipt contracts"
```

### Task 2: Implement canonical ticket hashing and packet validation

**Files:**
- Create: `scripts/delivery/lib/contracts.mjs`

- [ ] **Step 1: Implement the public API**

Export:

```js
export function canonicalJson(value) {}
export function ticketSnapshot(packet) {}
export function ticketVersion(packet) {}
export function dispatchIdFor(packet) {}
export function validateWorkPacket(packet, options = {}) {}
export function validateReceipt(receipt, packet) {}
```

Implementation requirements:

- recursively sort object keys and JSON-stringify without whitespace;
- use `createHash('sha256')` from `node:crypto` and return lowercase hex;
- build `ticketSnapshot` from approved fields only, as defined above;
- return validation errors as stable `{ path, code, message }` objects ordered by path/code;
- use no network, filesystem, date-now, or environment reads in the pure library;
- default v1 pilot options are repository `https://github.com/ch-leon/space-tracker`, executor `Cursor`, and authorized-user ID supplied by the caller or accepted as non-blank in local fixtures;
- reject unknown `contractVersion` values;
- reject a packet when `ticket.version !== ticketVersion(packet)` or `dispatchId !== dispatchIdFor(packet)`.

- [ ] **Step 2: Generate the fixture hash through the library**

Use a one-off read-only Node expression to print the hash for the fixture content with its version fields blank, then update `ticket.version` and `dispatchId` in the fixture with that exact value. Do not add a committed generator script.

- [ ] **Step 3: Run tests to green**

Run:

```bash
npm run delivery:test
```

Expected: all work-packet tests PASS.

- [ ] **Step 4: Commit**

```bash
git add scripts/delivery/lib/contracts.mjs scripts/delivery/fixtures/valid-work-packet.json
git commit -m "feat(delivery): validate immutable work packets"
```

### Task 3: Add red-first receipt validation

**Files:**
- Modify: `scripts/delivery/tests/contracts.test.mjs`
- Modify: `scripts/delivery/fixtures/valid-receipt.json`

- [ ] **Step 1: Complete the valid receipt fixture**

Use:

- `status: "Passed"`;
- distinct implementer/verifier IDs;
- branch, base/head/merge commits and PR URL;
- four required checks named `typecheck`, `lint`, `test`, `build`, all PASS with URLs;
- one AC matching PP-1 AC-1, PASS, with evidence URL/text;
- Local environment with deployment/smoke fields explicitly `not-required`;
- rollback `not-required` and a non-blank undo path;
- valid ISO timestamps with `finishedAt >= startedAt`.

- [ ] **Step 2: Add failing receipt tests**

Cover:

1. valid Local receipt returns no errors;
2. implementer equals verifier is rejected;
3. missing required check or non-PASS check rejects `Passed`;
4. missing, extra, duplicate, or FAIL AC rejects `Passed`;
5. Preview/Production Passed receipt requires deployment URL and exact deployed commit;
6. Production Passed receipt requires live smoke evidence;
7. Rolled-back receipt requires failed version, restored version, rollback evidence, and a passing restore smoke check;
8. terminal Failed/Blocked receipt requires failure class and actionable summary;
9. ticket version and dispatch ID must match the linked work packet identity;
10. invalid timestamp ordering is rejected.

- [ ] **Step 3: Run and observe red**

Run: `npm run delivery:test`

Expected: new receipt tests fail because `validateReceipt` is incomplete.

- [ ] **Step 4: Implement receipt rules and return to green**

Implement the exact cases above in `contracts.mjs`, then run `npm run delivery:test`.

Expected: all tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/delivery/lib/contracts.mjs scripts/delivery/tests/contracts.test.mjs scripts/delivery/fixtures/valid-receipt.json
git commit -m "feat(delivery): validate independent delivery receipts"
```

### Task 4: Add deterministic CLI gates

**Files:**
- Create: `scripts/delivery/validate-work-packet.mjs`
- Create: `scripts/delivery/validate-receipt.mjs`
- Modify: `package.json`

- [ ] **Step 1: Write CLI behavior tests**

Add tests that invoke each CLI with `spawnSync(process.execPath, [...])` and assert:

- valid fixture exits `0` and prints one JSON line with `valid: true`;
- invalid JSON exits `2` and reports `invalid_json` without a stack trace;
- schema/contract errors exit `1`, print `valid: false`, and list stable errors;
- missing argument exits `2` and prints usage to stderr;
- no prompt, secret, or full Notion page body is printed.

Run: `npm run delivery:test`

Expected: FAIL because both CLI files are missing.

- [ ] **Step 2: Implement both CLIs**

Both CLIs:

- uses `readFile` from `node:fs/promises`;
- parses JSON once;
- calls the corresponding pure validator;
- prints compact machine-readable JSON;
- never mutates the input;
- uses exit codes `0` valid, `1` contract invalid, `2` usage/JSON/input error.

`validate-work-packet.mjs` accepts exactly one packet filepath. `validate-receipt.mjs` accepts `--receipt RECEIPT_JSON --packet WORK_PACKET_JSON` so it can prove ticket-version, dispatch, AC, and environment identity against the approved snapshot.

- [ ] **Step 3: Add the aggregate npm script**

Add:

```json
"delivery:check": "npm run delivery:test && node scripts/delivery/validate-work-packet.mjs scripts/delivery/fixtures/valid-work-packet.json && node scripts/delivery/validate-receipt.mjs --receipt scripts/delivery/fixtures/valid-receipt.json --packet scripts/delivery/fixtures/valid-work-packet.json"
```

- [ ] **Step 4: Verify and commit**

Run:

```bash
npm run delivery:check
```

Expected: tests PASS and two final JSON lines report `"valid":true`.

Commit:

```bash
git add package.json scripts/delivery/validate-work-packet.mjs scripts/delivery/validate-receipt.mjs scripts/delivery/tests/contracts.test.mjs
git commit -m "feat(delivery): add work packet and receipt gates"
```

### Task 5: Add the platform-neutral repository entrypoint

**Files:**
- Create: `AGENTS.md`

- [ ] **Step 1: Write `AGENTS.md`**

It must contain these sections:

```markdown
# Space Tracker Agent Contract
## Authority and precedence
## Required reading
## Work packet gate
## Branch and isolation rules
## Test-first implementation
## Required checks
## Risk and outward actions
## Independent verification
## Merge, deployment, smoke, and rollback
## Evidence and receipts
## Platform-specific guidance
```

Required content:

- Notion owns approved product intent; the immutable packet is a delivery snapshot, not a new source of truth.
- Git owns code, technical plans, ADRs, tests, workflow, and evidence artifacts.
- The executor stops when sources conflict or the packet validator fails.
- Read `CONTEXT.md`, relevant PRD/spec, `.agent-loop/project.yml`, `checks.yml`, `risk.yml`, `done-criteria.md`, and `review-rubric.md`.
- Preserve `CLAUDE.md`; Claude-specific instructions apply to Claude only and do not redefine the shared contract.
- Never stage `Archive.zip` or unrelated dirty files.
- Use an isolated branch/worktree/Cloud Agent from the packet's exact base commit.
- Future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless the ticketing integration requires an exact generated name. Preserve that integration's configured name when required; never silently translate between ticket systems. The setup branch is `leon/pp-delivery-system`, not the old feature branch.
- Run `npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
- A fresh verifier returns PASS/FAIL and does not fix its own findings.
- `Ready` authorizes the declared delivery path only when packet validation passes; it does not bypass risk, secrets, CI, smoke, or rollback requirements.
- Code Heroes is out of scope.

- [ ] **Step 2: Validate links and contradictions**

Run:

```bash
for path in CONTEXT.md CLAUDE.md .agent-loop/project.yml .agent-loop/checks.yml .agent-loop/risk.yml .agent-loop/done-criteria.md .agent-loop/review-rubric.md; do test -f "$path" || exit 1; done
rg -n "Code Heroes|Archive.zip|delivery:check|independent|Ready|CLAUDE.md" AGENTS.md
```

Expected: every file exists and each mandatory boundary appears.

- [ ] **Step 3: Commit**

```bash
git add AGENTS.md
git commit -m "docs(agents): add portable Space Tracker contract"
```

### Task 6: Add the six portable skills

**Files:**
- Create: `.agents/skills/packet-authoring/SKILL.md`
- Create: `.agents/skills/packet-authoring/references/work-packet.md`
- Create: `.agents/skills/packet-authoring/references/evidence-contract.md`
- Create: `.agents/skills/claim-and-dispatch/SKILL.md`
- Create: `.agents/skills/isolated-execution/SKILL.md`
- Create: `.agents/skills/verify-and-review/SKILL.md`
- Create: `.agents/skills/bounded-retry-and-debug/SKILL.md`
- Create: `.agents/skills/delivery-run/SKILL.md`

- [ ] **Step 1: Write `packet-authoring` and its references**

Frontmatter:

```yaml
---
name: packet-authoring
description: Convert Space Tracker product intent into a complete, objectively verifiable, versionable work packet without authorizing or dispatching it.
---
```

Require stable `AC-N` and `NG-N` identifiers, observable results, a verification method and expected evidence for each AC, explicit scope/non-scope, dependencies, decisions, risk, environment, executor, retry/cost limits, rollback policy, repository/base/workflow commits, and authoritative source versions. Output remains `Draft`; the skill must not set `Ready`, create a run, or dispatch an executor.

- [ ] **Step 2: Write the work-packet and evidence references**

`work-packet.md` documents every v1 field, what is hashed, and validation exit codes. `evidence-contract.md` maps:

- Automated → command, exit code, output summary, artifact/run URL;
- Visual → viewport/device, before/after or reference, screenshot/video, explicit comparison;
- Live → deployed URL, journey/request, expected/actual, deployed commit/version;
- High risk → deep review plus risk-specific checks;
- rollback → failed/restored versions and restore verification.

- [ ] **Step 3: Write `claim-and-dispatch`**

Frontmatter description must state that it runs only for a Leon-authorized `Ready` packet. Require: kill switch off; exact authorizer and authorization timestamp; recomputed packet hash; current source versions; supported risk/environment/executor; retry and cost budget; no unresolved dependency; no other active Space Tracker run; and an atomic `ticket ID + packet hash` claim. A matching active claim returns the existing run without creating another. A changed hash returns the ticket to `Draft` and clears the stale authorization. The skill creates a unique run ID and immutable packet snapshot but never implements code.

- [ ] **Step 4: Write `isolated-execution`**

Frontmatter:

```yaml
---
name: isolated-execution
description: Implement one validated Space Tracker work packet in an isolated workspace and open a scoped PR with complete implementation evidence.
---
```

Require: read `AGENTS.md`; run the packet CLI before edits; verify the exact base commit; inspect dirty state; create an isolated branch/worktree/Cloud Agent; follow the linked plan; demonstrate red-first behavior for behavioral code changes; run the required checks; write an implementation evidence artifact; open a PR; and stop before self-verification, merge, or deployment.

- [ ] **Step 5: Write `verify-and-review`**

Frontmatter description must say it is for a fresh context that did not implement the change. Require:

1. validate the packet;
2. prove verifier identity differs;
3. inspect exact PR diff and commit ancestry;
4. map every AC to evidence;
5. rerun deterministic commands;
6. perform visual/live checks when required;
7. apply `.agent-loop/review-rubric.md` and risk policy;
8. emit strict PASS or FAIL JSON;
9. make no code fixes in the verifier run.

- [ ] **Step 6: Write `bounded-retry-and-debug`**

Require: consume one immutable FAIL artifact; reproduce/minimise the failure; state falsifiable hypotheses; fix the root cause in a fresh implementation attempt; add a regression test when applicable; preserve all previous runs; and stop when the ticket's attempt, time, or cost limit is reached. Product ambiguity, source conflict, security risk, unsupported access, and repeated failure escalate to Leon rather than being guessed around.

- [ ] **Step 7: Write `delivery-run`**

Require immutable input evidence, reconciliation against GitHub and hosting, `validate-receipt.mjs`, append-only Delivery Run creation/update rules, and ticket transition rules. Explicitly forbid `Done` when merge, deployed commit, required AC, smoke, or rollback evidence is missing.

- [ ] **Step 8: Validate skill structure**

Run:

```bash
find .agents/skills -type f -maxdepth 4 -print | sort
rg -n "^name:|^description:|validate-work-packet|validate-receipt|fresh|PASS|FAIL|Code Heroes" .agents/skills
```

Expected: eight files exist; all six `SKILL.md` files have frontmatter and the required gates are findable.

- [ ] **Step 9: Commit**

```bash
git add .agents/skills
git commit -m "feat(agents): add focused portable delivery skills"
```

### Task 7: Map the existing agent loop to the contract

**Files:**
- Modify: `.agent-loop/project.yml`
- Modify: `.agent-loop/checks.yml`
- Modify: `.agent-loop/done-criteria.md`

- [ ] **Step 1: Add contract paths without deleting existing policy**

Add a `delivery_contract` mapping to `.agent-loop/project.yml` with paths to `AGENTS.md`, the packet CLI, receipt CLI, and `.agents/skills/`. Preserve issue-tracker, branch, PR, review, auto-merge, and digest settings.

Document the 2026-09-06 branch rule without deleting existing Linear configuration: future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name, in which case preserve it. Do not use the old feature branch as the automation baseline.

- [ ] **Step 2: Add the contract check**

Add `npm run delivery:check` to the required check list in `.agent-loop/checks.yml`. Keep typecheck, lint, test, and build required.

- [ ] **Step 3: Clarify the Ready/outward-action mapping**

Append a section to `.agent-loop/done-criteria.md` stating:

- a validated packet whose Notion authorization is Leon and whose ticket version matches is the recorded human approval for the packet's declared merge/deploy/smoke path;
- any new cloud resource, cost, credential scope, destructive remote action, production data migration, or action outside that packet still requires a separate explicit approval;
- the mapping does not weaken CI, fresh review, risk, evidence, or rollback gates.

- [ ] **Step 4: Verify no policy was lost**

Run:

```bash
git diff -- .agent-loop/project.yml .agent-loop/checks.yml .agent-loop/done-criteria.md
rg -n "issue_tracker|auto_merge|max_parallel_agents|fresh_context|required|outward|delivery_contract|delivery:check" .agent-loop
```

Expected: prior settings remain and the new references are present.

- [ ] **Step 5: Commit**

```bash
git add .agent-loop/project.yml .agent-loop/checks.yml .agent-loop/done-criteria.md
git commit -m "chore(delivery): map agent loop to shared contract"
```

### Task 8: Add the independent verifier artifact and GitHub gate

**Files:**
- Create: `scripts/delivery/lib/verification.mjs`
- Create: `scripts/delivery/validate-verification.mjs`
- Create: `scripts/delivery/tests/verification.test.mjs`
- Create: `scripts/delivery/fixtures/valid-verification.json`
- Create: `scripts/delivery/fixtures/valid-fail-verification.json`
- Create: `scripts/delivery/fixtures/valid-preview-verification.json`
- Create: `scripts/delivery/fixtures/valid-preview-receipt.json`
- Create: `scripts/delivery/fixtures/valid-cancellation.json`
- Modify: `scripts/delivery/lib/contracts.mjs`
- Modify: `scripts/delivery/tests/contracts.test.mjs`
- Create: `scripts/delivery/tests/cancellation.test.mjs`
- Modify: `scripts/delivery/fixtures/valid-receipt.json`
- Modify: `scripts/delivery/validate-receipt.mjs`
- Create: `scripts/delivery/validate-cancellation.mjs`
- Modify: `vite.config.ts`
- Create: `.github/workflows/delivery-verification.yml`
- Modify: `package.json`

**Exact v1 artifact and provenance contract:**

- Derive `safeDispatchId` only as `${packet.ticket.version}-attempt-${packet.delivery.attempt}`. The ticket version is 64-character lowercase SHA-256 and the attempt is a safe integer; never derive a directory from raw ticket, user, or path text. The authoritative siblings are exactly `delivery/runs/<safeDispatchId>/work-packet.json`, `implementation.json`, `implementation.json.sha256`, and (written by the verifier) `verification.json`.
- `verification.json` has exactly these top-level fields and no nested `pr`, head, base-branch, or evidence-commit fields: `contractVersion`, `dispatchId`, `ticket`, `packetPath`, `prUrl`, `repository`, `baseCommit`, `implementationCommit`, `implementer`, `verifier`, `verdict`, `acceptanceCriteria`, `requiredChecks`, `riskReview`, `environmentEvidence`, `findings`, `failureFingerprint`, `nextAction`, and `createdAt`. `ticket` is exactly `{id,version}`; each identity is exactly `{provider,runId,runUrl}`; commits are lowercase 40-character SHAs; `verdict` is exactly `PASS` or `FAIL`.
- `acceptanceCriteria` is exactly `[{id,verdict,method,expectedEvidence,evidenceUrl,evidence}]`, with exactly one result for each packet AC. Copy each packet AC's `id`, `method`, and `expectedEvidence` byte-for-byte; reject missing, extra, duplicate, renamed, relabelled, or paraphrased values. `verdict` is exactly `PASS`, `FAIL`, or `DEFERRED`; `DEFERRED` is allowed only for a `Live` AC in `Preview` or `Production` whose approved sequence requires post-merge deployment. `evidenceUrl` is a nonblank stable safe HTTPS URL except for that deferred Live case, where it is exactly `null`. Automated and Visual ACs can never defer; a Local Live AC must be `PASS` or `FAIL`. `evidence` has exactly one key equal to `method`: `Automated` is exactly `{command,exit,outputSummary,artifactSha256}` and its PASS result requires `exit: 0` (`artifactSha256` lowercase 64-hex or `null`); `Visual` is exactly `{viewport,device,referenceUrl,beforeUrl,captureUrl,comparison,result}`, with `result` exactly `MATCH` or `MISMATCH` and PASS requiring `result: "MATCH"` (reference/before safe HTTPS or `null`, at least one non-null, capture required safe HTTPS); executed `Live` is exactly `{deployedUrl,deployedCommit,journey,expected,actual,result}`, with `result` exactly `PASS` or `FAIL` and PASS requiring `result: "PASS"`; deferred `Live` is exactly `{phase,result,journey,expected,requiredEvidence,receiptGate}`, with nonblank `journey`, `expected`, and `requiredEvidence`, `phase: "post-merge"`, `result: "DEFERRED"`, and `receiptGate: "scripts/delivery/validate-receipt.mjs"`, and has no deployed URL or commit.
- `requiredChecks` is exactly `[{name,status,command,exit,outputSummary,evidenceUrl,artifactSha256}]`; `status` is exactly `PASS` if and only if `exit === 0`, otherwise exactly `FAIL`, and `exit` is a JavaScript safe integer. Every check's `evidenceUrl` is nonblank stable safe HTTPS and each digest is lowercase 64-hex or `null`. Every PASS artifact contains exactly the five base checks with these exact names and commands: `delivery:check` / `npm run delivery:check`, `typecheck` / `npm run typecheck`, `lint` / `npm run lint`, `test` / `npm test`, and `build` / `npm run build`. No other check is permitted unless it is exactly `rls-test` / `npm run test:rls` and the committed changed paths match `supabase/`, `migrations/`, or case-insensitive `auth`/`rls`, or the packet explicitly requires RLS; packet-specific deterministic commands belong in the matching AC evidence, and other High-risk proof belongs in AC evidence or `riskReview`. Derive this requirement from committed scope and packet policy, not an artifact claim. A PASS verdict requires every derived check to be PASS. `riskReview` is exactly `{risk,deepReview,evidenceUrl}`: Low/Medium use `deepReview: "not-required"` and `evidenceUrl: null`; High requires `deepReview: "PASS"` and a nonblank stable safe HTTPS URL. All URL fields reject expiring/signed URLs, credentials, tokens, sensitive query strings, raw logs, and private data; an access-controlled URL is allowed only when stable and non-sensitive.
- `findings` is exactly an array of objects `{code,category,subject,summary,evidenceUrl}` with no other fields. The closed code/category mapping is exactly `acceptance-failed`/`acceptance`, `evidence-missing`/`acceptance`, `required-check-failed`/`check`, `risk-review-failed`/`risk`, `ancestry-invalid`/`ancestry`, `scope-mismatch`/`scope`, `environment-evidence-missing`/`environment`, and `provenance-invalid`/`provenance`; no other code or category pair is valid. `subject` is exactly `{type,id}` with no other fields: both acceptance codes require `type: "acceptanceCriterion"` and the exact packet AC ID; `required-check-failed` requires `type: "requiredCheck"` and the exact canonical required-check name; every other code requires `type: "run"` and `id` equal to its category. `summary` is bounded, nonblank, redacted text with no control characters, secrets, credentials, tokens, raw logs, private data, or sensitive URLs; and `evidenceUrl` is a nonblank stable safe HTTPS URL. `failureFingerprint` is a top-level 64-character lowercase SHA-256 string on `FAIL` and exactly `null` on `PASS`. `PASS` requires `findings: []`, `failureFingerprint: null`, and `nextAction: null`; `FAIL` requires non-empty findings, a nonblank concrete `nextAction`, and a fingerprint equal to SHA-256 of canonical JSON for the lexically sorted redacted `{code,category,subject}` tuples only, excluding summaries, URLs, and original finding order. Sort tuples lexically by `code`, `category`, `subject.type`, then `subject.id`; the validator computes and compares this aggregate fingerprint.
- `environmentEvidence` is a required top-level object whose exact shape depends on `environment`, which must equal `packet.delivery.environment`. For `Local`, its only shape is `{environment:"Local",deployment:"not-required",smoke:"not-required"}`. For premerge `Preview` or `Production`, its only shape is `{environment, deployment:"post-merge-required", smoke:"post-merge-required", receiptGate:"scripts/delivery/validate-receipt.mjs"}`: it contains no fake URL or commit, and the receipt gate must later validate actual deployment and smoke evidence. Reject absent, extra, null, mismatched, or unsafe environment fields, and reject any deployment/smoke claim for Local.
- Overall verifier `verdict` remains exactly `PASS` or `FAIL`. Premerge `PASS` requires every Automated and Visual AC to be `PASS` and every Live AC to be executed `PASS` or a valid post-merge `DEFERRED`; it may include valid deferred Live ACs and means merge-ready only, never deployed, smoke-tested, or `Done`. The Delivery Manager's receipt gate must later convert every deferred AC to actual Live `PASS` with the deployed commit and smoke evidence before the Work Item can become `Done`.
- Cursor run provenance is fail-closed: `implementer.runUrl` and `verifier.runUrl` must be nonblank stable HTTPS URLs normalized and accepted by the configured Cursor adapter host/path allowlist. Authenticated adapter provenance, or equivalent authenticated manual evidence, must make both identities inspectable and bind each URL to its provider and run ID. Pure library structural/reconciliation fixtures carry explicit out-of-band capability context `{authenticated:false,authorized:false}` and may pass only their immutable byte, identity, and relationship proofs; that result is not live provenance or authorization. Operational CLI validation remains fail-closed when the configured adapter is unavailable. Reject HTTP, spoofed/unallowlisted hosts or paths, unverifiable authentication, missing provenance, or opaque IDs presented as URLs; never weaken this to a generic HTTPS check or add an offline bypass flag.
- v1 requires `implementer.provider === "Cursor"` and `verifier.provider === "Cursor"`; provider, run ID, and normalized stable HTTPS run URL prove independence, so implementer/verifier run IDs and run URLs must all be distinct. The verifier alone writes `verification.json` and must not implement, alter implementation evidence, change scope, merge, or deploy.
- Validate the committed topology, not just ancestry: `implementationCommit^ == packet.project.baseCommit`; the evidence commit's sole parent is `implementationCommit`; the captured pre-verifier PR head is that exact evidence commit; and the verifier commit's sole parent is that captured head. Reject intervening commits, merge commits, non-evidence parents, a mismatched head, or any alternate parent/path set. The implementation diff must have the exact packet plus sorted scoped implementation paths; the evidence diff must have only `implementation.json`, its sidecar, and explicitly permitted legacy summary paths; the verifier diff must have only the exact sibling `verification.json`.
- v1 merge provenance is squash-only, matching `.agent-loop/project.yml`'s `gh pr merge --squash --delete-branch`: authenticated PR metadata must prove the intended repository/base branch, `pr.head.sha === verificationHead`, and `pr.merge_commit_sha === receipt.git.mergeCommit`, with `receipt.git.headCommit === verificationHead`. Before the merge, the future merge adapter must re-query the protected base ref and atomically require it still equals `packet.project.baseCommit`; otherwise it must not merge. A rebase or merge-commit strategy is unsupported. Because squash creates a new commit, do not require `verificationHead` to be an ancestor of `receipt.git.mergeCommit`; instead require the sequential/stale-base guard that `receipt.git.mergeCommit` has exactly one parent equal to `packet.project.baseCommit` and that the exact tree/diff/approved-path set from `base..verificationHead` equals `base..receipt.git.mergeCommit` (or a rigorously equivalent exact patch identity). After merge, the protected base may advance, so require the exact merge commit to be equal to or an ancestor of the current protected base ref, not necessarily its current tip.
- The validator must require a clean worktree, resolve packet/implementation/sidecar/verification bytes from the specified committed blobs and head (`git show`/equivalent), and validate those bytes and their SHA-256 sidecar. It must reject dirty working-tree copies, symlinks, alternate or uncommitted bytes, a path outside the exact attempt-aware directory, and a head other than the committed verifier head. It must verify repository, packet digest, implementation digest, attempt, changed paths, direct-base ancestry, exact parent chain, and all packet/risk/kill-switch predicates without changing Git state.
- Attempt `1` is the initial branch/workspace. Any attempt greater than `1` requires a fresh branch and workspace plus an immutable, committed prior-attempt `FAIL` artifact and its Delivery Manager authorization; reject branch/workspace reuse, missing/rewritten/non-FAIL authorization, or a retry that overwrites a prior run. Preserve every previous run and exact FAIL bytes/SHA even when the outward push is blocked.
- The append-only receipt/delivery terminal ledger is the retry anchor: for each terminal attempt it records and byte/digest-binds `attempt`, `verifierCommit`, `verificationBlobSha256`, `failureFingerprint`, `prUrl`, `prHead`, `terminalRunId`, `terminalStatus`, `ledgerRevision`, `dispatchId`, and the original `Ready` authorization (`authorizedBy`, `authorizedAt`, `ticketVersion`). A retry may consume only the immutable immediately prior `FAIL` ledger record; it must re-extract the verifier blob and recheck every anchor before authorizing the next attempt.
- Pre-merge Leon cancellation is a separate validated artifact at `delivery/runs/<safeDispatchId>/cancellation.json` because receipt statuses remain exactly `Passed`, `Rolled back`, `Failed`, or `Blocked`. Its exact top-level fields are `contractVersion`, `artifactType`, `runId`, `dispatchId`, `attempt`, `ticket`, `reason`, `authorization`, `pr`, `git`, `agent`, `state`, `status`, and `createdAt`; `artifactType` is `delivery-cancellation`, `status` is `Cancelled`, `ticket` is the exact packet identity/version, `authorization` is exactly `{authorizedBy:"Leon",authorizedAt}`, `reason` is nonblank redacted text, `pr` records the PR URL/base/head/state, `git` records repository/branch/base/head/merge state with `headCommit === pr.headSha` and `mergeCommit: null`, `agent` records the Cursor run with `status: "interrupted"`, and `state` is exactly `{run:"Cancelled",workItem:"Blocked",casRevision}` for an active run. The static validator checks only internal consistency; live authentication and state are adapter responsibilities. Every run/attempt/dispatch/ticket/PR/commit/agent value must match the packet and trusted adapter observation; no extra fields, secrets, or post-merge cancellation are valid.
- Cancellation is authorized only by authenticated Leon state before merge: the adapter interrupts the agent and prevents merge, then one atomic CAS transaction conditioned on the active claim token, expected Run/Work Item revisions and states, and unmerged PR appends the immutable cancellation artifact and sets an active Run to `Cancelled` while CASing its active Work Item to `Blocked` with the cancellation evidence (the Work Item may become `Cancelled` only from `Draft`/`Ready` with no active run). CAS failure makes no terminal transition; all packet, implementation, verifier, and cancellation evidence is preserved. After CAS, no `PASS`, `Done`, retry, or further implementation is permitted; a PR with a non-null merge commit or merged metadata is rejected by the cancellation validator.

- [ ] **Step 1: Write failing tests for the v1 verifier artifact**

The fixture contains the exact artifact above, and the tests use temporary committed Git histories so provenance cannot be represented by a mutable JSON fixture alone. Cover these cases:

1. a valid attempt-aware packet, implementation evidence/sidecar, evidence commit, verifier commit, and matching Local PASS artifact pass, and a Preview/Production PASS artifact with a valid deferred Live AC and post-merge environment markers pass;
2. each AC method accepts only its exact `Automated`, `Visual`, or executed `Live` evidence shape, requires Automated PASS with exit `0`, Visual PASS with result `MATCH`, and executed Live PASS with result `PASS`; the exact deferred Live shape requires nonblank journey/expected/requiredEvidence, null outer evidenceUrl, no deployed URL/commit, and is accepted only for Preview/Production post-merge deployment; missing/extra keys, wrong discriminator, unsafe URL, missing Visual reference/before proof, or a deployed Live commit mismatch fails;
3. missing, extra, duplicate, renumbered, relabelled, paraphrased, or method/expected-evidence-mismatched AC results fail; exact AC result keys, verdict values, and digest rules are enforced;
4. a PASS artifact with anything other than exactly the five base checks (`delivery:check`, `typecheck`, `lint`, `test`, `build`) and their exact commands fails; a DB/RLS/auth changed-path fixture must derive exactly `rls-test` / `npm run test:rls`, while a non-DB fixture must reject an unjustified `rls-test` and a packet that explicitly requires RLS must reject its omission;
5. missing/non-PASS required check, nonzero Automated exit, or missing/unsafe check URL fails; risk mismatch fails; High without `deepReview: "PASS"` and a stable HTTPS evidence URL fails; Low/Medium with any other risk-review shape fails;
6. Local environment with deployment/smoke evidence, a receipt gate, or without the exact `{environment:"Local",deployment:"not-required",smoke:"not-required"}` object fails; premerge Preview/Production with missing/extra fields, anything other than `deployment:"post-merge-required"`, `smoke:"post-merge-required"`, and `receiptGate:"scripts/delivery/validate-receipt.mjs"`, or any fake URL/commit fails;
7. blank, non-HTTPS, signed/expiring, credential-bearing, token-bearing, sensitive-query, raw-log, or private-data URLs fail; a run URL outside the Cursor adapter host/path allowlist, without authenticated adapter or equivalent manual provenance, or with an unbound provider/run ID fails closed;
8. wrong contract/dispatch/ticket/repository/packet path, unsafe or non-attempt-aware directory, wrong attempt, missing sibling, packet digest, implementation sidecar, or changed-path mismatch fails;
9. `implementationCommit^ != packet.project.baseCommit`, an intervening commit, merge/non-evidence parent, evidence commit whose sole parent is not `implementationCommit`, verification written in the implementation/evidence commit instead of a later verifier-only commit, verifier commit whose sole parent is not the captured evidence head, or any changed path outside the exact stage fails;
10. equal implementer/verifier provider/run identity or duplicate normalized run URL fails; non-`Cursor` v1 providers fail;
11. mutating a checked-out artifact, supplying alternate/uncommitted bytes, or running with a dirty worktree fails even when the committed blob is valid; the validator must read and validate committed blobs/head instead;
12. retry attempt greater than `1` fails when its branch/workspace is reused or when no immutable committed prior `FAIL` authorization exists, and a valid fresh retry preserves the prior run/artifact without replacement;
13. a PASS with any failed/missing AC, required check, risk/deep-review proof, ancestry, or environment evidence fails; a `DEFERRED` Automated, Visual, or Local Live AC fails;
14. overall verifier PASS with every Automated/Visual PASS and every Live PASS or valid deferred Live is merge-ready only, while the receipt gate must reject Done until every deferred AC is converted to actual Live PASS with deployed commit and smoke evidence;
15. FAIL is accepted only with non-empty structured findings, a matching `failureFingerprint`, and a concrete `nextAction`, and the exact FAIL artifact remains committed/preserved when push is blocked; missing, rewritten, or overwritten prior FAIL evidence fails.
16. finding order changes do not change a valid aggregate fingerprint; recoding a finding, changing its category, using a category-incompatible subject type, or supplying an invalid subject ID fails; a missing or tampered fingerprint, unsafe code, control/secret-bearing summary, or unsafe evidence URL fails; `PASS` with findings/fingerprint or `FAIL` with empty findings/null/mismatched fingerprint fails.
17. retry recurrence detection compares individual canonical `{code,category,subject}` tuples from immutable prior FAIL artifacts: a repeated tuple must be detected even when the current finding set adds/removes other tuples and therefore has a different aggregate fingerprint; a disjoint tuple set is not a recurrence.
18. a terminal ledger record preserves the attempt, verifier commit, verification blob SHA, failure fingerprint, PR/head, terminal run, ledger revision, dispatch, and original `Ready` authorization; a retry with any missing, rewritten, stale, or mismatched anchor fails closed.

Run: `npm run delivery:test`

Expected: FAIL because `scripts/delivery/lib/verification.mjs` does not exist.

- [ ] **Step 2: Implement the validator and CLI**

CLI usage:

```bash
node scripts/delivery/validate-verification.mjs \
  --packet delivery/runs/<ticket.version>-attempt-<delivery.attempt>/work-packet.json \
  --verification delivery/runs/<ticket.version>-attempt-<delivery.attempt>/verification.json \
  --base-sha <base-sha> \
  --head-sha <pr-head-sha>
```

The two paths are exact attempt-aware path assertions, not permission to read mutable working-tree evidence. Resolve and validate the packet, implementation evidence, sidecar, and verifier artifact from committed blobs at the supplied base/head SHAs; require `HEAD == head-sha`, a clean worktree, exact path/parent sets, packet and sidecar byte/SHA matches, and the topology above. The pure library entrypoint also accepts immutable fixture bytes plus explicit `{authenticated:false,authorized:false}` capability context and may return structural/reconciliation PASS without claiming live Cursor or PR provenance. The operational CLI must first require the configured authenticated Cursor/PR capability; when unavailable it returns stable exit `1` with machine-readable `capability_unavailable`, even if the pure structural proof passes. Accept a premerge PASS with only the explicitly permitted deferred Live ACs and post-merge environment markers; do not fabricate deployment or smoke evidence. Use `git merge-base --is-ancestor` only as a supplementary ancestry check and never modify Git state. Stable exits: `0` only for a capability-backed valid PASS, `1` for FAIL/contract invalid or `capability_unavailable`, `2` for usage/input error. Stable error objects must never include secrets or full Notion page bodies; no offline bypass flag is allowed.

- [ ] **Step 3: Add the GitHub workflow**

The workflow must:

- trigger on pull-request opened, synchronize, and reopened;
- use `permissions: contents: read`;
- use the trusted self-hosted labels and existing fork-denial rule;
- check out the actual PR head with full history: the `actions/checkout` step must set `ref: ${{ github.event.pull_request.head.sha }}` and `fetch-depth: 0`; never use GitHub's synthetic merge ref because the validator requires `HEAD == --head-sha`;
- return a clear no-op PASS for branches not beginning `leon/pp-`;
- for `leon/pp-` branches, search the changed tree for exactly one attempt-aware `delivery/runs/*/work-packet.json`, derive its sibling directory, and require exactly one matching `verification.json` in that same directory (never pair artifacts across runs or accept a non-attempt-aware directory);
- run `npm ci` and the verification CLI with PR base/head SHAs; permit only the declared deferred Live/environment markers before merge and leave actual deployment/smoke conversion to `scripts/delivery/validate-receipt.mjs` after merge. With no configured authenticated Cursor/PR adapter, the operational invocation must report exit `1`/`capability_unavailable`; the workflow must not convert that gate or a pure structural PASS into live PASS and must not add an offline bypass;
- expose the stable job/check name `delivery-verification`.

- [ ] **Step 4: Add the post-merge receipt bridge before publishing Live PASS/Done**

This step is part of Task 8, after the verifier gate and before the phase split can publish live PASS or `Done`. It must preserve the existing receipt contract while adding verification arguments (optional only for non-terminal compatibility) and strict cross-artifact reconciliation.

- Update `validateReceipt` compatibly to `validateReceipt(receipt, packet, verification = null)`: existing two-argument callers remain valid for non-terminal compatibility checks, but terminal `Passed` always requires a matching verifier artifact, a verifier overall `PASS`, and configured authenticated Cursor/PR provenance. Its pure library reconciliation path may pass immutable fixtures with explicit `{authenticated:false,authorized:false}` context, but the terminal CLI must return exit `1`/`capability_unavailable` when that capability is unavailable; no offline bypass flag is permitted.
- Extend `receipt.acceptanceCriteria` to exactly `[{id,status,method,expectedEvidence,evidenceUrl,evidence}]`; `status` is exactly `PASS` or `FAIL` and never `DEFERRED`. Require exactly one result per packet AC, with `id`, `method`, and `expectedEvidence` copied exactly from both packet and verification. Use the same exact method-specific evidence shapes as Task 8's verifier artifact; receipt evidence is non-deferred and must use a safe stable HTTPS `evidenceUrl`. Reject arbitrary receipt PASS claims, missing/extra/duplicate ACs, wrong method or expected evidence, method-shape mismatch, and any deferred AC remaining in the receipt.
- For every verifier `Live` AC with `verdict: "DEFERRED"`, require the receipt AC to be `status: "PASS"`, `method: "Live"`, and executed evidence exactly `{deployedUrl,deployedCommit,journey,expected,actual,result}` with `result: "PASS"`. Require `deployedCommit === receipt.deployment.commit === receipt.git.mergeCommit`, deployment `status: "PASS"`, smoke `status: "PASS"`, and smoke evidence at that same commit. A verifier `PASS` may therefore become a terminal receipt only after every deferred Live AC is converted to actual Live PASS.
- For terminal `Passed` Preview and Production receipts, require deployment `status: "PASS"`, a stable safe HTTPS deployment URL, deployment commit equal to `receipt.git.mergeCommit`, smoke `status: "PASS"`, a stable safe HTTPS smoke URL/evidence, and smoke commit equal to the same merged/deployed commit. Preview smoke is never `not-required` under this post-merge contract. Local retains its exact `not-required` deployment/smoke state and cannot use deferred Live evidence.
- Reconcile exact attempt-aware directory, `dispatchId`, ticket ID/version, packet path/digest, implementation/verifier provider and run identities, and committed artifact bytes. The receipt bridge must load `work-packet.json`, `implementation.json`, `implementation.json.sha256`, and `verification.json` with `git show <verification-head>:<exact-sibling-path>` (or an equivalently immutable extracted blob), byte/SHA-compare them, and reject cross-attempt pairing, rewritten deferred artifacts, dirty/alternate bytes, or a verification artifact whose overall verdict is not `PASS`. Run reconciliation from a clean detached checkout at the exact remote `receipt.git.mergeCommit`; for the squash-only post-merge run, authenticated PR metadata must prove the intended base, `pr.head.sha === verificationHead`, and `pr.merge_commit_sha === receipt.git.mergeCommit`; require `receipt.git.baseCommit === packet.project.baseCommit`, `receipt.git.headCommit === verificationHead`, `receipt.git.mergeCommit === git rev-parse HEAD`, and the current protected base ref to equal or descend from `receipt.git.mergeCommit`. Require the merge commit to have exactly one parent equal to `packet.project.baseCommit` and exact tree/diff/approved-path equivalence for `base..verificationHead` and `base..receipt.git.mergeCommit`; do not apply an ancestor test between `verificationHead` and `receipt.git.mergeCommit` because squash makes `verificationHead` a non-ancestor. Also require deployment and smoke commits to equal `receipt.git.mergeCommit`. Never mark `Done` or publish live PASS from a mutable receipt/verification copy.
- Extend `validate-receipt.mjs` to accept `--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA` alongside `--receipt RECEIPT_JSON --packet WORK_PACKET_JSON`. For terminal `Passed`, require both verification inputs, require the 40-character immutable `verification-head` to equal `receipt.git.headCommit` and identify the verifier-only commit (not an implementation/evidence/non-verifier commit), read every sibling blob through `git show <verification-head>:<path>` without changing checkout state, and validate it through a commit-aware library path using that immutable head (not the pre-merge CLI guard that requires checkout `HEAD === --head-sha`). Allow execution from a post-merge checkout whose `HEAD` is `receipt.git.mergeCommit`; never require post-merge `HEAD === verification-head`. Then reconcile receipt/packet/verification identities. The pure library path may pass immutable structural/reconciliation fixtures with explicit `{authenticated:false,authorized:false}` context; the operational terminal CLI must return stable exit `1` with `capability_unavailable` when authenticated Cursor/PR provenance is unavailable, even for a structurally valid receipt, and has no offline bypass flag. Preserve stable exits `0` only for capability-backed valid receipts, `1` for contract/evidence invalid or `capability_unavailable`, `2` for usage/input/JSON error; errors must not include secrets, raw logs, or full Notion bodies.
- Implement the exact static CLI `node scripts/delivery/validate-cancellation.mjs --packet <work-packet.json> --cancellation <cancellation.json>` for the separate pre-merge artifact. The pure validator may prove only the exact schema/path, attempt/dispatch/ticket/run identity, redaction, internal consistency, unmerged/null `mergeCommit`, interrupted-agent status, and `state:{run:"Cancelled",workItem:"Blocked",casRevision}`; it must not claim to authenticate Leon, inspect live GitHub/Cursor state, or prove the CAS transaction. Define the live adapter as `cancelRunIfAuthorized(request)` with exactly `{repository,runId,dispatchId,attempt,ticketVersion,claimToken,runRevision,expectedRunState,workItemRevision,expectedWorkItemState,prUrl,expectedHeadSha,expectedBaseSha,cancellationPath,cancellationBlobSha256}` and result exactly `{providerOperationId,principal,authenticated,observed:{runRevision,workItemRevision,pr:{url,state,baseSha,headSha,mergeCommit},agent:{provider,runId,status}},artifact:{path,sha256},transition:{run,workItem,revision},outcome,completedAt}`. Only a trusted capability may return `principal:"Leon"`, `authenticated:true`, atomically authenticate the configured canonical Leon principal, verify the claim token/revisions/states and live unmerged PR/base/head, interrupt and observe the Cursor run, append the immutable artifact/digest, and transition Run `Cancelled` plus active Work Item `Blocked`; absent/unsupported capability is fail-closed and cannot terminalize. Keep cancellation append-only with no receipt-status change, PASS/Done promotion, retry, merge, or deploy path.
- Keep the full application test discovery deterministic: exclude `scripts/delivery/tests/**/*.test.mjs` (Node built-in `node:test` contract/CLI suites, including cancellation tests) from Vitest in `vite.config.ts`; retain `npm run delivery:test` as the Node test command. Run `npm test` and assert Vitest reports the application suites without treating `contracts.test.mjs` as an empty suite, while `npm run delivery:test` discovers every delivery contract, verifier, receipt-bridge, and cancellation test.
- Task 8 does not implement or authorize a live merge action. Define the required future adapter operation `squashMergeIfUnchanged(request)` with exactly `{repository,prUrl,targetBaseRef,expectedBaseSha,expectedHeadSha,packetPath,dispatchId,attempt,fence}` and result exactly `{providerOperationId,authenticatedPr:{repository,url,targetBaseRef,baseSha,headSha,mergeCommitSha,state},observed:{baseSha,headSha},mergeCommitSha,timestamp,outcome}`. The provider operation must be atomic/conditional on the expected base/head and fence; a pre-read followed by ordinary `gh pr merge --squash` is insufficient. Until this capability is implemented and capability-tested, keep the merge kill switch/manual gate engaged and forbid the Delivery Manager from invoking the `.agent-loop/project.yml` merge command; the Task 8 receipt validator only verifies post-merge squash provenance.

- [ ] **Step 5: Write receipt-bridge tests and fixtures**

Add `valid-fail-verification.json` with structured findings and the computed fingerprint, `valid-cancellation.json` with the exact pre-merge Leon cancellation schema and `state:{run:"Cancelled",workItem:"Blocked",casRevision}`, `valid-preview-verification.json` with one deferred Live AC and exact post-merge environment markers, plus `valid-preview-receipt.json` with that AC converted to executed Live PASS at the merged/deployed commit and deployment/smoke PASS. Update `valid-verification.json` and `valid-receipt.json` to include `failureFingerprint: null`, the exact receipt AC shape, and five base checks while retaining valid Local receipts. Extend `contracts.test.mjs`, add `cancellation.test.mjs`, and add CLI cases in `verification.test.mjs` (or focused receipt-bridge/cancellation modules) covering:

1. immutable Local structural/reconciliation fixtures and valid Preview/Production receipt fixtures converting every verifier Live `DEFERRED` AC to Live PASS pass through the pure libraries with explicit `{authenticated:false,authorized:false}` context; the operational verification/terminal-receipt CLIs report exit `1` with `capability_unavailable` when no authenticated Cursor/PR adapter is configured;
2. an arbitrary receipt claiming `Passed` without `--verification` or with verifier overall FAIL is rejected;
3. missing, extra, duplicate, wrong, or cross-artifact `id`, `method`, or `expectedEvidence`, a receipt `DEFERRED`, or a method-specific evidence shape mismatch is rejected;
4. missing, rewritten, stale, dirty, alternate, or uncommitted verifier bytes/sidecar, wrong attempt directory, or packet/dispatch/ticket/provider/run identity mismatch is rejected;
5. a deferred Live receipt with null/non-HTTPS evidence URL, missing deployed URL/commit, result other than PASS, or deployed commit different from `receipt.deployment.commit` or `receipt.git.mergeCommit` is rejected;
6. deployment FAIL, smoke FAIL, smoke at a different commit, missing smoke evidence, or Preview `smoke.status: "not-required"` is rejected; Local deployment/smoke claims remain rejected;
7. `validateReceipt(receipt, packet)` remains compatible for existing non-terminal callers, while terminal Passed requires verification and no deferred AC remains;
8. CLI missing/unknown `--verification` or `--verification-head`, malformed JSON, contract invalidity, and missing committed evidence return stable `2`/`1` exits without prompts, secrets, raw logs, or Notion bodies; a structurally valid artifact with unavailable authenticated Cursor/PR provenance returns stable exit `1` and `capability_unavailable`, with no offline bypass;
9. squash-only post-merge provenance passes from a clean detached checkout at `HEAD === receipt.git.mergeCommit` when authenticated PR metadata has the intended base, `pr.head.sha === verificationHead`, `pr.merge_commit_sha === receipt.git.mergeCommit`, the current protected base ref equals or descends from `receipt.git.mergeCommit`, the merge commit has exactly one parent equal to `packet.project.baseCommit`, and `base..verificationHead` has exact tree/diff/approved-path equivalence with `base..receipt.git.mergeCommit`; it passes without requiring `verificationHead` to be an ancestor. Wrong PR head/base/merge SHAs, stale protected base, a non-single-parent or wrong-parent merge commit, patch/tree mismatch, rebase strategy, merge-commit strategy, wrong/mutable/uncommitted/cross-attempt/cross-path/non-verifier `verification-head`, or any receipt git relationship mismatch fails.
10. a structured `FAIL` fixture with `{code,category,subject,summary,evidenceUrl}` findings using the exact closed map (including `evidence-missing`/`acceptance` and `required-check-failed`/`check`) and valid AC/check/run subjects passes; reordering findings preserves the aggregate fingerprint, while recoding a finding, changing its category, or pairing it with an incompatible subject fails.
11. missing, extra, malformed, or invalid subject `{type,id}` fields fail: unknown/non-packet AC IDs, non-derived required-check names, run IDs not equal to their mapped category, and category/subject mismatches are rejected; unsafe code, control/secret-bearing summary, and unsafe evidence URL remain rejected.
12. `PASS` with non-empty findings or a non-null fingerprint, and `FAIL` with empty findings, null/missing `nextAction`, or a missing/mismatched fingerprint fails; the terminal ledger fixture anchors attempt, verifier commit, verification blob SHA, fingerprint, PR/head, run, revision, dispatch, and original `Ready` authorization, and stale/rewritten/mismatched anchors reject retry.
13. retry recurrence detection flags an individual tuple repeated in a prior immutable FAIL even when the current artifact has a different finding set/aggregate fingerprint, and does not flag a disjoint tuple set.
14. the static `node scripts/delivery/validate-cancellation.mjs --packet <work-packet.json> --cancellation <cancellation.json>` CLI accepts only internally consistent pre-merge cancellation evidence and explicitly does not claim Leon authentication, live PR/Cursor inspection, or CAS proof; a missing/unsupported `cancelRunIfAuthorized` capability cannot terminalize.
15. a structural `cancelRunIfAuthorized` result is accepted only when its exact request/result fields and Run `Cancelled` + Work Item `Blocked` transition attestations match; stale revisions, wrong claim token, merged PR, wrong agent/attempt, non-atomic transition, or an unauthenticated adapter result fails closed while prior artifacts remain preserved.
16. a structural `squashMergeIfUnchanged` request/result is validated for exact repository, PR, target-base, expected base/head, packet/dispatch/attempt/fence, provider operation, authenticated-PR observation, merge SHA, timestamp, and outcome fields, but no offline test labels it authenticated or authorizes merge; absent capability and pre-read-plus-ordinary `gh pr merge --squash` paths remain disabled.
17. `npm test` runs the application suites without an empty-suite error from Node `node:test` delivery files because the Vitest exclude is present; `npm run delivery:test` runs the excluded delivery suites explicitly and reports their test counts.

Run: `npm run delivery:test`

Expected: the new receipt-bridge tests fail until the receipt validator, CLI, fixtures, and aggregate command are extended.

- [ ] **Step 6: Extend aggregate validation**

Replace the earlier terminal-CLI-only `delivery:check` recipe with pure-library
structural/reconciliation proofs using immutable fixtures and explicit
`{authenticated:false,authorized:false}` context to `delivery:check`; the aggregate must
exercise the same attempt-aware sibling directory and must not silently fall back to a
two-artifact check for a terminal `Passed` receipt. Also invoke both operational CLIs with
the committed verifier/receipt inputs and assert stable exit `1` plus
`capability_unavailable` while authenticated Cursor/PR provenance is unavailable. This is an
expected capability gate, not a fake terminal PASS, and there is no offline bypass flag.
Then run:

```bash
node scripts/delivery/validate-verification.mjs \
  --packet delivery/runs/<safeDispatchId>/work-packet.json \
  --verification delivery/runs/<safeDispatchId>/verification.json \
  --base-sha <base-sha> \
  --head-sha <verification-head>
```

```bash
node scripts/delivery/validate-receipt.mjs \
  --receipt delivery/runs/<safeDispatchId>/receipt.json \
  --packet delivery/runs/<safeDispatchId>/work-packet.json \
  --verification delivery/runs/<safeDispatchId>/verification.json \
  --verification-head <receipt.git.headCommit>
```

The standalone verifier and terminal-receipt invocations above intentionally return exit
`1`/`capability_unavailable` until trusted Cursor/PR provenance is configured; the
`delivery:check` harness must assert that result rather than treating either CLI as a
successful terminal delivery command.

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
```

Expected: the standalone CLI invocation returns the expected `1`/`capability_unavailable`,
while `delivery:check` and the listed aggregate checks exit `0` after asserting that gate
and the pure structural PASS results; no command claims live delivery PASS, deployment,
smoke, or Done while the trusted capability is unavailable.

- [ ] **Step 7: Commit**

```bash
git add package.json scripts/delivery .github/workflows/delivery-verification.yml
git commit -m "feat(delivery): enforce independent verification artifacts"
```

### Task 9: Full local structural verification and documentation-only packet proof

**Files:**
- Create: `docs/operations/grok-portfolio/portable-core-verification.md`

- [ ] **Step 1: Run all local contract and application checks**

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check
```

Expected: every command exits `0` as a local structural/test aggregate. The aggregate may
assert operational verifier/receipt CLI exit `1` with `capability_unavailable`; that expected
gate is not a live delivery PASS and no offline bypass or fake terminal evidence is accepted.

- [ ] **Step 2: Prove each invalid condition independently**

For non-Ready, kill switch, changed AC, wrong hash, duplicate AC, same implementer/verifier, missing check, missing production smoke, and incomplete rollback, create in-memory test mutations rather than committed invalid fixtures. Record the exact test names and passing output.

- [ ] **Step 3: Verify repository scope**

Run:

```bash
git status --short
git diff --stat HEAD~7..HEAD
git check-ignore -v Archive.zip || true
```

Expected: `Archive.zip` remains untracked and is absent from all commits.

- [ ] **Step 4: Write and commit the verification report**

The report maps every Plan 3 requirement to file paths, command output, and commit IDs. Then:

```bash
git add docs/operations/grok-portfolio/portable-core-verification.md
git commit -m "docs(delivery): verify portable delivery core"
```

### Exit gate

Do not give Grok or Cursor write access until the valid fixtures pass, each invalid condition fails for its intended reason, all existing checks pass, and review confirms `CLAUDE.md` plus `.agent-loop/` policy were preserved.
