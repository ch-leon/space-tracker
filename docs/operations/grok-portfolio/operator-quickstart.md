# Space Tracker Delivery Operator Quickstart

This guide explains the essential roles and gates for operating the Space Tracker delivery pipeline, designed for non-developer operators and Delivery Managers. Today, only the explicitly invoked, manually serialized PP-4 and PP-9 Notion pilots are operational, one ticket at a time. The strict transaction-capable `claim-and-dispatch` production path remains unavailable and `OFF`; do not use this guide to start unattended, scheduled, parallel, or non-allowlisted delivery.

---

## Current Pilot Boundary

The temporary manual exception is allowlisted to all of these exact facts:

- **Work Item:** either [PP-4 in Notion](https://app.notion.com/p/3d60870d4c4481b18598ceeb1980908f) or [PP-9 in Notion](https://app.notion.com/p/3dc0870d4c4481139595d6b2f141d212), never both in one invocation
- **Repository:** `https://github.com/ch-leon/space-tracker`
- **Approved base commit:** PP-4 uses fixed historical commit `419a1c16e924b675d7a9584f3bc7b6984a8a8aa9`; the PP-9 Work Item supplies its Leon-authorized base commit as a 40-character lowercase hexadecimal value, with Local C1 Climb engine foundations plus required append-only evidence scope only. Resolve `refs/remotes/origin/main` independently only as a comparison; it is not the authority.
- **Environment and scope:** PP-4 is `Local`, documentation-only; PP-9 is `Local`, C1 Climb engine foundations plus required append-only evidence
- **Operation:** one explicitly requested, manually serialized Delivery Manager invocation

Any different ticket, repository, base, environment, scope, scheduled trigger, parallel coordinator, or unattended route is outside this exception and must stop before writing to Notion or starting Cursor.

---

## Product Manager Role

The **Product Manager** (Leon) is responsible for translating user needs and business goals into approved intent.

**Key responsibilities:**
- Author or refine the initial product specification in Notion (Draft state)
- Define the scope, acceptance criteria, and verification methods for each work packet
- Approve the final packet by setting it to `Ready` in Notion with Leon's canonical identity and an exact UTC authorization timestamp. This authorizes only the delivery path declared by that exact packet and version
- Approve any scope changes or new out-of-packet requests (new cloud resources, credential-scope changes, destructive remote actions, production data migrations)

**What the Product Manager does NOT do:**
- Implement code
- Self-verify work or approve their own implementation
- Mark work as Done (that happens after deployment and receipt)

---

## Delivery Manager Role

The **Delivery Manager** (distinct agent) orchestrates the work packet through its full lifecycle: validation, dispatch, implementation, verification, merge, deployment, smoke, and rollback.

**Key responsibilities:**
- Validate the work packet (ensure it is complete, immutable, and `Ready`)
- Dispatch the packet to an isolated implementation run
- Monitor implementation, verification, and merge gates
- Orchestrate deployment and smoke checks
- Record evidence, receipt, and rollback paths
- Ensure all required checks pass before merge
- Track and prevent retries outside the bounded cost and attempt limits

**What the Delivery Manager does NOT do:**
- Implement or write code
- Self-verify (verification is a fresh, separate run)
- Make product decisions or approve scope changes (that is the Product Manager)
- Merge PRs or deploy (those are downstream gates)

---

## Manual PP-4 / PP-9 Claim Sequence

Before starting Cursor, the Delivery Manager must complete this sequence in order:

1. Re-fetch the Space Tracker project, the selected allowlisted Work Item, its approved sources, and Delivery Runs. Confirm the Notion Kill switch is `OFF`, the selected Work Item is `Ready` with Leon's canonical identity, no Space Tracker run is active, and this is the only current Delivery Manager invocation for the pilot. For PP-9, resolve `refs/remotes/origin/main` independently and require the PP-9 Work Item's Leon-authorized base to be 40 lowercase hexadecimal characters and exactly equal to that resolved ref; the Work Item remains authoritative. If the ref is missing or mismatched, stop without changing the approved base.
2. Materialize and validate the current immutable packet. Compute its ticket version and `dispatchId = <ticket.id>:<ticket.version>` without changing approved scope.
3. Re-check every preflight value immediately before the Notion claim. For PP-9, resolve
   `refs/remotes/origin/main` and require its resolved value to exactly equal the
   Leon-authorized base commit from the Work Item (40 lowercase hexadecimal characters);
   the Work Item remains authoritative and the ref is only an independent comparison.
   If the ref is missing or mismatched, stop without changing the approved base.
4. Create exactly one Delivery Run with the exact UTC claim/start time. Then set the selected Work Item to `In progress` and write the same dispatch ID and ticket version to it. Complete both Notion writes before starting Cursor.
5. Re-fetch Notion. Continue only when exactly one matching run exists, the selected Work Item is `In progress`, the dispatch ID and version match, the Kill switch remains `OFF`, and all identity, source, base, scope, and concurrency checks still pass.

If either write is partial, duplicated, stale, or inconsistent, stop before Cursor. Preserve what happened and report the exact mismatch; never overwrite a run or guess which value is authoritative.

---

## Leon-Only Ready Authorization

The **`Ready` status**, Leon's canonical Notion identity, and the exact UTC authorization timestamp on the current work packet form the recorded human approval for that exact packet and version. They authorize:

1. Implementation in an isolated Cursor run
2. Independent verification in a fresh, separate Cursor run
3. Merge (after all CI and review gates pass)
4. Deployment through the declared delivery path
5. Smoke checks on the deployed commit or version
6. Receipt recording in Notion

For the temporary PP-4 and PP-9 manual pilots, Leon's explicit current manual invocation is also required before dispatch, and Leon makes the later merge decision after independent verification returns `PASS`. The Delivery Manager records its own exact UTC claim/start time separately; it must never invent or relabel Leon's authorization time.

**Important:** `Ready` does NOT bypass:
- Required CI checks (typecheck, lint, test, build, delivery:check)
- Fresh-context independent verification
- Risk review (high-risk work requires the deep-review panel)
- Evidence and rollback policies

**When is separate Leon approval still required?**
- New or undeclared cloud resources or costs
- Credential-scope changes
- Destructive remote actions
- Production data migrations
- Anything outside the approved packet scope

---

## Kill-Switch Gate

The project **Kill switch** is the emergency control for delivery dispatch.

**Location:** the Space Tracker record in Notion's `Active Projects` database — `Kill switch` field

**What it does:**
- `OFF` permits an otherwise valid manual pilot dispatch
- `ON` prevents any new claim or dispatch
- An already-active run is not automatically interrupted: it may remain active only under an explicit recoverable-state policy, or be terminalized with revision-checked state and truthful evidence. The switch never erases its evidence
- It acts as an emergency brake if critical issues are discovered or the delivery pipeline is unreliable

**Who activates it:**
- Leon can set it to `ON` at any time; the Delivery Manager may also fail closed by stopping dispatch when the value is unavailable or unsafe
- Typically used when a deployed change causes production impact or when the delivery system itself has a critical flaw

**Recovery:**
- Leon sets the Notion `Kill switch` back to `OFF` after the issue is understood
- Revalidate the packet, authorization, project state, active runs, and limits before resuming
- `.agent-loop/project.yml` keeps legacy automatic merge disabled with `auto_merge_enabled: false`; it is not the live Notion dispatch switch

---

## One-Active-Run Rule

Only **one Space Tracker delivery run is active at a time across the project** during the pilot.

**Rule:**
- A different active Space Tracker run blocks dispatch, even when it belongs to another packet
- One Delivery Run may move from implementation to verification, but the implementer session must finish before the fresh verifier session starts
- If a previous run failed, retry must use a fresh workspace on a new branch: `leon/pp-<ticket-id>-<slug>-attempt-<N>`
- Each retry attempt is a new isolated branch and new run; prior runs and PRs are preserved and never overwritten

**Why this matters:**
- Prevents conflicting changes from multiple runs
- Ensures clear evidence and rollback paths
- Makes failure diagnosis deterministic

**Retry policy:**
- The normal contract may authorize one bounded automatic retry when the immutable Leon-authorized packet, version, base, scope, and sources are unchanged and a valid append-only `retryAuthorization` exists
- The current Work Item moves from `Blocked` to `In progress` for that new attempt; it is not falsely marked `Ready` again
- The temporary PP-4 / PP-9 manual exception still stops after a failed or timed-out session and requires a new explicit manual invocation until that exception is updated and tested
- Retries must remain within bounded attempt count, cost limits, and applicable runtime limits
- A retry never rewrites a prior run, artifact, or PR

---

## Separate Implementer vs. Verifier Cursor Runs

Implementation and verification happen in **two independent Cursor runs** with fresh identities and contexts. They may use the same user-scoped computer, but they must not reuse the same agent session or implementation workspace, and the verifier must not have participated in the implementation.

**Implementation run:**
- Executes code changes based on the approved work packet
- Runs required checks locally
- Creates the PR with commits and evidence
- Does NOT self-verify or approve its own work

**Verification run (fresh context):**
- Starts in a completely new workspace, independent of the implementation run
- Reviews the exact produced commit from the PR
- Reruns all required checks and verification tests
- Maps every acceptance criterion to objective evidence
- Issues a strict `PASS` or `FAIL` verdict—never approves its own work

For each temporary PP-4 or PP-9 manual pilot invocation, the implementation and verification sessions have a combined hard limit of 60 minutes. If either session fails, times out, or the combined limit is reached, stop and preserve the evidence; do not silently continue or extend the limit.

**Why separate runs?**
- Prevents conflict-of-interest (implementer cannot approve itself)
- Ensures fresh eyes catch issues the implementer might miss
- Provides independent evidence for audit and rollback

---

## Required Evidence and Receipt

Every completed work packet must produce:

### 1. **Committed Portable Packet and Verification Artifacts**

**Location:** `delivery/runs/<safe-dispatch-id>/`
- `work-packet.json` — the exact immutable packet that was dispatched
- `implementation.json` — the implementer's identity, exact commits, changed paths, checks, and evidence
- `implementation.json.sha256` — the SHA-256 sidecar binding the canonical implementation evidence bytes
- `verification.json` — the independent verifier's assessment, acceptance-criteria results, and verdict (PASS or FAIL)

**Naming:** `<safe-dispatch-id>` = `<ticket.version>-attempt-<delivery.attempt>`, e.g., `4b6c12e87cc615f0b914900be2804cfad3bf88089f01efeb74d51bde89227439-attempt-1`

### 2. **Legacy/Linked Summary Record**

**Location:** `.agent-loop/runs/<run-id>/`
- References the portable artifacts (does not duplicate them)
- Includes run trace, verification report, and risk assessment
- Each attempt gets its own directory; prior runs are never rewritten

### 3. **GitHub Evidence**

- **Branch:** use `leon/pp-<ticket-id>-<slug>` (or `-attempt-<N>` for retries) unless an integration requires its exact generated branch name, in which case preserve that generated name
- **PR:** linked to the work packet with title/body referencing ticket ID and version
- **Commits:** with descriptive messages and accurate authorship
- **CI logs:** all required checks passing before merge

### 4. **Notion Receipt (append-only)**

**When:** after merge, deployment, and smoke checks
- Links to authoritative GitHub PR, run artifacts, and hosting evidence
- Plain-language description of the observable product or operational outcome
- Final status: `Done` (after all deferred criteria convert to actual `PASS`)

**Never rewrite evidence:**
- A successful completed attempt requires the full portable artifact set and terminal receipt described above
- An early failed or timed-out attempt preserves every artifact it produced plus its append-only failure record; it must never fabricate missing success evidence or a completed receipt
- Failed deployments are recorded with the failed and restored versions
- Failed verifications remain on record and must be remediated in a bounded new attempt
- All prior runs are preserved with clear audit trails

---

## Merge Approval and Gate

**Merge requires:**

1. ✓ All required CI checks pass (`npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`)
2. ✓ Independent verification returns `PASS` (fresh run, not the implementer)
3. ✓ Risk review is complete (high-risk work receives deep-review panel assessment)
4. ✓ No blockers from the verifier

**Who authorizes merge?**
- In the normal trusted contract, Leon's recorded `Ready` authorization covers the merge path declared by the unchanged packet; no second prompt is required after every gate passes
- In the current temporary PP-4 / PP-9 manual pilot, merge is not automatic: Leon makes the later merge decision after the independent verifier returns `PASS`
- Neither path permits an agent to bypass a failed verifier, changed packet, stale base, risk requirement, or missing evidence

**After merge:**
- Deployment proceeds through the delivery path already declared and authorized by the unchanged `Ready` packet
- Separate Leon approval is required only for new or undeclared cloud resources or costs, credential-scope changes, destructive remote actions, production data migrations, or other out-of-packet work
- Smoke checks convert any deferred Preview/Production `Live` criteria to actual `PASS`
- Receipt is recorded in Notion
- Work packet transitions to `Done`

**If merge is blocked:**
- The verifier records the reason (a defect, missing evidence, or non-compliance with the packet)
- The implementer is notified and can attempt remediation or a fresh attempt
- The Work Item remains `Blocked` unless the unchanged packet qualifies for the normal trusted bounded-retry route with a valid `retryAuthorization`
- The current PP-4 / PP-9 manual exception requires Leon to explicitly invoke any retry until that exception is separately updated and tested

---

## Quick Reference: Gate Summary

| Stage | Gate | Owner | Requirement |
|-------|------|-------|-------------|
| **Authoring** | Packet validation | Delivery Manager | Packet must be complete, immutable, and have all required fields |
| **Authorization** | Ready status | Leon (Product Manager) | Packet must be explicitly set to `Ready` in Notion |
| **Implementation** | Isolated run | Implementer (Cursor) | Fresh workspace, exact base commit, one active run |
| **Verification** | Fresh-context review | Verifier (Cursor) | Independent run, reruns all checks, strict PASS/FAIL verdict |
| **Merge** | Verification and authority | Leon | Delivery Manager coordinates and reconciles only. Normal trusted path uses the unchanged packet's `Ready` authorization after all gates pass; PP-4 / PP-9 require Leon's later merge decision |
| **Deployment** | Declared path / outward-action gate | Leon | Delivery Manager coordinates and reconciles only. Declared deployment is covered by `Ready`; Leon separately approves only new resources, costs, credential changes, destructive actions, migrations, or out-of-packet work |
| **Smoke** | Live criterion check | Recipient (Verifier or Operator) | Deferred Preview/Production criteria convert to PASS |
| **Receipt** | Completion and recording | Delivery Manager | Evidence and outcome recorded in Notion; work transitions to Done |

---

## Troubleshooting

**Q: Can I retry a failed run without Leon marking Ready again?**
A: In the normal trusted contract, yes—once for the current policy—when the immutable packet, version, base, scope, and sources are unchanged, the immediately prior verifier recorded `FAIL`, and a valid append-only `retryAuthorization` proves the retry remains within its attempt, cost, and runtime limits. The new attempt uses a fresh run, branch, workspace, PR, and evidence directory while preserving the original `Ready` authorization and all prior evidence. The current temporary PP-4 / PP-9 manual exception still requires Leon to explicitly invoke the retry; it must not retry silently.

**Q: What if the verifier finds a blocker?**
A: The Work Item is set to `Blocked` and the failure remains recorded. The normal trusted path may use its valid bounded `retryAuthorization` for an unchanged packet. The current PP-4 / PP-9 manual exception stops and asks Leon to explicitly invoke the retry.

**Q: Can the implementer also verify their own work?**
A: No. Verification must use a fresh, separate Cursor identity and context, and the verifier must not have participated in implementation. The two runs may use the same user-scoped computer, but not the same agent session or implementation workspace.

**Q: What counts as evidence for an acceptance criterion?**
A: Depends on the criterion type:
- **Automated:** CI check that runs and passes
- **Visual:** Screenshot or recording showing the feature or fix
- **Live:** An observed journey in Local, or a deployment smoke check on Preview/Production (the latter may be deferred to the post-merge receipt gate)

**Q: What if deployment fails after merge?**
A: Stop or roll back according to the packet's rollback policy. Record the failed version and restored version. Do not conceal the failure by rewriting evidence. The receipt is updated to reflect the rollback, and the Work Item may be moved to `Blocked` pending Leon's decision on next steps.

---

## Next Steps

1. **For Product Managers:** Author or refine the work packet in Notion and set it to `Ready` when complete.
2. **For Delivery Managers:** Validate the packet, dispatch it to an implementation run, and monitor all gates.
3. **For Implementers:** Check out the exact base commit, implement changes on the isolated branch, and run all required checks before handing off to verification.
4. **For Verifiers:** Start fresh, rerun all checks, map every criterion to evidence, and issue a clear PASS or FAIL verdict.

---

**Document version:** PP-4 / PP-9 manual pilot allowlist, updated 2026-09-16
