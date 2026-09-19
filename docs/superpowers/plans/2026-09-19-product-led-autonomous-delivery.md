# Product-Led Autonomous Delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the Space Tracker Product Manager authorise complete work, let the Delivery Manager execute it, and automatically merge only independently verified green changes without routine Leon approval.

**Architecture:** Preserve separation of duties: Product Manager owns product intent and `Ready`; fresh Cursor Auto agents implement and independently verify; Delivery Manager owns claim, orchestration, evidence, and gated merge. Repository rules remain the portable source of truth, while the two live Grok profiles are thin adapters. External or effectively irreversible actions remain explicit escalation points.

**Tech Stack:** Markdown repository contracts and skills, Node.js delivery validators/tests, Notion Work Items and Delivery Runs, Grok Bot profiles, Cursor Cloud Agents, GitHub pull requests and required checks.

---

## File map

- `AGENTS.md` — top-level authority, lifecycle, merge, and provider boundaries.
- `.agents/skills/packet-authoring/SKILL.md` — Product Manager authoring and `Ready` procedure.
- `.agents/skills/packet-authoring/references/work-packet.md` — packet lifecycle and authorisation semantics.
- `.agents/skills/manual-notion-pilot/SKILL.md` — current serialized Notion/Grok/Cursor execution path.
- `.agents/skills/claim-and-dispatch/SKILL.md` — strict dispatcher authority terminology.
- `.agents/skills/delivery-run/SKILL.md` — verifier and automatic merge rules.
- `.agents/skills/bounded-retry-and-debug/SKILL.md` — Product Manager reauthorisation after changed scope.
- `docs/operations/grok-portfolio/operator-quickstart.md` — operator-facing flow.
- `scripts/delivery/README.md` — executable delivery contract summary.
- `scripts/delivery/tests/manual-notion-pilot.test.mjs` — regression tests for bot authority and merge gates.
- Grok `Space Tracker Product Manager` profile — live Product Manager adapter.
- Grok `Space Tracker Delivery Manager` profile — live Delivery Manager adapter.
- Notion Space Tracker Work Items / Delivery Runs — authorising-role and evidence projection.

Historical audit documents and committed historical packets remain unchanged evidence.

### Task 1: Lock the new authority model into failing tests

**Files:**
- Modify: `scripts/delivery/tests/manual-notion-pilot.test.mjs`

- [ ] **Step 1: Replace the old manual-approval test with the autonomous authority assertions**

Replace `manual pilot has two-session time, retry, merge, and timestamp boundaries` with tests that require these exact operational fragments:

```js
test("manual pilot separates product authority, execution, verification, and merge", () => {
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "Space Tracker Product Manager",
    "request Cursor Auto",
    "one separate fresh Cursor Auto verifier",
    "60 total minutes",
    "independent verifier returns `PASS`",
    "required checks are green",
    "merge automatically",
    "A verifier `FAIL` must never merge",
    "exact UTC authorisation time",
  ]) assert.ok(skill.includes(fragment), fragment);

  assert.doesNotMatch(skill, /Leon must approve any later merge|No automatic merge/);
});

test("product manager can authorise Ready without becoming implementer or verifier", () => {
  const authoringSkill = readFileSync(authoringSkillUrl, "utf8");
  const packetReference = readFileSync(packetReferenceUrl, "utf8");
  const agents = readFileSync(agentsUrl, "utf8");

  for (const text of [authoringSkill, packetReference, agents]) {
    assert.match(text, /Space Tracker Product Manager/);
    assert.match(text, /mark(?:s| an item)? `Ready`/i);
    assert.match(text, /must not implement/i);
    assert.match(text, /must not verify/i);
  }

  assert.doesNotMatch(agents, /Leon-only `Ready`|Neither Grok Bot may mark `Ready`/);
  assert.doesNotMatch(packetReference, /Only Leon may move a Work Item to `Ready`/);
});
```

- [ ] **Step 2: Update existing continuity and base-authority assertions**

Change exact fragments such as `canonical Leon Notion user`, `Leon-authorized base commit`, and `Leon-Only Ready Authorization` to role-correct phrases:

```js
"authorising role is exactly `Space Tracker Product Manager`"
"Product-Manager-authorised base commit"
"Product Manager Ready Authorization"
```

Keep the exact-current-`origin/main`, one-active-run, kill-switch, path-integrity, packet-hash, and no-merge-on-FAIL assertions unchanged.

- [ ] **Step 3: Run the focused tests and confirm the intentional failure**

Run:

```bash
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs
```

Expected: FAIL because current guidance still says Leon-only `Ready`, cheaper named models, and manual merge approval.

- [ ] **Step 4: Commit the red test checkpoint**

```bash
git add scripts/delivery/tests/manual-notion-pilot.test.mjs
git commit -m "test(delivery): define product-led authority"
```

### Task 2: Transfer `Ready` authority to Product Manager

**Files:**
- Modify: `AGENTS.md`
- Modify: `.agents/skills/packet-authoring/SKILL.md`
- Modify: `.agents/skills/packet-authoring/references/work-packet.md`

- [ ] **Step 1: Rewrite the top-level authority contract**

Make these rules explicit in `AGENTS.md`:

```markdown
- The Space Tracker Product Manager may authorise and mark a complete current packet `Ready`, including large or High-risk repository work. Size is not an approval boundary; decomposition is a risk-control decision.
- Product Manager `Ready` authorises the packet's declared implementation, independent verification, merge, deployment, smoke, rollback, and receipt path.
- The Product Manager must not implement or verify product code. The Delivery Manager must not change product intent or verify its own orchestration.
- Leon is consulted only for undeclared new spend, credential/account/permission changes, destructive remote actions, production data migrations without proven rollback, or unresolved material privacy, legal, or family-policy decisions.
- A verifier `FAIL` or red required check is never mergeable. A fresh verifier `PASS` plus green required checks authorises the Delivery Manager to merge automatically.
```

Replace every active Leon-only `Ready`, reauthorisation, and routine-merge statement in `AGENTS.md`. Preserve the kill switch, one-active-run rule, exact base, immutable packets, bounded retries, independent verification, append-only evidence, rollback, and external-action escalation.

- [ ] **Step 2: Give packet authoring an executable Ready procedure**

In `.agents/skills/packet-authoring/SKILL.md`, replace the Draft-only ending with:

```markdown
6. When every completeness check passes, re-fetch the Work Item and `origin/main`, record authorising role `Space Tracker Product Manager`, the connected account identity, strict UTC authorisation time, exact base commit, packet version, and dispatch identity, then set the exact snapshot to `Ready`.
7. Hand the linked Ready item to Space Tracker Delivery Manager. Never create a Delivery Run, claim, implement, verify, merge, or deploy from the Product Manager role.
```

Require `Needs input` rather than `Ready` when intent, evidence, dependencies, rollback, external authority, or current base cannot be resolved.

- [ ] **Step 3: Update the packet lifecycle reference**

In `.agents/skills/packet-authoring/references/work-packet.md`:

- replace Leon-only lifecycle text with Product Manager authorisation;
- define `ticket.authorizedBy` as the connected account principal and require the Work Item / Delivery Run to record authorising role `Space Tracker Product Manager` plus a bot conversation/run reference when available;
- retain exact UTC `authorizedAt`, immutable version/hash, and changed-snapshot reauthorisation;
- state that account identity is not evidence of personal Leon review;
- retain backwards readability for historical packets.

- [ ] **Step 4: Run the focused tests**

```bash
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs scripts/delivery/tests/contracts.test.mjs
```

Expected: authority assertions progress; any remaining failure names the delivery/merge text addressed in Task 3. Contract tests remain green because the packet JSON shape is unchanged.

- [ ] **Step 5: Commit the authority transfer**

```bash
git add AGENTS.md .agents/skills/packet-authoring/SKILL.md .agents/skills/packet-authoring/references/work-packet.md
git commit -m "feat(delivery): authorize Ready through product manager"
```

### Task 3: Enable gated automatic delivery and merge

**Files:**
- Modify: `.agents/skills/manual-notion-pilot/SKILL.md`
- Modify: `.agents/skills/claim-and-dispatch/SKILL.md`
- Modify: `.agents/skills/delivery-run/SKILL.md`
- Modify: `.agents/skills/bounded-retry-and-debug/SKILL.md`

- [ ] **Step 1: Update manual-pilot preflight and model routing**

Require a current Product Manager `Ready` record, exact `origin/main`, kill switch `OFF`, one active run, valid packet, declared risk policy, and external-action authority. Replace named cheap-model language with:

```markdown
- request Cursor Auto (`default`/`auto`) for one fresh isolated implementer;
- request Cursor Auto (`default`/`auto`) for one separate fresh verifier;
- record requested Auto routing and the model Cursor actually served;
- stop rather than silently selecting a named model when Auto is unavailable.
```

Remove the ticket-size and 12-path limits as authority gates. Keep exact normalized implementation paths and separately evaluate whether decomposition is required for safe verification. Allow High-risk repository work only when its rollback and verification plan are executable; keep undeclared external/irreversible actions blocked.

- [ ] **Step 2: Define the only automatic merge condition**

Add this exact rule to the manual pilot and delivery-run skill:

```markdown
After the fresh verifier returns `PASS`, re-fetch the exact PR head, required checks, packet hash, base ancestry, changed-path set, and kill switch. Merge automatically only when they still match and every required check is green. A verifier `FAIL`, red or missing required check, stale head/base, changed scope, missing evidence, or kill switch `ON` must never merge.
```

After merge, record the merge commit and complete only the packet's declared deployment, smoke, rollback, and append-only receipt path.

- [ ] **Step 3: Align strict dispatch and retry language**

In `claim-and-dispatch` and `bounded-retry-and-debug`:

- replace Leon authorisation with Product Manager authorisation;
- let Delivery Manager perform only bounded unchanged-packet retries;
- require Product Manager reauthorisation for changed scope, sources, base, risk, ACs, or hashed fields;
- preserve prior FAIL runs, branches, PRs, packets, and verification receipts;
- stop repeated identical failures instead of spending another attempt.

- [ ] **Step 4: Run focused delivery tests**

```bash
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs scripts/delivery/tests/workflow.test.mjs scripts/delivery/tests/retry.test.mjs scripts/delivery/tests/provenance.test.mjs
```

Expected: all selected tests PASS.

- [ ] **Step 5: Commit the delivery automation rules**

```bash
git add .agents/skills/manual-notion-pilot/SKILL.md .agents/skills/claim-and-dispatch/SKILL.md .agents/skills/delivery-run/SKILL.md .agents/skills/bounded-retry-and-debug/SKILL.md
git commit -m "feat(delivery): merge independently verified work automatically"
```

### Task 4: Align operator documentation

**Files:**
- Modify: `docs/operations/grok-portfolio/operator-quickstart.md`
- Modify: `scripts/delivery/README.md`

- [ ] **Step 1: Rewrite the operator journey**

Document this sequence:

```text
Idea -> Product Manager refines -> Product Manager Ready -> Delivery Manager claim
-> Cursor Auto implementer -> fresh Cursor Auto verifier
-> PASS + green checks -> Delivery Manager merge -> declared deployment/smoke/receipt
```

Document the no-merge path for `FAIL`, stale state, changed scope, red checks, kill switch, or missing evidence. State that Leon does not routinely authorise Ready or merge.

- [ ] **Step 2: Document external escalation and emergency control**

List the exact remaining Leon escalations: undeclared new spend, credential/account/permission changes, destructive remote actions, non-rollback production data migrations, and unresolved material privacy/legal/family-policy choices. Retain the kill-switch procedure.

- [ ] **Step 3: Verify stale active guidance is gone**

Run:

```bash
rg -n -i "Leon-only|Only Leon|Leon must approve any later merge|Neither Grok Bot may mark `Ready`|No automatic merge" AGENTS.md .agents/skills docs/operations/grok-portfolio/operator-quickstart.md scripts/delivery/README.md
```

Expected: no matches in active guidance. Historical specs, audits, and committed receipts may retain dated evidence.

- [ ] **Step 4: Commit documentation alignment**

```bash
git add docs/operations/grok-portfolio/operator-quickstart.md scripts/delivery/README.md
git commit -m "docs(delivery): explain autonomous product-led flow"
```

### Task 5: Update live Grok and Notion adapters

**Systems:**
- Grok Bot: `Space Tracker Product Manager`
- Grok Bot: `Space Tracker Delivery Manager`
- Notion: Space Tracker Work Items and Delivery Runs

- [ ] **Step 1: Update Product Manager profile**

Set the live profile to the repository contract: it may create/refine/prioritise tickets, decide routine product questions, record its role and strict UTC authorisation, mark a complete snapshot `Ready`, and hand it directly to Delivery Manager. It must not implement, self-verify, merge, deploy, or weaken evidence gates.

- [ ] **Step 2: Update Delivery Manager profile**

Set the live profile to accept Product Manager-authorised `Ready`, request Cursor Auto for both fresh runs, preserve bounded evidence, and merge automatically only after independent `PASS` plus green required checks and a final fresh-state check. It must refuse merge on every `FAIL`, stale state, red check, changed scope, invalid packet, or kill switch.

- [ ] **Step 3: Record authorising role in Notion**

Use existing Work Item / Delivery Run properties when available. If the current schema has no role field, add `Ready authority role` as text/select and `Ready authority reference` as URL/text. For bot-authorised tickets set:

```text
Ready authority role = Space Tracker Product Manager
Ready authority reference = the Grok conversation/run reference when available
Ready authorized at = strict UTC timestamp
```

Retain the connected Notion account identity separately; do not label the transition as Leon's personal review.

- [ ] **Step 4: Perform a no-code dry run**

Create or use one harmless documentation-only Draft. Confirm Product Manager can complete it, mark it `Ready`, and hand it to Delivery Manager without asking Leon. Stop before Cursor dispatch if a zero-cost dry-run boundary is available; otherwise use one bounded documentation-only implementation with Cursor Auto.

- [ ] **Step 5: Verify both outcomes**

For the green path, confirm independent `PASS` plus required green checks causes Delivery Manager merge and receipt without a Leon merge prompt. For the negative path, use a deliberately invalid fixture or dry-run state and confirm `FAIL` does not merge.

### Task 6: Full verification and integration handoff

**Files:**
- Verify all files changed in Tasks 1–4

- [ ] **Step 1: Run repository checks**

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check origin/main...HEAD
```

Expected: every command exits `0`; Vitest reports all test files and tests passing.

- [ ] **Step 2: Audit the final authority language**

```bash
rg -n -i "Leon-only|Only Leon|Leon must approve any later merge|Neither Grok Bot may mark `Ready`|No automatic merge" AGENTS.md .agents/skills docs/operations/grok-portfolio/operator-quickstart.md scripts/delivery/README.md
```

Expected: no matches in active guidance.

- [ ] **Step 3: Review exact changed files and commit history**

```bash
git status --short
git diff --stat origin/main...HEAD
git log --oneline origin/main..HEAD
```

Expected: only the approved authority design, plan, active guidance, delivery tests, and operational documentation are changed; historical packets and unrelated product code are untouched.

- [ ] **Step 4: Commit any final verification-only corrections**

```bash
git add AGENTS.md .agents/skills scripts/delivery docs/operations/grok-portfolio docs/superpowers/specs/2026-09-18-product-led-autonomous-delivery-design.md docs/superpowers/plans/2026-09-19-product-led-autonomous-delivery.md
git commit -m "chore(delivery): verify product-led autonomous flow"
```

Skip this commit when verification produces no file changes.

- [ ] **Step 5: Present integration options**

Report the branch, commits, checks, live Grok/Notion changes, dry-run evidence, and any remaining external escalation. Use the finishing-a-development-branch workflow to merge, open a PR, preserve, or discard the isolated worktree.
