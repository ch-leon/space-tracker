---
name: manual-notion-pilot
description: Use when the Space Tracker Delivery Manager is explicitly asked to dispatch one small Local Space Tracker ticket through the approved, manually serialized Notion-only pilot.
---

# Manual Notion-only pilot

## Boundary

This is a narrow bootstrap exception for exactly one selected Work Item related to the
Space Tracker Notion project
`https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac` per invocation. The
ticket may contain small product-code or documentation work only when its environment is
exactly `Local`, its risk is `Low` or `Medium`, and `intent.inScope` contains at most 12
exact implementation file paths. This temporary Cursor-only route requires contract v1;
provider-neutral contract v2 is outside the manual pilot. High-risk paths or work involving `.github/workflows/`,
`.env`, secrets, `supabase/`, migrations, authentication, RLS, payments, hosting,
deployment, production, destructive remote actions, or new cloud resources/costs are
outside this exception.

The selected Work Item supplies the Leon-authorized base commit: exactly 40 lowercase
hexadecimal characters. Resolve `refs/remotes/origin/main` independently only to compare
against that approved Work Item value; the ref is not the authority.

Use it for one current interactive Delivery Manager invocation only.
No schedule, routine, parallel trigger, or auto routing is allowed. It applies only to
`https://github.com/ch-leon/space-tracker` and the selected Work Item's exact approved base
and scope. Never use it for another project.

Notion edits are not transactional. This exception is acceptable only because one
Delivery Manager invocation is manually serialized for this exact pilot. It is not
authorization for unattended or multi-coordinator operation. The strict production
`claim-and-dispatch` path remains unchanged and OFF.

## Preflight: stop before writing unless every check passes

Re-fetch the Space Tracker project, the selected Work Item, its approved sources,
and Delivery Runs. Confirm:

- the project kill switch is exactly `OFF`;
- the selected Work Item is `Ready`, with Ready authorized by the canonical Leon Notion user;
- Leon's Ready field plus the explicit current manual invocation authorizes this pilot;
- there is no active Space Tracker Delivery Run;
- repository, branch, base commit, source versions, and approved Local scope exactly match
  the selected Work Item; the environment is exactly `Local`, risk is `Low` or `Medium`,
  there are at most 12 implementation paths, and no excluded high-risk path or action is
  present; and
- before any Notion write, every `intent.inScope` entry is one unique, normalized,
  exact repository-relative file path expected in the implementation commit, with no prose, no
  glob, no directory, and no delivery artifact; the packet and append-only evidence remain
  separately permitted delivery artifacts; and
- resolve `refs/remotes/origin/main` and require the Leon-authorized base commit
  to be 40 lowercase hexadecimal characters and exactly equal to that resolved ref; a
  missing or mismatched ref stops the attempt without changing the approved base; and
- this is the only current Delivery Manager invocation for the pilot.

Do not invent Leon's approval time. Record the Delivery Manager's exact UTC claim/start time
in the Delivery Run and label it as claim time, not Leon's approval time. A missing,
stale, ambiguous, or conflicting value blocks the attempt with no Notion write and no
Cursor session.

## Serialized claim

1. Materialize the selected Work Item's current immutable packet. Require the
   sorted `intent.inScope` values to equal the exact expected implementation path set before
   computing identity; stop on prose, a glob, a directory, a delivery artifact, duplication,
   or any missing or extra path. Compute its ticket version and deterministic
   `dispatchId = <ticket.id>:<ticket.version>` without changing approved scope. Write the
   packet to its intended canonical JSON path, then run
   `node scripts/delivery/validate-manual-pilot.mjs --packet <packet-path>`. A non-zero exit
   blocks before any Notion write or Cursor session.
2. Re-check the preflight immediately before the Notion claim. Resolve
   `refs/remotes/origin/main` again and require the same 40-character lowercase hexadecimal
   Leon-authorized base commit from the Work Item to exactly equal it; the Work Item
   remains authoritative and the ref is only an independent comparison. If the ref is
   missing or mismatched, stop without changing the approved base.
3. Create exactly one Delivery Run for the selected Work Item and this dispatch ID, including
   the exact UTC claim/start time. Then set the selected Work Item to `In Progress`, write the
   same Active dispatch ID, and record its ticket version. Complete both Notion changes before starting Cursor.
4. Re-fetch Notion. Continue only if exactly one active matching run exists, the selected Work Item is
   `In Progress`, the ticket carries this invocation's dispatch ID and version, the project
   kill switch remains `OFF`, the canonical Leon Notion user is unchanged, and the
   repository, branch, base commit, source versions, and approved Local scope still match.

Because Notion cannot make step 3 atomic, any partial update, duplicate, mismatch, or
conflict must block before Cursor starts. Preserve the observed state and report the exact
reconciliation needed; do not overwrite a run, create a replacement run, or guess which
write won.

## Execution and verification limits

After the continuity gate passes:

- start one cheaper capable Cursor implementer session in an isolated workspace at the exact base;
- after implementation ends, start one separate cheaper capable Cursor verifier session;
- allow at most 60 total minutes across those two sessions;
- use only the approved packet and required repository checks; and
- keep all evidence and failed outcomes visible.

No automatic retry is permitted. Stop after either session fails, times out, or reaches the
limit and ask Leon for a fresh decision. No automatic merge or deploy is permitted.
Leon must approve any later merge after the separate verifier returns `PASS`.

This skill never marks a ticket `Ready`, changes product intent, weakens verification,
touches Code Heroes, handles an excluded high-risk path/action, enables a routine, or
enables the strict production dispatcher.
