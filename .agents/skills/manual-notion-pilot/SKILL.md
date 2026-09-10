---
name: manual-notion-pilot
description: Use when the Space Tracker Delivery Manager is explicitly asked to dispatch PP-4 through the approved, manually serialized Notion-only pilot.
---

# Manual Notion-only pilot

## Boundary

This is a narrow bootstrap exception for the exact PP-4 Work Item:
`https://app.notion.com/p/3d60870d4c4481b18598ceeb1980908f`.
Use it for one current interactive Delivery Manager invocation only.
No schedule, routine, parallel trigger, or auto routing is allowed. It applies only to the allowlisted
`https://github.com/ch-leon/space-tracker` repository, PP-4's exact approved base commit,
and its Local documentation-only scope. Never use it for another ticket or project.

Notion edits are not transactional. This exception is acceptable only because one
Delivery Manager invocation is manually serialized for this exact pilot. It is not
authorization for unattended or multi-coordinator operation. The strict production
`claim-and-dispatch` path remains unchanged and OFF.

## Preflight: stop before writing unless every check passes

Re-fetch the Space Tracker project, PP-4, its approved sources, and Delivery Runs. Confirm:

- the project kill switch is exactly `OFF`;
- PP-4 is `Ready`, with Ready authorized by the canonical Leon Notion user;
- Leon's Ready field plus the explicit current manual invocation authorizes this pilot;
- there is no active Space Tracker Delivery Run;
- repository, branch, base commit, source versions, and Local documentation-only scope
  exactly match PP-4; and
- this is the only current Delivery Manager invocation for the pilot.

Do not invent Leon's approval time. Record the Delivery Manager's exact UTC claim/start time
in the Delivery Run and label it as claim time, not Leon's approval time. A missing,
stale, ambiguous, or conflicting value blocks the attempt with no Notion write and no
Cursor session.

## Serialized claim

1. Materialize and validate PP-4's current immutable packet. Compute its ticket version
   and deterministic `dispatchId = <ticket.id>:<ticket.version>` without changing approved scope.
2. Re-check the preflight immediately before writing.
3. Create exactly one Delivery Run for PP-4 and this dispatch ID, including the exact UTC
   claim/start time. Then set PP-4 to `In Progress`, write the same Active dispatch ID,
   and record its ticket version. Complete both Notion changes before starting Cursor.
4. Re-fetch Notion. Continue only if exactly one active matching run exists, PP-4 is
   `In Progress`, the ticket carries this invocation's dispatch ID and version, the project
   kill switch remains `OFF`, the canonical Leon Notion user is unchanged, and the
   repository, branch, base commit, source versions, and Local documentation-only scope still match.

Because Notion cannot make step 3 atomic, any partial update, duplicate, mismatch, or
conflict must block before Cursor starts. Preserve the observed state and report the exact
reconciliation needed; do not overwrite a run, create a replacement run, or guess which
write won.

## Execution and verification limits

After the continuity gate passes:

- start one cheaper capable implementer session in an isolated workspace at the exact base;
- after implementation ends, start one separate cheaper capable verifier session;
- allow at most 60 total minutes across those two sessions;
- use only the approved packet and required repository checks; and
- keep all evidence and failed outcomes visible.

No automatic retry is permitted. Stop after either session fails, times out, or reaches the
limit and ask Leon for a fresh decision. No automatic merge or deploy is permitted.
Leon must approve any later merge after the separate verifier returns `PASS`.

This skill never marks a ticket `Ready`, changes product intent, weakens verification,
touches Code Heroes, enables a routine, or enables the strict production dispatcher.
