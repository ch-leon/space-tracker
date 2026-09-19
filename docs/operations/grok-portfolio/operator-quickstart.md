# Space Tracker Delivery Operator Quickstart

The current pilot is a serialized Space Tracker delivery path: one Local Work Item and one active Delivery Run at a time. Product Manager owns intent and `Ready`; Delivery Manager owns claim, Cursor Auto orchestration, evidence, and gated merge. The strict transaction-capable `claim-and-dispatch` production path remains `OFF`; scheduled, parallel, Preview, Production, and unrelated-project delivery are outside this manual adapter.

```text
Idea -> Product Manager refines -> Product Manager Ready -> Delivery Manager claim
     -> Cursor Auto implementer -> fresh Cursor Auto verifier
     -> PASS + green checks -> Delivery Manager merge -> declared receipt path
```

## Current Pilot Boundary

- Project: [Space Tracker in Notion](https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac)
- Repository: `https://github.com/ch-leon/space-tracker`
- Work Item: one Product-Manager-authorised Local ticket per invocation
- Approved base: the Work Item supplies its Product-Manager-authorised base commit, which is 40 lowercase hexadecimal characters and must exactly match independently resolved `refs/remotes/origin/main`
- Scope: product-code or documentation at any declared risk, including large or High-risk repository work, when exact paths, risk-specific verification, and rollback are executable
- Contract: v1 for the current Cursor-only manual route
- Operation: one explicitly requested, serialized Delivery Manager invocation with no scheduled or parallel coordinator

Size and path count are not approval boundaries. Decompose only when it materially improves safe implementation or verification. The packet's `intent.inScope` remains an exact implementation-file allowlist: one unique normalized exact repository-relative file path per implementation file, with no prose, no glob, no directory, no delivery artifact, and no secret-bearing `.env`, secrets, or credentials path.

## Role Separation

The Space Tracker Product Manager:

- turns ideas into complete outcome, scope, non-scope, ACs, verification, risk, rollback, budget, and source records;
- re-fetches the current Work Item and `origin/main`, records the connected account, authorising role, exact UTC authorisation time, exact base, immutable version/dispatch identity, and bot reference when available;
- marks the exact snapshot `Ready`, including large or High-risk repository work; and
- must not implement or verify product code, claim a run, merge, deploy, or write the final receipt.

The Space Tracker Delivery Manager:

- validates and claims one current `Ready` packet, starts one fresh Cursor Auto implementer and one separate fresh Cursor Auto verifier, and preserves append-only evidence;
- may perform only a bounded unchanged-packet retry within declared attempt, cost, and runtime limits;
- merges automatically only after independent `PASS`, green required checks, and a final exact-state revalidation; and
- must not change product intent, implement code, or verify its own orchestration.

## Manual Local Claim Sequence

1. Re-fetch the Space Tracker project, the selected Work Item, its approved sources, and Delivery Runs. Confirm the kill switch is `OFF`, authorising role is `Space Tracker Product Manager`, the connected account and exact UTC authorisation are recorded, no Space Tracker run is active, and this is the only current Delivery Manager invocation. Resolve `refs/remotes/origin/main` and require the Product-Manager-authorised base commit to be 40 lowercase hexadecimal characters and exactly equal to the resolved ref. A missing or mismatched ref must stop without changing the approved base.
2. Materialize the immutable packet. Before any Notion write, require every `intent.inScope` entry to be one unique, normalized, exact repository-relative file path expected in the implementation commit, with no prose, no glob, no directory, and no delivery artifact. The packet and append-only evidence are separately permitted delivery artifacts. Compute `dispatchId = <ticket.id>:<ticket.version>` and run `node scripts/delivery/validate-manual-pilot.mjs --packet <packet-path>`. Any non-zero exit stops before Notion or Cursor.
3. Re-check every preflight value immediately before the Notion claim. Resolve `refs/remotes/origin/main` again and require the Product-Manager-authorised base commit from the Work Item to be 40 lowercase hexadecimal characters and exactly equal to it. If the ref is missing or mismatched, stop without changing the approved base.
4. Create exactly one Delivery Run with the exact UTC claim/start time, authorising role, connected account, authorisation time, packet identity, and bot reference. Then set the selected Work Item to `In progress` and record the same dispatch ID and ticket version before starting Cursor.
5. Re-fetch Notion. Continue only when exactly one active matching run exists, the Work Item is `In progress`, all identities still match, and the kill switch remains `OFF`. A partial, duplicate, stale, or inconsistent write blocks before Cursor and is preserved for reconciliation.

## Product Manager Ready Authorization

Product Manager `Ready` authorises the unchanged packet's declared implementation, independent verification, merge, deployment, smoke, rollback, and receipt path. It does not bypass exact scope, the kill switch, one-active-run rule, risk review, required checks, evidence, or rollback.

Record the authorising role as `Space Tracker Product Manager`. Record the connected account principal as `ticket.authorizedBy`; this identifies the writer and is not evidence of personal Leon review. Record the exact UTC authorisation time, not merely a date and not the later Delivery Manager claim time.

Return to `Draft` or `Needs input` and obtain fresh Product Manager authorisation when scope, sources, base, risk, ACs, or another hashed field changes.

## Cursor Auto, Verification, and Merge

- Request Cursor Auto (`default`/`auto`) for the isolated implementer and record the model Cursor served.
- After implementation ends, request Cursor Auto for one separate fresh verifier in a different session and workspace; record its served model too.
- The combined implementer/verifier limit is 60 total minutes for this manual adapter.
- The verifier maps every AC to evidence and returns only `PASS` or `FAIL`.
- After `PASS`, re-fetch the exact PR head, packet hash, base ancestry, changed paths, required checks, risk review, and kill switch. Merge automatically only when every value still matches, every required check is green, and required High-risk deep-review evidence passes.
- A verifier `FAIL`, red or missing check, stale head/base, changed scope, missing evidence, or kill switch `ON` must never merge.

After merge, record the merge commit and complete only the declared deployment, smoke, rollback, and append-only receipt path. Leon does not routinely authorise `Ready`, retries, or merges.

## Retry and No-Merge Paths

An unchanged packet may use a bounded fresh retry only when the immediate prior attempt has a preserved terminal `FAIL`, the next attempt is within all limits, and the external outcome is known. Each attempt gets a new branch, workspace, agent sessions, run, PR, packet directory, and evidence.

Do not retry repeated identical failure or an unknown outcome. Changed scope, source, base, risk, ACs, or any other hashed field is not a retry; return it to the Product Manager. Never overwrite or hide a prior failed run, PR, packet, or receipt.

## Leon Escalations

Consult Leon only for:

- undeclared new spend;
- credential, account, or permission changes;
- destructive remote actions;
- production data migrations without proven rollback; or
- unresolved material privacy, legal, or family-policy decisions.

## Kill Switch

The Notion Space Tracker project `Kill switch` is the emergency brake. `ON` prevents a new claim and prevents merge during final revalidation. An active run is preserved and either safely reconciled or terminalised with truthful evidence; the switch never deletes history. Leon may set it `ON` at any time. Resume only after it is `OFF` and every packet, source, run, base, scope, and authority check has been repeated.

## Evidence Receipt

Keep the committed packet, implementation evidence and SHA sidecar, verifier evidence, GitHub PR/check/commit evidence, and append-only Notion Delivery Run. The final receipt must explain the observable outcome, each AC and evidence, checks, implementer and verifier identities, exact commits, deployment/smoke result where declared, limitations, cost/attempt record, and rollback in plain language.

**Document version:** product-led serialized Local pilot, updated 2026-09-19
