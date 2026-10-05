# Cursor Cloud Verification Lane Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Cursor Managed Cloud an observable execution target for new contract-v2 Space Tracker runs without changing immutable v1 packets or PP-14 attempt 3.

**Architecture:** Keep provider and execution target in append-only v2 run evidence, not in the packet identity. Validate the implementer's `run.executionTarget` and the independent verifier artifact's top-level `executionTarget` against a small provider-neutral allowlist, then document the managed-cloud sequence and secret boundary in the repository contract and operator runbook.

**Tech Stack:** Node.js ESM delivery validators, Node test runner, JSON fixtures, Markdown repository contracts, Cursor Managed Cloud, Supabase runtime environment variables.

---

## File map

- Modify `scripts/delivery/lib/providers.mjs` to own the provider-neutral execution-target allowlist.
- Modify `scripts/delivery/lib/contracts.mjs` to validate `run.executionTarget` for v2 receipts.
- Modify `scripts/delivery/tests/provider-neutral.test.mjs` with red-first target tests.
- Modify `scripts/delivery/fixtures/valid-v2-receipt.json`, `valid-v2-claude-receipt.json`, and `valid-v2-codex-receipt.json` with explicit target facts.
- Modify `scripts/delivery/README.md` to document packet/run separation and target semantics.
- Modify `AGENTS.md` to make managed Cloud Agent isolation and the no-Remote-Control rule part of the repository contract.
- Modify `.agents/skills/isolated-execution/SKILL.md` and `.agents/skills/verify-and-review/SKILL.md` with the execution-target evidence requirements.
- Create `docs/operations/cursor-cloud-agent-verification.md` as the operator runbook, including secret names but never secret values.
- Do not modify `delivery/runs/`, PP-14 attempt-3 files, `.github/workflows/`, or any product code.

### Task 1: Add red-first execution-target coverage

**Files:**
- Modify: `scripts/delivery/tests/provider-neutral.test.mjs`

- [x] **Step 1: Write the failing test.** Add a test after the existing v2 run identity tests:

```js
test("v2 runs require an explicit managed-cloud or self-hosted execution target", () => {
  for (const target of ["managed-cloud", "self-hosted"]) {
    const receipt = clone(claudeReceiptFixture);
    receipt.run.executionTarget = target;
    assert.deepEqual(checkReceipt(receipt), []);
  }

  const missing = clone(claudeReceiptFixture);
  delete missing.run.executionTarget;
  assertHas(checkReceipt(missing), "run.executionTarget", "required");

  const unsupported = clone(claudeReceiptFixture);
  unsupported.run.executionTarget = "remote-control";
  assertHas(checkReceipt(unsupported), "run.executionTarget", "execution_target_not_allowed");

  const packet = v2Packet();
  const baseline = ticketVersion(packet);
  assert.equal(ticketVersion(packet), baseline);
  assert.doesNotMatch(canonicalJson(ticketSnapshot(packet)), /executionTarget/);
});
```

- [x] **Step 2: Run the focused test to prove it is red.**

Run: `node --test scripts/delivery/tests/provider-neutral.test.mjs`

Expected: the new test fails because `executionTarget` is currently an unexpected v2 run field and no allowlist exists; existing tests remain green.

### Task 2: Implement the v2 run target contract

**Files:**
- Modify: `scripts/delivery/lib/providers.mjs`
- Modify: `scripts/delivery/lib/contracts.mjs`
- Modify: `scripts/delivery/tests/provider-neutral.test.mjs`
- Modify: `scripts/delivery/fixtures/valid-v2-receipt.json`
- Modify: `scripts/delivery/fixtures/valid-v2-claude-receipt.json`
- Modify: `scripts/delivery/fixtures/valid-v2-codex-receipt.json`

- [x] **Step 1: Add the allowlist.** Export this from `scripts/delivery/lib/providers.mjs`:

```js
export const EXECUTION_TARGETS = Object.freeze(["managed-cloud", "self-hosted"]);
```

- [x] **Step 2: Add the required run field.** Import `EXECUTION_TARGETS` in `contracts.mjs`, add `executionTarget` to `SHAPES.run` after `actualProvider`, and in `validateRun` require a nonblank string and return `execution_target_not_allowed` unless the value is one of the two allowlisted targets.

- [x] **Step 3: Add fixture facts.** Set `run.executionTarget` to `managed-cloud` in the Cursor, Claude, and Codex v2 fixtures. The fixtures remain contract examples; they must not contain credentials or live URLs.

- [x] **Step 4: Run the focused tests.**

Run: `node --test scripts/delivery/tests/provider-neutral.test.mjs`

Expected: all provider-neutral tests pass, including the new target test and the existing packet-identity tests.

- [x] **Step 5: Run delivery fixtures.**

Run: `npm run delivery:check`

Expected: exit 0, all delivery tests pass, the valid v1 packet remains valid, and fixture checking returns `{"valid":true}`.

- [x] **Step 6: Commit the contract change.**

```bash
git add scripts/delivery/lib/providers.mjs scripts/delivery/lib/contracts.mjs scripts/delivery/tests/provider-neutral.test.mjs scripts/delivery/fixtures/valid-v2-receipt.json scripts/delivery/fixtures/valid-v2-claude-receipt.json scripts/delivery/fixtures/valid-v2-codex-receipt.json
git diff --cached --check
git commit -m "feat(delivery): record v2 execution target" -m "Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

### Task 3: Update the repository contract and delivery documentation

**Files:**
- Modify: `AGENTS.md`
- Modify: `scripts/delivery/README.md`
- Modify: `.agents/skills/isolated-execution/SKILL.md`
- Modify: `.agents/skills/verify-and-review/SKILL.md`

- [x] **Step 1: Document the contract boundary.** State that Cursor Managed Cloud is an allowed v2 isolation target, Remote Control is not a prerequisite, and the packet's product environment is distinct from `run.executionTarget`.

- [x] **Step 2: Document the evidence rule.** Require every new v2 Delivery Run and its independent verifier artifact to record `executionTarget` as `managed-cloud` or `self-hosted`; reject inference from workspace paths or prose. Keep the v1 Cursor-only packet and verifier rules unchanged.

- [x] **Step 3: Document secret handling.** State that live RLS variables are injected only through the provider's runtime secret store and never appear in packets, Git, prompts, logs, receipts, or screenshots.

- [x] **Step 4: Check documentation scope.**

Run: `git diff --check && rg -n "executionTarget|managed-cloud|self-hosted|Remote Control|SUPABASE_SERVICE_ROLE_KEY" AGENTS.md scripts/delivery/README.md .agents/skills/isolated-execution/SKILL.md .agents/skills/verify-and-review/SKILL.md`

Expected: only the intended guidance appears, with no secret values and no claim that PP-14 or the Cloud Agent lane has already passed.

### Task 4: Add the Cloud Agent operator runbook

**Files:**
- Create: `docs/operations/cursor-cloud-agent-verification.md`

- [x] **Step 1: Describe prerequisites.** Include a new contract-v2 packet marked `Ready`, exact base/branch/workspace isolation, separate implementer and verifier sessions, and the existing required checks.

- [x] **Step 2: Describe the secret boundary.** List only `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`; require the service-role value to be a Cursor Runtime Secret and prohibit copying or printing values.

- [x] **Step 3: Describe the run sequence and blockers.** Require managed-cloud target facts, live RLS `9 executed, 0 skipped` where the packet requires it, and a fail-closed result for missing secrets, network, provenance, or verifier evidence. Explain that the existing GitHub delivery-verification workflow remains a separate self-hosted-Mac check and is not migrated by this change.

- [x] **Step 4: Document PP-14 handling.** State that PR #96 and attempt 3 are preserved; a changed environment or evidence chain requires a fresh packet/version rather than an attempt-4 rewrite.

### Task 5: Full verification and handoff

**Files:**
- No additional files unless a verification-only documentation correction is required.

- [x] **Step 1: Inspect the diff and protected artifacts.**

Run: `git status --short && git diff --name-only origin/main...HEAD && git diff --check`

Expected: only the design, plan, delivery contract/validator/tests/fixtures, skills, and runbook paths are present; no `Archive.zip`, secrets, `delivery/runs/`, PP-14 files, workflows, or product code are present.

- [x] **Step 2: Run the required delivery check.**

Run: `npm run delivery:check`

Expected: exit 0.

- [x] **Step 3: Run the required application checks.**

Run: `npm run typecheck && npm run lint && npm test && npm run build`

Expected: each command exits 0. Existing warnings may be reported, but no new failure may be reclassified as a pass.

- [x] **Step 4: Verify v1 preservation and v2 target identity.**

Run: `node scripts/delivery/validate-work-packet.mjs scripts/delivery/fixtures/valid-work-packet.json && node -e 'import("./scripts/delivery/fixtures/valid-v2-work-packet.json", { with: { type: "json" } }).then(({default: p}) => import("./scripts/delivery/lib/contracts.mjs").then(({ticketVersion}) => console.log(ticketVersion(p))))'`

Expected: the v1 CLI returns `{"valid":true}` and the v2 identity is based only on the packet, not `executionTarget`.

- [x] **Step 5: Record the handoff.** Report the commit, fresh check results, the required Cursor dashboard secret setup still needing manual value entry if not already present, and the explicit next gate: a fresh PP-14 packet must be marked Ready before any Cloud Agent run.
