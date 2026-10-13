# Notion control-plane verification

Verified: 2026-09-06 (Australia/Brisbane)

## 2026-09-08 live audit reconciliation (AEST)

Read-only verification was performed in the authenticated workspace `Code Heroes' Notion` as Leon Creed-Baker. The exact scoped Space Tracker page `3a70870d4c4481ad818df915d7c0f4ac` links the existing data sources: Active Projects `collection://67a030ee-cd38-4357-b159-2d5b28bcc755`, Product Documents `collection://6b060005-29bd-4564-ba0c-b52a6841b71d`, Work Items `collection://730db4ec-b8b7-4e30-80d1-e50af64746f5`, and Delivery Runs `collection://aa55c3ff-70f6-4888-822b-fce6e4f0ae79`. Exact-title searches under `Projects & Ideas` found one database each for Product Documents, Work Items and Delivery Runs; this is scoped evidence, not a claim of global uniqueness.

The Space Tracker Active Project links one Product Document and one Work Item, has no Delivery Runs, has the kill switch ON, repository `ch-leon/space-tracker`, and default branch `main`. Product Document `3d30870d-4c44-8160-880f-d615d784a77f` is Approved at version `2026-09-05` and relates to Space Tracker and PP-1. PP-1 `3d30870d-4c44-8173-8fea-c2185050034a` remains Draft with AC readiness Valid; Ready authorization fields and active dispatch are empty; its project kill switch is on; and its source is PR #26. Delivery Runs has zero rows.

At 13:09 AEST, one scoped PP-1 content update added an explicit `## Rollback policy` section: an unintended change restores Draft, clears Ready authorization, ticket-version and dispatch fields, creates no Delivery Run, and reverts only the rehearsal wording change while the kill switch remains on. Re-fetch confirmed the section, AC readiness Valid, Status Draft, empty Active dispatch ID and the unchanged rehearsal ticket version. This completes the Draft-ticket prerequisite only; it is not the Leon-only Ready/version-invalidation rehearsal.

This 13:09 AEST pre-rehearsal audit proves no duplicate pilot databases within the scoped parent and the required current relations/seed records that exist. At that point it did not yet prove Leon-only Ready authorization or changed-ticket invalidation; the later 14:45–14:49 AEST rehearsal below supplies those proofs. It still does not prove a normal Delivery Run or authenticated provenance. The retrospective record remains non-dispatch evidence; dispatch remains disabled.

## 2026-09-08 PP-1 readiness and invalidation rehearsal (AEST)

Live browser capture and structured fetch verified the PP-1 ticket at <https://app.notion.com/p/3d30870d4c4481738feac2185050034a> in workspace `Code Heroes' Notion`, person `Leon Creed-Baker`, authenticated user id `2bcd872b-594c-8194-b178-000244937be2`. At approximately 14:45 AEST, Leon set Status `Ready`; Ready authorized by matched Leon's authenticated user id; Ready authorized at was the Notion date-only value `2026-09-08` (not a strict packet timestamp); AC readiness was `Valid`; ticket version remained `CONTROL-PLANE-REHEARSAL-NOT-DISPATCHABLE`; Active dispatch was empty; the project kill switch was ON; and Delivery Runs SQL count was 0.

At approximately 14:49 AEST, the exact in-scope line changed from `One documentation-only change` to `One bounded documentation-only change`. Immediate fetch showed Status still `Ready` and the old rehearsal label unchanged, so current content no longer matched the Leon-authorized snapshot. This visibly demonstrated stale authorization/version invalidation. It was not a production hash and no executable packet was claimed.

The fail-safe reset then set Status `Draft` and cleared Ready authorized by, Ready authorized at, Ticket version and Active dispatch ID. Re-fetch at page last edited `2026-09-08T04:49:50.433Z` verified Draft, empty/absent authorization fields, empty ticket version and active dispatch, with the bounded wording retained. The kill switch remained ON and Delivery Runs remained 0; a live browser after-capture showed the same empty auth fields and Draft status. No packet was materialized and no dispatch, claim, Delivery Run, PR, merge or deploy occurred.

This completes the Leon-only Ready-authorization and changed-Ready-ticket invalidation rehearsal only. It does not prove a normal Delivery Run, production hash, executable validator PASS, or later delivery authority.

## Verdict

**PASS — bounded Plan 2 schema/control-plane verification with dispatch disabled.**

The personal-project portfolio model is operational for Space Tracker. It is safe for planning and ticket preparation. It is deliberately not authorized to dispatch new work: Space Tracker's kill switch is on, the only Work Item is Draft, there are zero Ready items, and there are zero Delivery Runs.

The `Coordinator` value recorded below as `Space Tracker Delivery` is historical/pre-rename. The canonical future Bot name is `Space Tracker Delivery Manager`; it remains a Plan 5 configuration target, and this verification does not claim that Bot configuration or a rename has happened.

## Scope and identity

- Authenticated workspace: `Code Heroes' Notion`; authenticated user: Leon Creed-Baker.
- Verified ancestor chain for every created database: `Personal` → `Projects & Ideas`.
- Reused portfolio root: `🚀 Active Projects` (`collection://67a030ee-cd38-4357-b159-2d5b28bcc755`).
- Scoped searches and the parent-page inventory found no pre-existing exact `Product Documents`, `Work Items` or `Delivery Runs` database under `Projects & Ideas` before creation.
- No unrelated-project record was searched, opened, related or modified during creation.

## Schema checks

- Product Documents has the planned product-document fields, the Active Projects relation, the `Supersedes`/`Superseded by` self-relation and the inverse Work Items relation.
- Work Items has identity, planning, AC readiness, routing, immutable input, authorization, delivery result, parent/child, dependency/blocking and active-run fields.
- Delivery Runs has append-only execution, verification, CI, deployment, smoke, rollback and failure fields.
- Active Projects gained only the planned portfolio-control fields plus relation inverses created by the three new databases.
- Cross-database relations point to the exact data sources in the registry.

## Lifecycle and views

The Work Items `Status` property is a native grouped Notion status with this exact order:

1. To-do: `Inbox`, `Draft`, `Needs input`, `Ready`
2. In progress: `In progress`, `Verifying`, `Deploying`, `Blocked`
3. Complete: `Done`, `Cancelled`

`Inbox` is the default status. The operational views were fetched after creation and confirmed to reference the intended properties and filters:

- Delivery board groups by Status and sorts by Priority.
- Ready queue filters only `Ready` and exposes authorization/dispatch fields.
- Needs Leon filters only `Needs input`.
- Active delivery includes `In progress`, `Verifying`, `Deploying` and `Blocked`.
- Portfolio health groups Active Projects by Health.
- Recent runs sorts newest first.
- Failures includes `Failed` and `Rolled back`.

## Space Tracker portfolio record

The existing Space Tracker page content and prior properties were preserved. The following control fields were added or updated:

- Current objective: `Prove the Grok-to-Cursor personal-project delivery pilot`
- Health: `Attention`
- Repository: <https://github.com/ch-leon/space-tracker>
- Default branch: `main`
- Coordinator: `Space Tracker Delivery`
- Kill switch: checked
- Last verified: `2026-09-06`
- Production URL, Preview URL and Deployment target: intentionally blank

## Seed checks

### Product Document

- Title: `Grok Portfolio Delivery System — Design`
- State: Approved
- Version: `2026-09-05`
- Canonical location: Git
- Canonical link: immutable `fa0db6a07da7d64a4257000e14398933b9c8569f` GitHub blob URL
- Related to Space Tracker and `PP-1`

### Work Item `PP-1`

- Title: `Prove documentation-only delivery through Grok and Cursor`
- Status: Draft
- AC readiness: Valid
- Ticket version: final/current value empty; `CONTROL-PLANE-REHEARSAL-NOT-DISPATCHABLE` was the dated pre-reset rehearsal label.
- Base: `leon/pp-delivery-system@fa0db6a07da7d64a4257000e14398933b9c8569f`
- Four objective acceptance criteria with named evidence requirements
- Project and Product Document relations present
- Ready authorized by: empty
- Ready authorized at: empty
- Active dispatch ID: empty

This record is retrospective: the proof PR existed before the control-plane ticket. It is not normal dispatch evidence and cannot create a Delivery Run without new explicit authorization.

### Default template

- Template: `Delivery ticket`
- Applied as the default for all Work Items views
- Default properties: Status `Inbox`, AC readiness `Missing`, Retry limit `2`
- Body includes outcome, context, scope, dependencies, objectively verifiable acceptance criteria, routing, receipt fields and a Leon-only Ready gate

## Read-only query receipts

- Work Items total: 1
- Work Items with Status `Ready`: 0
- Delivery Runs total: 0
- `PP-1` query returned Draft, AC readiness Valid, null Ready authorization fields, null active dispatch ID and the expected immutable base.

## Independent low-cost verification

Two fresh `gpt-5.6-luna` agents ran independent read-only acceptance passes after all Notion writes completed:

- Schema, relations and views: **PASS**. The auditor confirmed the exact grouped Status order, all seven operational views, the Active Run link and every planned reciprocal relation.
- Seeded records, template and dispatch gates: **PASS**. The auditor confirmed the Space Tracker control fields, immutable Product Document, complete `PP-1`, default Delivery ticket template, zero Ready items and zero Delivery Runs.

Non-blocking Notion representation caveats:

- Fetch reports the two reciprocal relation properties and their matching targets, but does not emit a literal `DUAL` metadata flag.
- SQL query output represents the unique ID as numeric `1`; the page fetch and Notion UI display the configured prefix correctly as `PP-1`.

## Repository verification

- `git diff --check`: PASS
- Placeholder/stale-SHA marker scan over the two new registry files: PASS
- Fresh dependency install from the committed lockfile: `npm ci` completed without changing tracked files
- Full suite: 50/50 test files and 419/419 tests passed with `npm test`

The first test attempt inherited the original checkout's stale `node_modules` and could not resolve the manifest-declared `@supabase/supabase-js` package. A clean worktree-local `npm ci` resolved the environment issue; the unchanged suite then passed in full. The install audit reported eight pre-existing dependency advisories (two moderate, six high). Dependency remediation is outside this documentation/control-plane change and was not attempted.

## External proof retained

- Existing Grok-to-Cursor run: <https://cursor.com/agents/bc-4b7756b2-167a-4470-8b92-b079ce084e35>
- Existing draft PR: <https://github.com/ch-leon/space-tracker/pull/26>
- PR base: `leon/pp-delivery-system@fa0db6a07da7d64a4257000e14398933b9c8569f`
- PR head: `55bcc926419ca65a87b2d95a1866ae02935b07eb`
- Changed files: one documentation receipt only
- GitHub Actions: `Verify (macOS self-hosted)` passed
- PR remains draft and unmerged.

## Residual boundary

The shared Grok/Notion account and shared Grok computer are accepted operationally, not as security isolation. Safe use depends on the dedicated Bot remit, exact registry start points, repository allowlist, immutable ticket/base inputs, kill switch, Leon-only Ready transition and evidence-first verification.
