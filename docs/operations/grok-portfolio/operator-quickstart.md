# Space Tracker Delivery Operator Quickstart

This guide explains the essential roles and gates for operating the Space Tracker delivery pipeline, designed for non-developer operators and Delivery Managers.

---

## Product Manager Role

The **Product Manager** (Leon) is responsible for translating user needs and business goals into approved intent.

**Key responsibilities:**
- Author or refine the initial product specification in Notion (Draft state)
- Define the scope, acceptance criteria, and verification methods for each work packet
- Approve the final packet by setting it to `Ready` status—this is the only human gate that authorizes implementation, independent verification, merge, deployment, and smoke checks for the declared delivery path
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

## Leon-Only Ready Authorization

The **`Ready` status** on a work packet in Notion is the recorded human approval that authorizes:

1. Implementation in an isolated Cursor run
2. Independent verification in a fresh, separate Cursor run
3. Merge (after all CI and review gates pass)
4. Deployment through the declared delivery path
5. Smoke checks on the deployed commit or version
6. Receipt recording in Notion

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

The **autonomy kill-switch** is the override mechanism to halt autonomous delivery.

**Location:** `.agent-loop/project.yml` — `autonomyKillSwitch` field

**What it does:**
- When set to `off`, no agent can claim, dispatch, or continue a work packet
- Acts as an emergency brake if critical issues are discovered post-deployment or if the delivery pipeline is broken

**Who activates it:**
- Leon or the Delivery Manager can set it to `off` at any time
- Typically used when a deployed change causes production impact or when the delivery system itself has a critical flaw

**Recovery:**
- Set `autonomyKillSwitch` back to `on` after the issue is remediated
- The paused work packet retains its original `Ready` authorization

---

## One-Active-Run Rule

Only **one delivery run is active at a time** per work packet.

**Rule:**
- A work packet can have at most one active implementation run and one active verification run
- If a previous run failed, retry must use a fresh workspace on a new branch: `leon/pp-<ticket-id>-<slug>-attempt-<N>`
- Each retry attempt is a new isolated branch and new run; prior runs and PRs are preserved and never overwritten

**Why this matters:**
- Prevents conflicting changes from multiple runs
- Ensures clear evidence and rollback paths
- Makes failure diagnosis deterministic

**Retry policy:**
- Retry is authorized only if the immutable Leon-authorized packet, version, and sources are unchanged
- Retries must remain within bounded attempt count, cost limits, and applicable runtime limits
- A retry never rewrites a prior run, artifact, or PR

---

## Separate Implementer vs. Verifier Cursor Runs

Implementation and verification happen in **two independent Cursor runs** with **no shared context or access**.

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
- `verification.json` — the independent verifier's assessment, acceptance-criteria results, and verdict (PASS or FAIL)

**Naming:** `<safe-dispatch-id>` = `<ticket.version>-attempt-<delivery.attempt>`, e.g., `4b6c12e87cc615f0b914900be2804cfad3bf88089f01efeb74d51bde89227439-attempt-1`

### 2. **Legacy/Linked Summary Record**

**Location:** `.agent-loop/runs/<run-id>/`
- References the portable artifacts (does not duplicate them)
- Includes run trace, verification report, and risk assessment
- Each attempt gets its own directory; prior runs are never rewritten

### 3. **GitHub Evidence**

- **Branch:** `leon/pp-<ticket-id>-<slug>` (or `-attempt-<N>` for retries)
- **PR:** linked to the work packet with title/body referencing ticket ID and version
- **Commits:** with descriptive messages and co-author attribution
- **CI logs:** all required checks passing before merge

### 4. **Notion Receipt (append-only)**

**When:** after merge, deployment, and smoke checks
- Links to authoritative GitHub PR, run artifacts, and hosting evidence
- Plain-language description of the observable product or operational outcome
- Final status: `Done` (after all deferred criteria convert to actual `PASS`)

**Never rewrite evidence:**
- Failed deployments are recorded with the failed and restored versions
- Failed verifications remain on record and must be remediated in a bounded new attempt
- All prior runs are preserved with clear audit trails

---

## Leon-Required Merge Approval

**Merge requires:**

1. ✓ All required CI checks pass (`npm run delivery:check`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`)
2. ✓ Independent verification returns `PASS` (fresh run, not the implementer)
3. ✓ Risk review is complete (high-risk work receives deep-review panel assessment)
4. ✓ No blockers from the verifier

**Who approves merge?**
- **Leon** — the only human gate for merge
- Merge is NOT automatic, even when all gates pass
- Leon reviews the complete evidence before approving

**After merge:**
- Deployment proceeds through the declared delivery path (subject to Leon approval for outward actions)
- Smoke checks convert any deferred Preview/Production `Live` criteria to actual `PASS`
- Receipt is recorded in Notion
- Work packet transitions to `Done`

**If merge is blocked:**
- The verifier records the reason (a defect, missing evidence, or non-compliance with the packet)
- The implementer is notified and can attempt remediation or a fresh attempt
- The Work Item remains `Blocked` until Leon-authorized remediation is complete

---

## Quick Reference: Gate Summary

| Stage | Gate | Owner | Requirement |
|-------|------|-------|-------------|
| **Authoring** | Packet validation | Delivery Manager | Packet must be complete, immutable, and have all required fields |
| **Authorization** | Ready status | Leon (Product Manager) | Packet must be explicitly set to `Ready` in Notion |
| **Implementation** | Isolated run | Implementer (Cursor) | Fresh workspace, exact base commit, one active run |
| **Verification** | Fresh-context review | Verifier (Cursor) | Independent run, reruns all checks, strict PASS/FAIL verdict |
| **Merge** | Leon approval | Leon (Product Manager) | All checks pass, verification passes, Leon explicitly approves |
| **Deployment** | Outward-action gate | Leon (Product Manager) | Leon approves any new resources, credential changes, or destructive actions |
| **Smoke** | Live criterion check | Recipient (Verifier or Operator) | Deferred Preview/Production criteria convert to PASS |
| **Receipt** | Completion and recording | Delivery Manager | Evidence and outcome recorded in Notion; work transitions to Done |

---

## Troubleshooting

**Q: Can I retry a failed run without Leon marking Ready again?**
A: Yes, if the immutable packet, version, and sources are unchanged and the retry is within bounded limits. A new attempt uses a fresh branch (`-attempt-2`, `-attempt-3`, etc.) and workspace, but the original `Ready` authorization carries forward.

**Q: What if the verifier finds a blocker?**
A: The Work Item is set to `Blocked` and remains there. The issue must be remediated (either by the implementer or in a new attempt) before the Work Item can proceed. Leon is notified to decide on next steps.

**Q: Can the implementer also verify their own work?**
A: No. Verification must be in a fresh, separate Cursor run with no shared context. The implementer cannot approve their own work.

**Q: What counts as evidence for an acceptance criterion?**
A: Depends on the criterion type:
- **Automated:** CI check that runs and passes
- **Visual:** Screenshot or recording showing the feature or fix
- **Local:** Test result or manual reproduction on the development environment
- **Live:** Deployment smoke check on Preview or Production (may be deferred to post-merge receipt gate)

**Q: What if deployment fails after merge?**
A: Stop or roll back according to the packet's rollback policy. Record the failed version and restored version. Do not conceal the failure by rewriting evidence. The receipt is updated to reflect the rollback, and the Work Item may be moved to `Blocked` pending Leon's decision on next steps.

---

## Next Steps

1. **For Product Managers:** Author or refine the work packet in Notion and set it to `Ready` when complete.
2. **For Delivery Managers:** Validate the packet, dispatch it to an implementation run, and monitor all gates.
3. **For Implementers:** Check out the exact base commit, implement changes on the isolated branch, and run all required checks before handing off to verification.
4. **For Verifiers:** Start fresh, rerun all checks, map every criterion to evidence, and issue a clear PASS or FAIL verdict.

---

**Document version:** PP-4, ticket version `4b6c12e87cc615f0b914900be2804cfad3bf88089f01efeb74d51bde89227439`
