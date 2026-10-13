---
name: manual-notion-pilot
description: Use when the Space Tracker Delivery Manager is explicitly asked to run one Product-Manager-authorised Local ticket through the serialized Notion delivery path.
---

# Manual Notion-only pilot

## Boundary

This is the serialized Space Tracker delivery path for exactly one selected Work Item from the Space Tracker Notion project `https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac` per invocation. It applies only to `https://github.com/ch-leon/space-tracker`, contract v1, Cursor, and the environment is exactly `Local`. No schedule, routine, parallel trigger, or auto routing is allowed. Never use it for another project or touch Code Heroes.

product-code or documentation work, including large or High-risk repository work, is allowed when the Product Manager has declared the risk and the verification and rollback plans are executable. Size is not an authority gate; decompose when that materially improves safe implementation or verification. External or effectively irreversible actions remain blocked here: undeclared new spend, credential/account/permission changes, destructive remote actions, production data migrations without proven rollback, and unresolved material privacy, legal, or family-policy decisions require Leon.

The selected Work Item supplies the Product-Manager-authorised base commit: exactly 40 lowercase hexadecimal characters. Resolve `refs/remotes/origin/main` independently only to compare against that approved Work Item value; the ref is not the authority.

Use it for one current interactive Delivery Manager invocation only. Notion edits are not transactional, so the Delivery Manager must serialize the claim and fail closed on any inconsistent re-read. The strict production `claim-and-dispatch` path remains unchanged and OFF.

## Preflight: stop before writing unless every check passes

Re-fetch the Space Tracker project, selected Work Item, approved sources, and Delivery Runs. Confirm:

- the project kill switch is exactly `OFF`;
- the selected Work Item is `Ready` and the authorising role is exactly `Space Tracker Product Manager`;
- the connected authorising account, exact UTC authorisation time, packet version, dispatch identity, and bot run/conversation reference when available are recorded;
- there is no active Space Tracker Delivery Run and this is the only current Delivery Manager invocation;
- repository, branch, base commit, source versions, declared Local scope, risk, rollback, and external-action authority match the Work Item;
- before any Notion write, every `intent.inScope` entry is one unique, normalized, exact repository-relative file path expected in the implementation commit, with no prose, no glob, no directory, no delivery artifact, and no secret-bearing `.env`, secrets, or credentials path; the packet and append-only evidence remain separately permitted delivery artifacts;
- resolve `refs/remotes/origin/main` and require the Product-Manager-authorised base commit to be 40 lowercase hexadecimal characters and exactly equal to that resolved ref; a missing or mismatched ref stops the attempt without changing the approved base; and
- the risk-specific verification plan and rollback policy are executable.

Do not invent an approval time. Preserve the exact UTC authorisation time and separately record the Delivery Manager's exact UTC claim/start time. A missing, stale, ambiguous, or conflicting value blocks the attempt with no Notion write and no Cursor session.

## Serialized claim

1. Materialize the selected Work Item's current immutable packet. Require the sorted `intent.inScope` values to equal the exact expected implementation path set before computing identity; stop on prose, a glob, a directory, a delivery artifact, duplication, or any missing or extra path. Compute its ticket version and deterministic `dispatchId = <ticket.id>:<ticket.version>` without changing approved scope. Write the packet to its intended canonical JSON path, then run `node scripts/delivery/validate-manual-pilot.mjs --packet <packet-path>`. A non-zero exit blocks before any Notion write or Cursor session.
2. Re-check the preflight immediately before the Notion claim. Resolve `refs/remotes/origin/main` again and require the same 40-character lowercase hexadecimal Product-Manager-authorised base commit from the Work Item to exactly equal it; the Work Item remains authoritative and the ref is only an independent comparison. If the ref is missing or mismatched, stop without changing the approved base.
3. Create exactly one Delivery Run for the selected Work Item and this dispatch ID, including the exact UTC claim/start time, authorising role, connected account, authorisation time, and bot reference. Then set the selected Work Item to `In Progress`, write the same Active dispatch ID, and record its ticket version. Complete both Notion changes before starting Cursor.
4. Re-fetch Notion. Continue only if exactly one active matching run exists, the selected Work Item is `In Progress`, the ticket carries this invocation's dispatch ID and version, the project kill switch remains `OFF`, the authorising role remains exactly `Space Tracker Product Manager`, and the repository, branch, base commit, source versions, and approved Local scope still match, including declared risk, rollback, and external-action authority.

Because Notion cannot make step 3 atomic, any partial update, duplicate, mismatch, or conflict must block before Cursor starts. Preserve the observed state and report the exact reconciliation needed; do not overwrite a run, create a replacement run, or guess which write won.

## Execution, verification, retry, and merge

After the continuity gate passes:

- request Cursor Auto (`default`/`auto`) for one fresh isolated implementer at the exact base;
- after implementation ends, request one separate fresh Cursor Auto verifier in a different session and workspace;
- record requested Auto routing and the model Cursor actually served; stop rather than silently selecting a named model when Auto is unavailable;
- allow at most 60 total minutes across the implementer and verifier sessions;
- use only the approved packet and required repository checks; and
- keep all evidence and failed outcomes visible.

The Delivery Manager may perform only a bounded unchanged-packet retry within the packet's attempt, cost, and runtime limits. Repeated identical failure, unknown outcome, changed scope, sources, base, risk, ACs, or any other hashed field stops the retry; the Space Tracker Product Manager must authorise the changed snapshot again. Preserve every prior run, branch, PR, packet, and verifier receipt.

After the fresh independent verifier returns `PASS`, re-fetch the exact PR head, required checks, packet hash, base ancestry, changed-path set, risk review, and kill switch; merge automatically only when they still match, the required checks are green, and High-risk deep-review evidence passes when applicable. A verifier `FAIL` must never merge. A red or missing required check, stale head/base, changed scope, missing evidence, missing or failed required risk review, or kill switch `ON` must never merge.

After merge, record the merge commit and complete only the packet's declared deployment, smoke, rollback, and append-only receipt path. This skill never marks a ticket `Ready`, changes product intent, implements or verifies code itself, weakens verification, touches Code Heroes, or enables a routine.
