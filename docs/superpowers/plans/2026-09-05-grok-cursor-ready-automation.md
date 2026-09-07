# Grok to Cursor Ready Automation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove that Leon can authorize one valid Space Tracker ticket in Notion and Grok can coordinate Cursor implementation, fresh verification, gated merge, deployment, live smoke, rollback when needed, and a non-technical receipt.

**Architecture:** `Space Tracker Product Manager` prepares product context and Draft work packets; `Space Tracker Delivery Manager` alone validates Leon-authorized Ready packets, claims them, and coordinates delivery. Cursor performs implementation and verification in separate fresh Cloud Agent runs. Repository validators and GitHub checks block delivery branches until the required independent evidence exists. Manual/on-demand dispatch is proven through four rungs before a quiet Ready-scanning routine is enabled for the Delivery Manager.

**Tech Stack:** Grok Bot, Grok skills/routines, Notion, Cursor Cloud Agents, GitHub Actions/API, Node.js ESM, repository `.agents/skills/`, Vercel, JSON evidence.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

**2026-09-07 topology amendment — USER APPROVED:** The pilot uses two persistent Grok Bots with different stable jobs. The Product Manager owns intent and Draft quality. The Delivery Manager owns Ready validation, locking, Cursor delegation, verification orchestration, retries, and receipts. Fresh Cursor agents implement and verify. Bot separation is for role/context clarity, not security; both Bots share Leon's Grok computer.

---

## Preconditions

These preconditions govern the full Plan 5 delivery ladder. The 2026-09-06 pre-Plan 2 documentation-only handoff is a separate bounded proof of source and native repo/branch routing; it does not require running this ladder and does not authorize its merge, deployment, routine, or other setup steps.

- Plans 1–4 have passed their exit gates.
- The Space Tracker Notion project has an approved repository/base branch, verified production/preview URLs, a selected deployment target, and a working kill switch.
- `npm run delivery:check` and the full application checks pass.
- GitHub can require the CI and delivery-verification checks before merge.
- Grok and Cursor pilot actions are limited by explicit Bot identity/remit, exact starting locations, and allowlists to the personal-project scope. The accepted shared user computer is not a security/isolation boundary; unrelated Code Heroes visibility alone is not a blocker.
- Start with the kill switch checked. Do not enable a routine in the first manual delivery.

### Task 1: Reconfirm the repository enforcement gate

- [ ] **Step 1: Verify Plan 3's independent-verification artifacts**

Run:

```bash
npm run delivery:check
test -f .github/workflows/delivery-verification.yml
test -f scripts/delivery/validate-verification.mjs
```

Expected: all commands exit `0`, and the workflow exposes the stable `delivery-verification` check for `leon/pp-` branches.

- [ ] **Step 2: Verify live branch protection from Plan 4**

Inspect the production branch's required checks and confirm both the existing CI suite and `delivery-verification` are enforced before autonomous merge. If either is absent, stop before creating the Grok Bot.

### Task 2: Configure the two Grok Bots and thin adapters

**External changes:** reconfigure the existing Space Tracker Bot, create one additional Bot, and save two thin adapter skills; no routine yet.

- [ ] **Step 1: Reconfigure the existing Delivery Bot**

Rename `Space Tracker Delivery` to `Space Tracker Delivery Manager`. Its profile must state the single outcome: deliver only Leon-authorized Ready Space Tracker work through immutable packets and independent evidence. Enable only the audited personal Notion control-plane pages, `ch-leon/space-tracker`, Cursor Cloud Agent delegation, and the selected Space Tracker hosting project when later required. It must not prepare product scope, mark `Ready`, implement code, accept its own unsupported claims, merge, deploy, or access/reuse unrelated projects.

Record its Bot ID/URL, exact remit, starting locations, enabled skills, allowlists, and observed connector scopes in `docs/operations/grok-portfolio/grok-cursor-verification.md`.

- [ ] **Step 2: Create the Product Manager Bot**

Name: `Space Tracker Product Manager`.

Its profile must state the single outcome: keep Space Tracker product context and Draft work ready for Leon's decisions. It may read/write only the audited Space Tracker Product Documents, Work Items in `Inbox`, `Draft`, or `Needs input`, and the registered `ch-leon/space-tracker` product/technical sources. It may turn Leon's rough ideas into Draft tickets and propose ACs, non-goals, dependencies, risks, and verification methods. It must not mark `Ready`, create a Delivery Run, dispatch Cursor, edit product code, merge, deploy, or access/reuse unrelated projects.

Record the same identity, remit, starting-location, skill, allowlist, and scope evidence as for the Delivery Manager.

- [ ] **Step 3: Save the Product Manager adapter**

Name: `Prepare Space Tracker work packet`.

The adapter must read the versioned `AGENTS.md`, `.agents/skills/packet-authoring/SKILL.md`, its two references, and the current workflow commit. It fetches the exact Space Tracker Project, Product Documents, decisions, dependencies, and Work Item; creates or refines only Draft-state content; labels every AC and non-goal; proposes the smallest question when intent is ambiguous; and returns a linked summary to Leon. It never computes authorization, sets `Ready`, claims work, creates a run, or delegates Cursor.

- [ ] **Step 4: Save the Delivery Manager adapter**

Name: `Deliver a Ready Space Tracker ticket`.

Its instructions must be a thin adapter with this ordered procedure:

1. Read the versioned `AGENTS.md`, `.agents/skills/claim-and-dispatch/SKILL.md`, `isolated-execution`, `verify-and-review`, `bounded-retry-and-debug`, `delivery-run`, packet/evidence references, and current workflow commit.
2. Fetch the exact Notion Work Item, Project, linked Product Documents, dependencies, and Active Run.
3. Exit silently if no item was explicitly supplied or no Ready item exists.
4. Reject unrelated-project scope, an active kill switch, non-Ready state, authorizer other than Leon's audited Notion user ID, missing authorization time, invalid AC readiness, incomplete fields, unresolved dependencies/decisions, unsupported executor/environment, or another active Space Tracker run.
5. Build canonical work-packet JSON and run `validate-work-packet.mjs` in a clean checkout at the declared workflow commit.
6. Atomically claim `ticket ID + packet hash`. If a matching run exists, link/report it and exit without creating another run.
7. Re-fetch the ticket. If source values differ, return it to Draft, clear authorization/dispatch fields, and explain the stale field.
8. Create one Queued Delivery Run and relate it as Active Run; then change the ticket to In progress.
9. Start one Cursor implementer run with the immutable packet, exact base commit, `isolated-execution`, and `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name.
10. Store the Cursor run identity/link and wait for PR/evidence or failure.
11. Start a distinct fresh Cursor verifier run with the packet, PR, exact head SHA, and `verify-and-review`; prefer the approved cheaper model when it can perform the required checks.
12. On FAIL, preserve the artifact and invoke `bounded-retry-and-debug` in a new attempt within the ticket's limits. Never overwrite a failed run.
13. On PASS, require CI and `delivery-verification`; GitHub performs only the already-authorized merge path.
14. Monitor deployment, run required smoke checks, invoke only an authorized rollback on live failure, validate the receipt, append the run result, and transition the ticket.
15. Never mark `Ready` or `Done` when required evidence is missing.

- [ ] **Step 5: Add exact failure routing**

The Delivery Manager adapter must map failure classes to states:

- invalid/missing product intent → Work Item `Needs input`, no Delivery Run when dispatch has not started;
- stale Ready snapshot → `Draft`, authorization cleared;
- duplicate dispatch → no state change, link existing run;
- implementation/verification/CI → `Blocked` after retry exhaustion, preserve PR/runs;
- deployment/smoke → rollback when authorized, then `Blocked` unless restored-and-retried successfully;
- budget/capability/access → `Blocked` with the smallest next action;
- kill switch → no new dispatch; active run stops at next safe boundary except restoration.

- [ ] **Step 6: Run Product Manager and Delivery Manager rehearsals**

With the seeded ticket still Draft and kill switch on, ask the Product Manager to prepare a preview packet. Then ask the Delivery Manager to deliver the same Draft item. Expected:

- the Product Manager may improve Draft content but creates no authorization, run, or Cursor agent;
- the Delivery Manager refuses dispatch because status and kill switch fail;
- no Notion status/dispatch/run changes;
- no Cursor run;
- the proposed packet fields exactly match Notion/Git;
- no unrelated-project source appears in accessed sources or logs.

Record evidence and any corrected adapter instruction.

### Task 3: Prove concurrency, staleness, and idempotency before real delivery

- [ ] **Step 1: Duplicate-trigger rehearsal**

On a non-production rehearsal copy or with dispatch disabled, invoke the same deterministic Ready snapshot twice. Expected: both calculate the same dispatch ID; at most one Delivery Run/agent is created; the second links and exits.

- [ ] **Step 2: Changed-ticket rehearsal**

Authorize a test snapshot, then change one hashed AC/scope field before dispatch validation. Expected: old hash rejected, status returns to Draft, authorization and lock cleared, zero Cursor runs.

- [ ] **Step 3: Kill-switch rehearsal**

With a valid Ready rehearsal ticket and kill switch checked, invoke delivery. Expected: no run/agent, ticket remains visible with a blocked-by-kill-switch explanation that does not clear Leon's content.

- [ ] **Step 4: One-active-run rehearsal**

Represent one active Space Tracker run, then present a second Ready ticket. Expected: second ticket is not dispatched and remains Ready/queued with a link to the active run.

- [ ] **Step 5: Record results**

In `docs/operations/grok-portfolio/grok-cursor-verification.md`, record object URLs, timestamps, expected/actual counts, screenshots, and PASS/FAIL for each rehearsal. Remove all fake/test authorizations and active locks afterward; preserve append-only rehearsal runs as Cancelled/Test-labelled evidence rather than deleting them.

### Task 4: Rung 1 — documentation-only end-to-end delivery

- [ ] **Step 1: Finalize the seeded pilot ticket**

The change must be small, useful, and documentation-only—for example, add a short repository page explaining how a non-developer reads a delivery receipt. Ensure ACs name exact file/result and verification commands. Environment remains Local; rollback is reverting the documentation commit.

- [ ] **Step 2: Leon authorizes Ready**

Leon sets Ready and authorization fields. Set Space Tracker kill switch off only after all preconditions pass.

- [ ] **Step 3: Invoke Grok manually**

Ask the Delivery Manager to deliver the exact Work Item URL. No schedule/routine is active.

Expected sequence:

- valid packet and deterministic dispatch ID;
- one Cursor implementer run and `leon/pp-...` branch;
- one PR containing the packet and implementation evidence;
- a separate Cursor verifier run adds `verification.json`;
- CI and delivery-verification checks pass;
- merge occurs only after both;
- no deploy/smoke is claimed for Local environment;
- valid receipt and Done transition.

- [ ] **Step 4: Reconcile evidence independently**

Compare Notion ticket/run with GitHub PR, commits, check URLs, agent run links, and receipt. A mismatch fails the rung even if the PR merged.

### Task 5: Rung 2 — low-risk visual preview delivery

- [ ] **Step 1: Create a real, bounded visual ticket**

Use one low-risk Space Tracker UI refinement already desired by Leon. Include objective viewport, contrast/layout condition, before/reference and after screenshot requirement, automated checks, and explicit out-of-scope boundaries. Environment `Preview`; production deployment is out of scope.

- [ ] **Step 2: Run the same manual path**

Expected: separate implementer/verifier, valid PR gate, Vercel preview at exact head commit, HTTP smoke PASS, browser evidence at the stated viewport, and a Preview receipt. The ticket is not marked Done until every Visual AC has explicit comparison evidence.

- [ ] **Step 3: Keep production unchanged**

Confirm production `/version.json` still reports its prior commit. Record this as an AC/evidence item.

### Task 6: Rung 3 — production delivery

- [ ] **Step 1: Create a low-risk production ticket**

Use a change that passed preview and declares production, live smoke steps, expected commit, rollback target/policy, audience/visibility, and no data migration.

- [ ] **Step 2: Leon authorizes the full path with Ready**

Confirm the immutable snapshot explicitly declares merge, production deploy, browser smoke, and rollback if smoke fails.

- [ ] **Step 3: Run the manual Delivery Manager path**

Expected: all PR gates pass; merged commit deploys; `/version.json` equals merge SHA; clean-browser PWA journey passes; Notion receipt matches provider/GitHub evidence; ticket becomes Done.

### Task 7: Rung 4 — controlled rollback rehearsal

- [ ] **Step 1: Use the safe rehearsal defined by Plan 4**

The ticket must authorize the exact reversible marker, current/restore versions, rollback action, smoke journey, and cleanup. It must not corrupt or delete user data.

- [ ] **Step 2: Prove failure detection and restoration**

Expected: forced safe smoke condition fails, Grok does not mark Done, authorized rollback executes, restored commit passes HTTP/browser smoke, auto-assignment state is restored deliberately, and the run is recorded as Rolled back/Blocked or successfully remediated according to the ticket.

- [ ] **Step 3: Close the safe rehearsal state**

Confirm production is on the intended known-good commit and no test marker remains unexpectedly.

### Task 8: Enable the quiet Ready-item routine

**External change:** one Grok routine owned by `Space Tracker Delivery Manager`.

- [ ] **Step 1: Check the manual ladder evidence**

All four rungs must PASS. Any missing/ambiguous receipt blocks routine creation.

- [ ] **Step 2: Create the routine from the proven saved skill**

Name: `Deliver Ready personal-project tickets`.

Schedule: use the lowest-frequency practical interval supported by Leon's plan for the pilot; record the actual interval in the verification report. The prompt must:

- invoke the saved delivery skill;
- query only `Status = Ready`, `AC readiness = Valid`, Space Tracker, kill switch off, no active dispatch;
- dispatch at most one item per run;
- sort Critical → High → Medium → Low, then oldest authorization first;
- remain silent when nothing is actionable;
- notify only on dispatch, completion, failure/rollback, blocked access/cost, or a product decision required from Leon;
- never move anything to Ready;
- never access Code Heroes.

- [ ] **Step 3: Test empty and duplicate scans**

Run once with no Ready item: expected no message and no writes. Run twice while one delivery is active: expected no second agent/PR/run.

- [ ] **Step 4: Test pause/kill behavior**

Check the project kill switch, then make a valid Ready test item. Expected: no dispatch. Pause the routine and verify its status in the Grok UI. Unpause only after recording PASS and clearing the test authorization.

### Task 9: Three-delivery reliability run and final handoff

**Files:**
- Modify: `docs/operations/grok-portfolio/grok-cursor-verification.md`

- [ ] **Step 1: Complete three consecutive real deliveries**

Each must include: exact ticket version, unique dispatch/run, distinct Cursor implementer/verifier, required checks, merge commit, correct environment evidence, receipt validation, and no manual code intervention.

- [ ] **Step 2: Audit negative guarantees**

Verify:

- zero duplicate PRs/runs;
- zero Done tickets with missing evidence;
- zero Ready transitions by Grok;
- zero Code Heroes access;
- zero leaked secrets;
- zero production commit mismatches;
- kill switch still works.

- [ ] **Step 3: Commit the final verification report**

```bash
git add docs/operations/grok-portfolio/grok-cursor-verification.md
git commit -m "docs(delivery): verify Grok to Cursor pilot"
```

- [ ] **Step 4: Final commands**

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check
git status --short
```

Expected: all checks exit `0`; only `Archive.zip` remains as the known unrelated untracked file.

### Exit gate

The pilot is complete only after three consecutive clean real deliveries and every design exit criterion passes. Do not add a second personal project, parallel dispatch, Claude executor, or GPT executor under this plan.
