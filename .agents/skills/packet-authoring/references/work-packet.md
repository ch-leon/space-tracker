# Work-packet v1 reference

The immutable executable snapshot is a JSON object with exactly these top-level fields:

`contractVersion`, `dispatchId`, `ticket`, `project`, `delivery`, `intent`, and `sources`.

`ticket` contains `id`, `notionUrl`, `title`, `status`, `authorizedBy`, `authorizedAt`, and `version`. Authoring must leave `status` as `Draft` until Leon authorizes the separately validated snapshot; the v1 dispatch validator accepts only `Ready`.

`project` contains `name`, `notionUrl`, `repository`, `baseBranch`, `baseCommit`, and `killSwitch`. For this pilot the repository is `https://github.com/ch-leon/space-tracker`, executor is `Cursor`, and supported environments are `Local`, `Preview`, and `Production`.

`delivery` contains `executor`, `environment`, `risk`, `attempt`, `retryLimit`, `rollbackPolicy`, and `costLimit` (a finite non-negative number or `null`). `intent` contains `outcome`, `context`, non-empty `inScope`, non-empty `outOfScope`, and `acceptanceCriteria`. Each criterion contains exactly `id`, `result`, `method`, `verification`, and `expectedEvidence`; IDs are sequential `AC-1` through `AC-n`. `sources` contains non-empty `productDocuments` (each `url` and `version`), `technicalPlan`, and `workflowCommit`.

Non-goal identifiers are authoring metadata carried inside the `intent.outOfScope` strings (`NG-N — boundary`) because v1 has no separate non-goal field. Dependencies and decisions belong in Notion relations/authoring notes with links, states, owners, and blockers. Do not smuggle them into the executable JSON as unknown fields: the validator rejects unknown fields. If a dependency or decision affects hashed intent, capture the resulting approved scope in the supported fields and link its source.

## Version and identity

`ticket.version` is the lowercase SHA-256 of canonical JSON containing only the approved snapshot: ticket `id` and `title`; project Notion URL, repository, base branch, and base commit; delivery executor, environment, risk, retry limit, cost limit, and rollback policy; all intent fields and AC fields; product-document URL/version pairs; technical-plan URL; and workflow commit. Object keys sort lexically at every level; array order is preserved. Volatile status, authorizer/time, dispatch ID, attempt, and run evidence are excluded. The canonical implementation is `ticketVersion()` in `scripts/delivery/lib/contracts.mjs`.

`dispatchId` must equal `<ticket.id>:<ticket.version>`. A changed hashed field invalidates the old version and requires a new Draft and fresh Leon authorization. Never hand-edit a hash.

## Validation exit codes

Run:

```bash
node scripts/delivery/validate-work-packet.mjs PATH/TO/work-packet.json
```

Exit `0` means valid; exit `1` means readable JSON that violates the v1 contract; exit `2` means usage, unreadable/non-regular/oversized input, or invalid JSON. Output is one machine-readable JSON line. The input gate caps files at 1 MiB and returns fixed diagnostics without echoing file contents. A valid authoring draft is intentionally not dispatchable until Leon has set `Ready` and the dispatch gate has independently revalidated it.
