# PP-9 Live Base Guard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove PP-9's self-invalidating literal base SHA while requiring its Leon-authorized base to equal current `origin/main` at claim time.

**Architecture:** Keep the existing manual pilot as a documentation-enforced, fail-closed exception. The regression test defines the live-base invariant; the repository skill and operator guide then state the same check at initial preflight and immediately before the serialized Notion claim.

**Tech Stack:** Markdown repository guidance, Node.js built-in test runner, existing Space Tracker delivery checks.

---

### Task 1: Replace the literal PP-9 base with a live-base invariant

**Files:**
- Modify: `scripts/delivery/tests/manual-notion-pilot.test.mjs`
- Modify: `.agents/skills/manual-notion-pilot/SKILL.md`
- Modify: `docs/operations/grok-portfolio/operator-quickstart.md`

- [ ] **Step 1: Write the failing regression assertions**

Update the first manual-pilot test so it requires these fragments in the skill and operator guide:

```js
"refs/remotes/origin/main"
"Leon-authorized base commit"
"immediately before the Notion claim"
```

Add assertions that neither PP-9 boundary contains the superseded literal SHA:

```js
assert.doesNotMatch(skill, /PP-9:[\s\S]*270cad93e66fa23176e00ffb299b8611090bba67/);
assert.doesNotMatch(operator, /PP-9 uses `270cad93e66fa23176e00ffb299b8611090bba67`/);
```

- [ ] **Step 2: Run the focused test and verify RED**

Run:

```bash
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs
```

Expected: FAIL because the live-base wording is absent and the old SHA remains embedded.

- [ ] **Step 3: Implement the minimal guidance change**

In `.agents/skills/manual-notion-pilot/SKILL.md`:

- retain PP-4's fixed historical base;
- identify PP-9 by its exact Notion URL and Local C1 scope without a literal SHA;
- require the PP-9 Leon-authorized base commit to be 40 lowercase hexadecimal characters and exactly equal resolved `refs/remotes/origin/main` at preflight;
- repeat that equality check immediately before the serialized Notion claim; and
- state that the Delivery Manager must stop without updating the approved base when the ref is missing or mismatched.

In `docs/operations/grok-portfolio/operator-quickstart.md`, mirror the same operator-facing boundary and both equality checks. Preserve every existing kill-switch, single-run, verification, timeout, retry, and merge restriction.

- [ ] **Step 4: Run the focused test and verify GREEN**

Run:

```bash
node --test scripts/delivery/tests/manual-notion-pilot.test.mjs
```

Expected: 4 tests pass and 0 fail.

- [ ] **Step 5: Run the complete repository gate**

Run:

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test -- --run
npm run build
git diff --check
```

Expected: every command exits 0. Existing expected React test stderr and the Vite chunk-size warning do not count as failures.

- [ ] **Step 6: Commit the implementation**

Stage only the three implementation paths and commit:

```bash
git add .agents/skills/manual-notion-pilot/SKILL.md \
  docs/operations/grok-portfolio/operator-quickstart.md \
  scripts/delivery/tests/manual-notion-pilot.test.mjs
git commit -m "fix(delivery): bind PP-9 to live main base"
```

- [ ] **Step 7: Obtain independent review and merge through GitHub**

Push `leon/pp9-live-base-guard`, open a PR to `main`, require both GitHub checks plus an independent reviewer `PASS`, then squash-merge. Do not alter the PP-9 Notion Work Item until the merge commit is known.

- [ ] **Step 8: Reconcile PP-9 for final authorization**

After merge, update only PP-9's Base commit property and matching body reference to the resulting `origin/main` SHA, keep it `Draft`, clear stale Ready authority, and verify zero active Delivery Runs. Leon then sets the exact final packet to `Ready` with an exact UTC timestamp.
