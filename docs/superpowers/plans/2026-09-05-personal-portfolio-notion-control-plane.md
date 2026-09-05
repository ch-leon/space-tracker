# Personal Portfolio Notion Control Plane Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend Leon's existing personal Projects system with one connected, auditable control plane for product documents, delivery tickets, and append-only delivery runs.

**Architecture:** Reuse the existing `Active Projects` data source as the portfolio root. Add three related databases beneath the audited personal `Projects & Ideas` page. Notion owns product intent and authorization; Git links remain canonical for technical material and execution evidence.

**Tech Stack:** Notion databases, relations, rollups, views, database templates, Notion Markdown, and a versioned repository registry/verification report.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

---

## Preconditions and mutation boundary

- Plan 1 is `CONDITIONAL` under the 2026-09-06 decision. Plan 2 remains held until the safe documentation-only handoff proves the correct Space Tracker Notion source and native Grok-to-Cursor repo/branch routing; the verdict or user-confirmed access alone does not satisfy this gate.
- The personal parent page and existing Projects data source have been re-fetched in the current session.
- Expected existing Projects data source: `collection://67a030ee-cd38-4357-b159-2d5b28bcc755`.
- Expected Space Tracker page: `3a70870d-4c44-81ad-818d-f915d7c0f4ac`.
- Expected `Projects & Ideas` parent: `3940870d-4c44-81b1-a0b6-cfbe35688e11`.
- If any expected ID resolves to a different object or personal scope cannot be proven, stop. Do not create a private workspace-level fallback.
- Never search, relate, or copy Code Heroes content.

### Task 1: Re-validate parent objects and write the registry shell

**Files:**
- Create: `docs/operations/grok-portfolio/notion-registry.md`
- Create: `docs/operations/grok-portfolio/notion-control-plane-verification.md`

- [ ] **Step 1: Read the Notion authoring specifications**

Use Notion fetch for:

- `notion://docs/enhanced-markdown-spec`
- `notion://docs/view-dsl-spec`

Expected: both return documentation successfully. Use their current syntax for all later writes.

- [ ] **Step 2: Fetch and compare the expected objects**

Fetch the three expected IDs above and compare them with `docs/operations/grok-portfolio/baseline-audit.md`.

Expected:

- `Projects & Ideas` is the intended personal parent page;
- Active Projects is the single portfolio database to extend;
- Space Tracker is a row/page inside that data source;
- no suitable existing Product Documents, Work Items, or Delivery Runs database was found in the audit.

If a suitable database exists, record and reuse its database/data-source IDs after schema comparison. Never create a duplicate.

- [ ] **Step 3: Create the local registry shell**

Create `docs/operations/grok-portfolio/notion-registry.md` with:

```markdown
# Personal Portfolio Notion Registry

| Object | Database/page URL | Data source URL | Purpose | Verified at |
|---|---|---|---|---|
| Projects & Ideas | EXPECTED_AUDITED_URL | n/a | Personal parent | ISO_TIMESTAMP |
| Active Projects | EXPECTED_AUDITED_URL | collection://67a030ee-cd38-4357-b159-2d5b28bcc755 | Portfolio | ISO_TIMESTAMP |
| Space Tracker | https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac | n/a | Pilot project | ISO_TIMESTAMP |
| Product Documents | CREATED_OR_REUSED_URL | CREATED_OR_REUSED_COLLECTION | Product authority | ISO_TIMESTAMP |
| Work Items | CREATED_OR_REUSED_URL | CREATED_OR_REUSED_COLLECTION | Delivery authority | ISO_TIMESTAMP |
| Delivery Runs | CREATED_OR_REUSED_URL | CREATED_OR_REUSED_COLLECTION | Append-only evidence | ISO_TIMESTAMP |
```

Replace every uppercase runtime marker during the tasks below. The committed file must contain no marker.

### Task 2: Create Product Documents

**Files:**
- Modify: `docs/operations/grok-portfolio/notion-registry.md`

- [ ] **Step 1: Create the database only when the audit found no reusable match**

Create `Product Documents` under the verified `Projects & Ideas` parent with this DDL, substituting the audited bare Active Projects data-source UUID in the relation:

```sql
CREATE TABLE (
  "Title" TITLE,
  "Project" RELATION('67a030ee-cd38-4357-b159-2d5b28bcc755', DUAL 'Product Documents'),
  "Document type" SELECT('Roadmap':purple, 'Product spec':blue, 'Decision':orange, 'Research':green, 'Brief':gray),
  "State" SELECT('Draft':gray, 'In review':yellow, 'Approved':green, 'Superseded':orange, 'Archived':red),
  "Version" RICH_TEXT,
  "Approved date" DATE,
  "Canonical location" SELECT('Notion':blue, 'Git':purple),
  "Canonical link" URL,
  "Last reconciled" DATE
)
```

Expected: the response contains one database URL and one `collection://...` data-source URL. Record both immediately in the registry.

- [ ] **Step 2: Add the self-relation after the data-source ID exists**

Update the Product Documents data source:

```sql
ADD COLUMN "Supersedes" RELATION('PRODUCT_DOCUMENTS_DATA_SOURCE_ID', DUAL 'Superseded by')
```

Replace `PRODUCT_DOCUMENTS_DATA_SOURCE_ID` with the exact returned UUID. Re-fetch and verify both sides of the relation exist.

### Task 3: Create Work Items

**Files:**
- Modify: `docs/operations/grok-portfolio/notion-registry.md`

- [ ] **Step 1: Create the database**

Create `Work Items` under the same verified parent with this DDL, substituting the returned Product Documents data-source UUID:

```sql
CREATE TABLE (
  "Title" TITLE,
  "Ticket ID" UNIQUE_ID PREFIX 'PP',
  "Project" RELATION('67a030ee-cd38-4357-b159-2d5b28bcc755', DUAL 'Work Items'),
  "Type" SELECT('Epic':purple, 'Feature':blue, 'Bug':red, 'Chore':gray, 'Research':green),
  "Status" STATUS,
  "Priority" SELECT('Critical':red, 'High':orange, 'Medium':yellow, 'Low':gray),
  "Risk" SELECT('Low':green, 'Medium':yellow, 'High':red),
  "Target milestone" RICH_TEXT,
  "Owner" PEOPLE,
  "Due date" DATE,
  "Source" URL,
  "AC readiness" SELECT('Missing':red, 'Invalid':orange, 'Valid':green),
  "Executor" SELECT('Auto':purple, 'Cursor':blue, 'Claude':orange, 'GPT':green, 'Manual':gray),
  "Environment" SELECT('Local':gray, 'Preview':blue, 'Production':green),
  "Technical plan" URL,
  "Base branch" RICH_TEXT,
  "Retry limit" NUMBER,
  "Cost limit" NUMBER,
  "Ready authorized by" PEOPLE,
  "Ready authorized at" DATE,
  "Ticket version" RICH_TEXT,
  "Base commit" RICH_TEXT,
  "Active dispatch ID" RICH_TEXT,
  "Pull request" URL,
  "Deployed version" RICH_TEXT,
  "Production evidence" URL,
  "Product Documents" RELATION('PRODUCT_DOCUMENTS_DATA_SOURCE_ID', DUAL 'Related Work Items')
)
```

Expected: one database and data-source URL. Record both in the registry.

- [ ] **Step 2: Configure exact lifecycle options**

Using Notion's database UI, set the Status property to these options and groups:

- To-do group: `Inbox`, `Draft`, `Needs input`, `Ready`
- In-progress group: `In progress`, `Verifying`, `Deploying`, `Blocked`
- Complete group: `Done`, `Cancelled`

Do not map `Ready` to a completed group. Re-fetch the data source and record the observed options.

- [ ] **Step 3: Add self-relations**

Update Work Items using the exact returned data-source UUID:

```sql
ADD COLUMN "Parent" RELATION('WORK_ITEMS_DATA_SOURCE_ID', DUAL 'Children');
ADD COLUMN "Dependencies" RELATION('WORK_ITEMS_DATA_SOURCE_ID', DUAL 'Blocks')
```

Re-fetch and verify `Parent`, `Children`, `Dependencies`, and `Blocks` all resolve to Work Items.

### Task 4: Create Delivery Runs and finish cross-links

**Files:**
- Modify: `docs/operations/grok-portfolio/notion-registry.md`

- [ ] **Step 1: Create the append-only run database**

Create `Delivery Runs` under the verified parent, substituting the returned Work Items data-source UUID:

```sql
CREATE TABLE (
  "Run" TITLE,
  "Run ID" UNIQUE_ID PREFIX 'RUN',
  "Work Item" RELATION('WORK_ITEMS_DATA_SOURCE_ID', DUAL 'Delivery Runs'),
  "Project" RELATION('67a030ee-cd38-4357-b159-2d5b28bcc755', DUAL 'Delivery Runs'),
  "Attempt" NUMBER,
  "Status" SELECT('Queued':gray, 'Implementing':blue, 'Verifying':purple, 'Deploying':yellow, 'Passed':green, 'Failed':red, 'Rolled back':orange, 'Cancelled':gray),
  "Executor" SELECT('Cursor':blue, 'Claude':orange, 'GPT':green, 'Manual':gray),
  "Implementer" RICH_TEXT,
  "Verifier" RICH_TEXT,
  "Ticket version" RICH_TEXT,
  "Base commit" RICH_TEXT,
  "Head commit" RICH_TEXT,
  "Branch" RICH_TEXT,
  "Pull request" URL,
  "CI evidence" URL,
  "Verifier verdict" SELECT('PASS':green, 'FAIL':red),
  "Verifier evidence" URL,
  "Deployment" URL,
  "Deployed version" RICH_TEXT,
  "Smoke evidence" URL,
  "Rollback version" RICH_TEXT,
  "Failure class" SELECT('Input':gray, 'Implementation':red, 'Verification':orange, 'CI':yellow, 'Deployment':purple, 'Smoke':blue, 'Integration':pink, 'Budget':brown),
  "Failure summary" RICH_TEXT,
  "Started at" DATE,
  "Finished at" DATE
)
```

Expected: one database and data-source URL. Record both in the registry.

- [ ] **Step 2: Add the current-run pointer to Work Items**

Update Work Items:

```sql
ADD COLUMN "Active Run" RELATION('DELIVERY_RUNS_DATA_SOURCE_ID')
```

Re-fetch Active Projects, Product Documents, Work Items, and Delivery Runs. Verify every relation target by exact data-source ID.

### Task 5: Create operational views

- [ ] **Step 1: Create Work Item views**

Create these views on the Work Items database using the current view DSL:

| Name | Type | Configuration |
|---|---|---|
| Delivery board | board | `GROUP BY "Status"; SORT BY "Priority" ASC; SHOW "Ticket ID", "Project", "Risk", "Executor"` |
| Ready queue | table | `FILTER "Status" = "Ready"; SORT BY "Ready authorized at" ASC; SHOW "Ticket ID", "Project", "AC readiness", "Risk", "Executor", "Ticket version", "Active dispatch ID"` |
| Needs Leon | table | `FILTER "Status" = "Needs input"; SORT BY "Due date" ASC; SHOW "Ticket ID", "Project", "Priority", "Due date"` |
| Active delivery | table | `FILTER "Status" IN ("In progress", "Verifying", "Deploying", "Blocked"); SHOW "Ticket ID", "Project", "Status", "Active Run", "Pull request"` |

If the current DSL does not accept `IN`, create separate equality filters joined with the documented OR syntax. Do not guess syntax; use the fetched view DSL spec.

- [ ] **Step 2: Create portfolio and run views**

Create:

- Active Projects `Portfolio health`: table grouped or sorted by `Health`, showing `Name`, `Status`, `Current objective`, `Kill switch`, `Last verified`.
- Delivery Runs `Recent runs`: table sorted by `Started at` descending, showing `Run ID`, `Work Item`, `Status`, `Attempt`, `Executor`, `Verifier verdict`, `Deployed version`.
- Delivery Runs `Failures`: table filtered to `Failed` and `Rolled back` outcomes, showing failure fields and evidence.

Record view URLs/IDs in the verification report.

### Task 6: Extend Space Tracker's project row

- [ ] **Step 1: Add missing portfolio properties without altering existing fields**

After fetching the exact current Active Projects schema, add only properties that do not already exist:

```sql
ADD COLUMN "Current objective" RICH_TEXT;
ADD COLUMN "Health" SELECT('On track':green, 'Attention':yellow, 'Blocked':red, 'Unknown':gray);
ADD COLUMN "Repository" URL;
ADD COLUMN "Default branch" RICH_TEXT;
ADD COLUMN "Production URL" URL;
ADD COLUMN "Preview URL" URL;
ADD COLUMN "Deployment target" RICH_TEXT;
ADD COLUMN "Coordinator" RICH_TEXT;
ADD COLUMN "Kill switch" CHECKBOX;
ADD COLUMN "Last verified" DATE
```

Do not re-add relation properties already created as dual relations. Re-fetch after the update.

- [ ] **Step 2: Update only verified Space Tracker properties**

Set:

- `Current objective`: `Prove the Grok-to-Cursor personal-project delivery pilot`
- `Health`: `Attention` until the production path passes
- `Repository`: `https://github.com/ch-leon/space-tracker`
- `Default branch`: the audited base branch from Plan 1
- `Coordinator`: `Grok Personal Projects Coordinator`
- `Kill switch`: checked during setup
- `Last verified`: current ISO date

Leave Production URL, Preview URL, and Deployment target blank until Plan 4 verifies them. Preserve existing Backend, Platform, Tech, Type, Tagline, and historical page content.

### Task 7: Create the ticket template and minimum pilot records

- [ ] **Step 1: Configure the default Work Item template**

Create a database template named `Delivery ticket` with default properties:

- Status `Draft`
- Priority `Medium`
- Risk `Medium`
- AC readiness `Missing`
- Executor `Auto`
- Environment `Preview`
- Retry limit `2`

Use this exact page body:

```markdown
## Outcome

## Context

## User story

## In scope

## Out of scope

## Acceptance criteria

1. **AC-1 — Observable result**
   - Method: Automated | Visual | Live
   - Expected evidence:

## Verification plan

| AC | Method | Command or journey | Expected result | Required evidence |
|---|---|---|---|---|
| AC-1 |  |  |  |  |

## Risks and constraints

## Rollback policy

## Technical references

## Delivery receipt
```

Do not include `Ready authorized by`, `Ready authorized at`, `Ticket version`, or `Active dispatch ID` defaults.

- [ ] **Step 2: Create one Product Document catalog record**

Create `Grok Portfolio Delivery System — Design` related to Space Tracker with:

- Document type `Product spec`
- State `Approved`
- Version `2026-09-05`
- Canonical location `Git`
- Canonical link to the committed spec at commit `43ce075`
- Approved date `2026-09-05`
- Last reconciled current date

The page body states that Git is canonical and links to, rather than copying, the full spec.

- [ ] **Step 3: Create one non-Ready pilot Work Item**

Create `Prove documentation-only delivery through Grok and Cursor`, related to Space Tracker and the Product Document above, with Status `Draft`, Risk `Low`, Environment `Local`, Executor `Cursor`, Retry limit `2`, the audited base branch, and the full delivery-ticket body.

Acceptance criteria:

1. `AC-1`: a scoped documentation-only change is committed on an isolated branch and opened as a PR; Automated evidence is the PR and changed-file list.
2. `AC-2`: existing required checks pass; Automated evidence is the GitHub Actions run.
3. `AC-3`: a fresh Cursor run returns PASS against AC-1 and AC-2; Automated evidence is the verifier report.
4. `AC-4`: the final receipt references the approved ticket version, PR, merged commit, checks, and verifier; Automated evidence is a valid receipt.

Do not mark it Ready. Do not fill authorization fields.

### Task 8: Rehearse readiness and version invalidation without dispatch

- [ ] **Step 1: Validate the Draft ticket**

Confirm the sample ticket has Outcome, In scope, Out of scope, numbered ACs, verification methods, risk, environment, retry limit, rollback policy, project relation, product-document relation, and base branch. Set `AC readiness` to `Valid` only after all checks pass.

- [ ] **Step 2: Rehearse authorization with the kill switch on**

Leon—not an agent—sets the ticket to `Ready` and supplies `Ready authorized by` and `Ready authorized at`. Because the project kill switch remains checked, no dispatch may occur.

Compute the ticket version with the Plan 3 validator once available. Until then, use the explicit rehearsal label `CONTROL-PLANE-REHEARSAL-NOT-DISPATCHABLE`; do not represent it as a production hash.

- [ ] **Step 3: Prove a changed ticket invalidates authorization**

Change one in-scope sentence, confirm the content/version no longer matches the authorized snapshot, then return the ticket to `Draft`, clear `Ready authorized at`, `Ticket version`, and any dispatch fields. Record the before/after screenshots and page URL in the verification report.

The final seeded ticket must remain `Draft` with no authorization or active dispatch.

### Task 9: Verify and commit the registry/evidence

- [ ] **Step 1: Query relational integrity**

Use Notion's SQL query tool to verify:

- exactly one Space Tracker project row;
- exactly one seeded Product Document linked to Space Tracker;
- exactly one seeded pilot Work Item linked to both;
- zero active Delivery Runs;
- zero Ready items;
- Space Tracker kill switch checked.

Record the queries, counts, and object URLs in `docs/operations/grok-portfolio/notion-control-plane-verification.md`.

- [ ] **Step 2: Re-fetch all four data sources**

Compare property names, types, relation targets, views, and status/select options against this plan. Record PASS/FAIL per database.

- [ ] **Step 3: Remove runtime markers and inspect the diff**

Run:

```bash
rg -n "EXPECTED_|CREATED_|ISO_TIMESTAMP|DATA_SOURCE_ID|TBD|TODO" docs/operations/grok-portfolio/notion-registry.md docs/operations/grok-portfolio/notion-control-plane-verification.md
git diff -- docs/operations/grok-portfolio/notion-registry.md docs/operations/grok-portfolio/notion-control-plane-verification.md
git status --short
```

Expected: the search has no matches; only the two intended files are changed; `Archive.zip` remains untracked.

- [ ] **Step 4: Commit**

```bash
git add docs/operations/grok-portfolio/notion-registry.md docs/operations/grok-portfolio/notion-control-plane-verification.md
git commit -m "docs(delivery): register personal Notion control plane"
```

### Exit gate

Do not install or activate an executor until the final queries show zero Ready items, zero active runs, the kill switch on, and every seeded relation pointing to Space Tracker's personal records only.
