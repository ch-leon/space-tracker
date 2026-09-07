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
- Create: `.github/workflows/delivery-verification.yml`
- Modify: `package.json`

- [ ] **Step 1: Write failing tests for the v1 verifier artifact**

The artifact contains: contract version, dispatch/ticket versions, work-packet path, PR URL, base and implementation commits, implementer/provider/run URL, verifier/provider/run URL, strict verdict, one result per AC, required-check results, risk review, findings/next action when FAIL, and creation time.

Cover these cases:

1. valid artifact and matching packet pass;
2. equal implementer/verifier run IDs fail;
3. wrong dispatch/ticket version or repository fails;
4. implementation commit not descended from packet base fails when ancestry is checked;
5. missing, extra, duplicate, or non-PASS AC fails a PASS verdict;
6. missing/non-PASS required check fails;
7. risk mismatch, or High risk without deep-review evidence, fails;
8. blank run/evidence URLs fail;
9. artifact created by the implementation commit rather than a later verifier commit fails when commit evidence is supplied;
10. FAIL is valid only with findings and a concrete next action.

Run: `npm run delivery:test`

Expected: FAIL because `scripts/delivery/lib/verification.mjs` does not exist.

- [ ] **Step 2: Implement the validator and CLI**

CLI usage:

```bash
node scripts/delivery/validate-verification.mjs \
  --packet delivery/runs/<safe-dispatch-id>/work-packet.json \
  --verification delivery/runs/<safe-dispatch-id>/verification.json \
  --base-sha <base-sha> \
  --head-sha <pr-head-sha>
```

Use `git merge-base --is-ancestor` without modifying Git state. Stable exits: `0` valid PASS, `1` FAIL/contract invalid, `2` usage/input error. Stable error objects must never include secrets or full Notion page bodies.

- [ ] **Step 3: Add the GitHub workflow**

The workflow must:

- trigger on pull-request opened, synchronize, and reopened;
- use `permissions: contents: read`;
- use the trusted self-hosted labels and existing fork-denial rule;
- check out full history;
- return a clear no-op PASS for branches not beginning `leon/pp-`;
- for `leon/pp-` branches, require exactly one changed `delivery/runs/*/work-packet.json` and matching `verification.json`;
- run `npm ci` and the verification CLI with PR base/head SHAs;
- expose the stable job/check name `delivery-verification`.

- [ ] **Step 4: Extend aggregate validation**

Append valid-verification validation to `delivery:check`, then run:

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
```

Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add package.json scripts/delivery .github/workflows/delivery-verification.yml
git commit -m "feat(delivery): enforce independent verification artifacts"
```

### Task 9: Full verification and documentation-only packet proof

**Files:**
- Create: `docs/operations/grok-portfolio/portable-core-verification.md`

- [ ] **Step 1: Run all contract and application checks**

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check
```

Expected: every command exits `0`.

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
