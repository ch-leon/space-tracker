# Work-packet v1 reference

The immutable executable snapshot is a JSON object with exactly these top-level fields:

`contractVersion`, `dispatchId`, `ticket`, `project`, `delivery`, `intent`, and `sources`.

`ticket` contains `id`, `notionUrl`, `title`, `status`, `authorizedBy`, `authorizedAt`, and `version`. The authoring record keeps `status` as `Draft`, leaves `authorizedBy` and `authorizedAt` pending, and does not invent the final `version` or `dispatchId`; it is not input to the executable validator. After the Space Tracker Product Manager marks an item `Ready` on the exact current snapshot, the Delivery Manager materializes the v1 fields, recomputes identity, and runs the dispatch validator, which accepts only `Ready`. `ticket.authorizedBy` records the connected account principal; the Work Item and Delivery Run also record authorising role `Space Tracker Product Manager` and the bot conversation or run reference when available. Account identity proves which principal wrote the record, not personal review by Leon. Historical packets remain readable under the version of the contract that produced them.

`project` contains `name`, `notionUrl`, `repository`, `baseBranch`, `baseCommit`, and `killSwitch`. For this pilot the repository is `https://github.com/ch-leon/space-tracker`, executor is `Cursor`, and supported environments are `Local`, `Preview`, and `Production`.

`delivery` contains `executor`, `environment`, `risk`, `attempt`, `retryLimit`, `rollbackPolicy`, and `costLimit` (a finite non-negative number or `null`). `intent` contains `outcome`, `context`, non-empty `inScope`, non-empty `outOfScope`, and `acceptanceCriteria`. `intent.inScope` is the exact implementation-file allowlist: each entry is one unique, normalized, exact repository-relative file path expected in the implementation commit. It contains no prose, no glob, no directory, and no delivery artifact. The required packet and append-only implementation evidence are permitted separately by the delivery provenance contract and must not be repeated in `intent.inScope`. `intent.outOfScope` remains a prose boundary list. Each criterion contains exactly `id`, `result`, `method`, `verification`, and `expectedEvidence`; IDs are sequential `AC-1` through `AC-n`. `sources` contains non-empty `productDocuments` (each `url` and `version`), `technicalPlan`, and `workflowCommit`.

Non-goal identifiers are authoring metadata carried inside the `intent.outOfScope` strings (`NG-N — boundary`) because v1 has no separate non-goal field. Dependencies and decisions belong in Notion relations/authoring notes with links, states, owners, and blockers. Do not smuggle them into the executable JSON as unknown fields: the validator rejects unknown fields. If a dependency or decision affects hashed intent, capture the resulting approved scope in the supported fields and link its source.

## Version and identity

`ticket.version` is the lowercase SHA-256 of canonical JSON containing only the approved snapshot: ticket `id` and `title`; project Notion URL, repository, base branch, and base commit; delivery executor, environment, risk, retry limit, cost limit, and rollback policy; all intent fields and AC fields; product-document URL/version pairs; technical-plan URL; and workflow commit. Object keys sort lexically at every level; array order is preserved. Volatile status, authorizer/time, dispatch ID, attempt, and run evidence are excluded. The canonical implementation is `ticketVersion()` in `scripts/delivery/lib/contracts.mjs`.

`dispatchId` must equal `<ticket.id>:<ticket.version>`. A changed hashed field invalidates the old version and requires a new Draft and fresh Product Manager authorisation. Never hand-edit a hash.

Retries do not change the immutable packet version. A verifier `FAIL` terminalizes the current attempt and may set the Work Item to `Blocked`. If the immutable Product-Manager-authorised packet, version, and sources remain unchanged, the Delivery Manager may use a valid bounded `retryAuthorization` to CAS-transition `Blocked` directly to `In progress` for the next attempt without marking `Ready` again. The packet continues to record the original Product Manager `Ready` authorisation; the current Work Item state is separate. `retryAuthorization` is append-only Delivery Manager control-plane metadata, not a new packet field: it must identify the unchanged packet/version and immediately prior terminal `FAIL`, authorize exactly the next attempt, and prove that attempt, cost, and applicable runtime limits remain within the packet or adapter policy. An invalid, missing, stale, duplicated, or unbounded authorization blocks the retry.

## Work Item lifecycle

The canonical sequence is:

```text
Inbox -> Draft -- checklist + revalidation + Product Manager authorisation --> Ready
          |
          `-> Needs input -- resolve --> Draft
Ready -> In progress -> Verifying -> Deploying -> Done
In progress/Verifying/Deploying -> Blocked
Draft/Ready -> Cancelled
```

| State | Meaning and legal movement |
|---|---|
| `Inbox` | Captured but not shaped; move to `Draft` for authoring. |
| `Draft` | Intent is being refined; move to `Needs input` for a missing decision/prerequisite, or to `Ready` only after the Space Tracker Product Manager authorises a complete checklist-reviewed candidate snapshot; dispatch validation follows `Ready` against the exact current version. |
| `Needs input` | A named decision or prerequisite is missing; when resolved, return to `Draft`, complete the authoring checklist, and obtain Product Manager authorisation. |
| `Ready` | Product-Manager-authorised immutable snapshot awaiting one atomic claim; move to `In progress`, or back to `Draft` if revalidation finds stale inputs or changed scope. An authoritative-source conflict stops dispatch and moves to `Blocked` or `Needs input` as appropriate. |
| `In progress` | A dispatch claim and active Delivery Run exist; move to `Verifying` when implementation produces its PR, or `Blocked` on a specific failure. |
| `Verifying` | A fresh verifier is checking the exact implementation; a verifier `FAIL` terminalizes the current attempt and may move the Work Item to `Blocked`; move to `Deploying` only after required checks and review pass. |
| `Deploying` | The approved merged commit is being released; move to `Done` only after required smoke and receipt evidence pass, otherwise `Blocked`. |
| `Blocked` | Progress stopped with an actionable cause and the current attempt is terminal. Resolve it and return to `Draft` or `Needs input`, then reauthorize, except that the Delivery Manager may CAS-transition directly to `In progress` for the next attempt when the immutable packet/version/sources are unchanged and a valid bounded `retryAuthorization` exists. Preserve prior runs, artifacts, and evidence. |
| `Done` | Terminal successful outcome with a complete receipt. |
| `Cancelled` | Terminal Product Manager decision not to deliver; `Draft` or `Ready` may be cancelled, while active work is blocked first. |

The Space Tracker Product Manager may mark an item `Ready` after the exact current snapshot passes every completeness and revalidation gate. The Product Manager must not implement and must not verify product code. The Delivery Manager may not change product intent or create its own `Ready` authorisation.

For a permitted retry, the Delivery Manager owns the CAS transition from
`Blocked` to `In progress` and does not mark the Work Item `Ready` or alter the
packet's original Ready authorization. This retry path is valid only for
unchanged immutable intent, acceptance criteria, sources, repository/base, and
declared delivery policy, with a valid bounded `retryAuthorization` for exactly
the next attempt.

**Stale-input rule:** any changed hashed field (including intent, acceptance
criteria, or delivery policy), base commit, source version, or scope clears
prior authorization and dispatch identity and returns the item to `Draft` or
`Needs input`; it never silently updates the approved packet or qualifies as a
retry. The Delivery Manager must materialize and validate the new snapshot
after the Product Manager authorises it as `Ready` again.

### Retry isolation and preservation

Attempt `1` uses the initial `leon/pp-<ticket-id>-<slug>` branch. Attempt
`N > 1` uses a fresh branch named
`leon/pp-<ticket-id>-<slug>-attempt-<N>` and a fresh workspace from the packet's
exact base commit. Legacy or integration-generated Linear work may retain its
configured `leon/bak-<number>-<slug>` form; never rename or translate it
silently. Each retry gets a new run ID, claim, attempt-aware artifact directory,
and PR. It must not overwrite, replace, or reuse any prior run, artifact, PR,
branch, workspace, or verifier evidence.

**Conflict rule:** an actual disagreement between authoritative sources (for example, Notion product intent versus a Git technical plan) stops dispatch. Move to `Needs input` when a specific product decision is required, or `Blocked` when the conflict prevents safe progress for another reason. Link both conflicting sources, preserve the evidence, and ask the Product Manager for the smallest product decision needed; escalate to Leon only for the external or effectively irreversible decisions listed in `AGENTS.md`. Never choose a source by convenience.

### Ready invariants

Before the Product Manager authorises `Ready`, all of these must be true:

- the Space Tracker project is active and its kill switch is off;
- outcome, scope, non-scope, dependencies, and product decisions are explicit and consistent;
- every AC has an observable result, supported method, verification, and expected evidence;
- dependencies are complete and no related decision is unresolved or contradicted;
- risk, environment, retry/cost limits, rollback policy, repository, base branch/commit, workflow commit, and source versions are declared;
- there is no active dispatch for the Work Item and no other active Space Tracker delivery in the pilot.

The JSON validator enforces the packet shape, hashes, URL/enum/number/array/AC rules below, `killSwitch: false`, and dispatch identity. It does **not** query Notion/Git, prove that dependencies or decisions are resolved, identify the connected authorising principal unless `authorizedUserId` is supplied as an option, or detect active runs. The Delivery Manager must perform those additional readiness checks.

## Validator-enforced v1 semantics

- The contract version is exactly numeric `1`; unknown top-level or nested fields are rejected. Required object fields must be own, enumerable, plain data values; malformed proxies, accessors, symbols, cyclic values, and non-ordinary/sparse arrays fail closed.
- Required strings are nonblank. `ticket.notionUrl`, `project.notionUrl`, every product-document `url`, and `sources.technicalPlan` must be absolute `https:` URLs. `project.repository` must exactly equal `https://github.com/ch-leon/space-tracker`.
- `project.baseCommit` and `sources.workflowCommit` are exactly 40 lowercase hexadecimal characters. `ticket.version` is exactly 64 lowercase hexadecimal characters and must equal the recomputed SHA-256. `dispatchId` must equal `<ticket.id>:<ticket.version>`.
- The dispatch snapshot requires `ticket.status: "Ready"`; `authorizedBy` and a strict UTC timestamp in `YYYY-MM-DDTHH:mm:ss.sssZ` are required. The optional validator `authorizedUserId` must match `ticket.authorizedBy` when supplied. The authorising role and bot conversation/run reference are operational Work Item and Delivery Run metadata, not new v1 packet fields.
- `project.killSwitch` must be boolean `false`. `delivery.executor` is `Cursor`; `environment` is `Local`, `Preview`, or `Production`; `risk` is `Low`, `Medium`, or `High`. `attempt` and `retryLimit` are safe integers at least `1`, with attempt no greater than retry limit. `costLimit` is `null` or a finite non-negative number.
- `inScope` and `outOfScope` are non-empty arrays of nonblank strings. Before authorization and dispatch, the authoring and manual-pilot gates additionally require each `intent.inScope` entry to be one unique, normalized, exact repository-relative file path and to contain no prose, no glob, no directory, and no delivery artifact. This operational semantic check preserves historical v1 packet hashes while aligning new packets with the committed-provenance verifier. `sources.productDocuments` is a non-empty array of records, each requiring an HTTPS `url` and nonblank `version`. ACs are non-empty, each has exactly the five documented fields, and IDs are unique and sequential `AC-1` through `AC-n`; methods are only `Automated`, `Visual`, or `Live`.

## Validation exit codes

Run:

```bash
node scripts/delivery/validate-work-packet.mjs PATH/TO/work-packet.json
```

Exit `0` means the Product-Manager-authorised executable snapshot is valid; exit `1` means readable JSON that violates the v1 contract; exit `2` means usage, unreadable/non-regular/oversized input, or invalid JSON. Output is one machine-readable JSON line. The input gate caps files at 1 MiB and returns fixed diagnostics without echoing file contents. This is a dispatch validator, not an authoring checklist: v1 intentionally rejects `Draft` and every other non-`Ready` packet. The Delivery Manager materializes and recomputes the final snapshot only after the Product Manager sets `Ready` on the exact current content, then uses exit `0` as the executable gate; never mark `Ready` merely to satisfy the validator.
