# Space Tracker Hosting and Release Engineering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Space Tracker a preview and production path that identifies the deployed Git commit, supports objective live checks, and can restore the prior known-good version.

**Architecture:** The recommended concrete path is Vercel Git integration with the audited default branch (expected `main`) as production, branch/PR previews, a generated `/version.json`, deterministic HTTP smoke checks, and Vercel Instant Rollback. GitHub CI and independent verification remain pre-merge gates; Vercel deploys only the merged production branch to production.

**Tech Stack:** Vercel, GitHub Actions/settings, Vite, Node.js ESM, Node `fetch`, `node:test`, npm, Notion project/run fields.

**Spec:** [`docs/superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md`](../specs/2026-09-05-grok-portfolio-delivery-system-design.md)

**2026-09-06 operating amendment — USER DECISION / USER-CONFIRMED, not new account observations:** Follow the [dated operating decision](../specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes). Repository: `ch-leon/space-tracker`; clean setup branch: `leon/pp-delivery-system` from `origin/main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Future ticket branches use `leon/pp-<ticket-id>-<slug>` unless the integration requires an exact generated name. The old feature branch is only an import source. Shared Grok computing is an accepted operational constraint, not a security/isolation boundary. Use explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, and allowlists; never access or reuse unrelated projects. Leon confirms Grok Notion/Git access, but exact scoped routing and native Grok-to-Cursor delegation remain **UNKNOWN**. Plan 1 is **CONDITIONAL**; Plan 2 remains held until one safe documentation-only handoff proves those capabilities. This amendment authorizes no product-code edits, merge, deployment, secrets changes, or other irreversible actions; later plan steps remain gated.

---

## Mandatory provider approval gate

Before Task 2, present Leon with `docs/adr/0001-space-tracker-hosting.md` and the live Vercel account/plan facts from Plan 1. State clearly:

- whether production will be public;
- whether preview and generated deployment URLs are protected;
- any monthly or usage-based cost;
- what GitHub repository permission Vercel requests;
- what new secrets/tokens will exist;
- Hobby rollback limits versus paid-plan rollback limits.

Leon must explicitly approve Vercel and the stated visibility/cost. If Leon rejects it, stop this plan and write a provider-specific replacement plan after a new ADR. Do not create a different cloud resource ad hoc.

The recommendation is based on Vercel's documented Git-based preview/production deployments and Instant Rollback. Standard Protection on Hobby does not protect the production domain; private production requires an eligible paid configuration. This visibility constraint must be resolved before creation.

### Task 1: Write and approve the hosting ADR

**Files:**
- Create: `docs/adr/0001-space-tracker-hosting.md`

- [ ] **Step 1: Verify current official capability facts**

Re-read current official documentation for:

- Git deployments and production branch behavior;
- deployment protection and plan limits;
- Vite build/output configuration;
- Instant Rollback and plan limits;
- CLI authentication and rollback syntax.

Record the access date and direct URLs. Do not rely on this plan's dated summary when provider behavior has changed.

- [ ] **Step 2: Inspect Leon's current Vercel account without creating anything**

Record account/team name, plan, existing GitHub connection scope, available deployment protection, billing/usage controls, and rollback eligibility. Do not enable a trial, add a payment method, import a repository, or widen GitHub access.

- [ ] **Step 3: Write the ADR**

Use headings:

```markdown
# ADR 0001: Space Tracker hosting
## Status
## Context
## Decision drivers
## Considered options
## Decision
## Access and visibility
## Cost boundary
## GitHub permission boundary
## Deployment model
## Version observability
## Smoke test
## Rollback model
## Consequences
## Approval
## Evidence
```

Compare at least Vercel, Cloudflare Pages, GitHub Pages, and “remain local.” Score preview URL, production URL, PWA support, exact version visibility, access protection, cost, rollback, GitHub integration, and automatable evidence. Select Vercel only if the current facts still satisfy the design.

- [ ] **Step 4: Obtain and record Leon's decision**

Record Leon's exact approved provider, plan/cost ceiling, audience/visibility, GitHub repository scope, and approval date in `## Approval`. Status becomes `Accepted` only after that response.

- [ ] **Step 5: Commit the accepted ADR**

```bash
git add docs/adr/0001-space-tracker-hosting.md
git commit -m "docs(adr): select Space Tracker hosting"
```

### Task 2: Add a deterministic deployed-version artifact

**Files:**
- Create: `scripts/delivery/lib/version.mjs`
- Create: `scripts/delivery/write-version.mjs`
- Create: `scripts/delivery/tests/version.test.mjs`
- Modify: `package.json`

- [ ] **Step 1: Write failing tests**

Test pure `buildVersionRecord(env, builtAt)` behavior:

1. `VERCEL_GIT_COMMIT_SHA` wins for `gitCommit`;
2. `GITHUB_SHA` is the fallback;
3. missing CI commit produces `local`, not a fabricated SHA;
4. production/preview environment comes from `VERCEL_ENV`;
5. output contains `contractVersion: 1`, `gitCommit`, `environment`, `builtAt`;
6. output contains no token, environment dump, branch secret, or user data;
7. valid 40-character commit strings are normalized lowercase;
8. malformed commit values throw.

Run: `npm run delivery:test`

Expected: FAIL because `scripts/delivery/lib/version.mjs` does not exist.

- [ ] **Step 2: Implement the pure builder and CLI**

`write-version.mjs` must:

- accept `--output DIST_DIRECTORY` (default `dist`);
- create only that directory when absent;
- write `version.json` with trailing newline;
- source values from the explicit allowlist above;
- use current ISO time only for `builtAt`;
- never print environment values other than the public record.

- [ ] **Step 3: Append version generation to the existing build**

Change the package script to:

```json
"build": "vite build && node scripts/delivery/write-version.mjs --output dist"
```

- [ ] **Step 4: Verify and commit**

```bash
npm run delivery:test
npm run build
node -e "const v=require('./dist/version.json'); if (!v.gitCommit || !v.environment || !v.builtAt) process.exit(1); console.log(v)"
```

Expected: tests pass; build exits `0`; local artifact reports `gitCommit: 'local'` and `environment: 'local'`.

Commit:

```bash
git add package.json scripts/delivery/lib/version.mjs scripts/delivery/write-version.mjs scripts/delivery/tests/version.test.mjs
git commit -m "feat(delivery): expose deployed build version"
```

### Task 3: Add deterministic HTTP smoke checks

**Files:**
- Create: `scripts/delivery/lib/smoke.mjs`
- Create: `scripts/delivery/smoke-test.mjs`
- Create: `scripts/delivery/tests/smoke.test.mjs`
- Modify: `package.json`

- [ ] **Step 1: Write failing tests using a local HTTP server**

Cover:

1. base page returns 2xx and contains the app root;
2. `/manifest.webmanifest` returns 2xx and parseable JSON;
3. `/version.json` returns contract v1 and the expected commit;
4. a non-2xx response fails with URL and status;
5. a commit mismatch fails with expected/actual values;
6. timeout aborts and fails deterministically;
7. a protection-bypass header is sent only when supplied explicitly;
8. output is a machine-readable evidence object with checked URLs, expected commit, actual commit, timestamps, PASS/FAIL;
9. secret header values never appear in output or errors.

Run: `npm run delivery:test`

Expected: FAIL because smoke modules do not exist.

- [ ] **Step 2: Implement the smoke library and CLI**

CLI usage:

```bash
node scripts/delivery/smoke-test.mjs --url https://example.vercel.app --expected-commit 40_HEX_SHA --output smoke-evidence.json
```

Optional protected-preview access reads `VERCEL_AUTOMATION_BYPASS_SECRET` and sends Vercel's documented automation bypass header. Never accept the secret as a command-line argument.

- [ ] **Step 3: Add npm script and verify**

Add:

```json
"delivery:smoke": "node scripts/delivery/smoke-test.mjs"
```

Run:

```bash
npm run delivery:test
```

Expected: all local-server smoke tests PASS.

- [ ] **Step 4: Commit**

```bash
git add package.json scripts/delivery/lib/smoke.mjs scripts/delivery/smoke-test.mjs scripts/delivery/tests/smoke.test.mjs
git commit -m "feat(delivery): add deployed-version smoke checks"
```

### Task 4: Add an audited rollback command

**Files:**
- Create: `scripts/delivery/lib/rollback.mjs`
- Create: `scripts/delivery/rollback.mjs`
- Create: `scripts/delivery/tests/rollback.test.mjs`
- Modify: `package.json`

- [ ] **Step 1: Write failing argument/policy tests**

Test:

- exact provider is `vercel`;
- target must be an HTTPS Vercel deployment URL observed in the current Delivery Run;
- expected current and restore commits are required and distinct;
- confirmation flag `--authorized-dispatch DISPATCH_ID` must match the work packet;
- token comes only from `VERCEL_TOKEN`;
- dry-run is default;
- `--execute` constructs the current documented Vercel rollback command;
- output redacts token and includes target, commits, dispatch ID, started/finished times, and result;
- command failure cannot report success.

Run: `npm run delivery:test`

Expected: FAIL because rollback modules do not exist.

- [ ] **Step 2: Implement dry-run and execute modes**

Keep command construction pure in `lib/rollback.mjs`. The CLI must require:

```text
--target DEPLOYMENT_URL
--current-commit SHA
--restore-commit SHA
--authorized-dispatch DISPATCH_ID
--output EVIDENCE_JSON
```

`--execute` is allowed only inside an active Ready-authorized production Delivery Run whose rollback policy names Instant Rollback. After the provider command, the caller must run the smoke CLI against the restored production URL and expected restore commit.

- [ ] **Step 3: Add scripts and verify dry-run**

Add:

```json
"delivery:rollback": "node scripts/delivery/rollback.mjs"
```

Run tests, then run a dry-run with fixture URLs/commits. Expected: no provider call; evidence reports `DRY_RUN`.

- [ ] **Step 4: Commit**

```bash
git add package.json scripts/delivery/lib/rollback.mjs scripts/delivery/rollback.mjs scripts/delivery/tests/rollback.test.mjs
git commit -m "feat(delivery): add authorized rollback wrapper"
```

### Task 5: Create and lock down the Vercel project

**External changes:** Vercel project, GitHub App repository grant, optional automation-bypass secret.

- [ ] **Step 1: Reconfirm the ADR approval immediately before creation**

Verify the approved plan/cost, production visibility, repository scope, and branch. If any differs from the ADR, stop and return the ADR to `Proposed`.

- [ ] **Step 2: Import only `ch-leon/space-tracker`**

Create a Vercel project using Git integration with:

- repository: `ch-leon/space-tracker` only;
- framework preset: Vite;
- install command: `npm ci`;
- build command: `npm run build`;
- output directory: `dist`;
- production branch: the exact audited/approved default branch;
- root directory: repository root;
- automatic preview deployments for PR branches;
- production deployments only from the production branch.

Do not grant all-repository access when selected-repository access is available.

- [ ] **Step 3: Configure protection exactly as approved**

Apply the ADR's preview and production access policy. If the approved private-production policy is unavailable on the observed plan, stop before the first production deployment. Never silently make the family app public.

- [ ] **Step 4: Configure secrets**

If protected preview smoke requires a bypass secret, generate it in Vercel, store it only in the GitHub Actions/Vercel secret store as required, and record only its name and scope. Never put the value in Notion, Git, logs, screenshots, prompts, or receipts.

- [ ] **Step 5: Record resource identifiers**

Update Space Tracker's Notion project row with verified Preview URL pattern, Deployment target, and protection summary. Leave Production URL blank until the first production verification passes.

### Task 6: Prove preview deployment and live evidence

- [ ] **Step 1: Open a release-engineering PR**

Push the plan's branch and open a PR. Confirm GitHub CI and Vercel Preview both attach to the exact head SHA.

- [ ] **Step 2: Run HTTP smoke against preview**

```bash
npm run delivery:smoke -- --url PREVIEW_URL --expected-commit HEAD_SHA --output preview-smoke.json
```

Expected: exit `0`, all checks PASS, actual commit equals PR head SHA.

- [ ] **Step 3: Run the browser PWA journey**

In a clean browser context at iPad landscape width:

1. load the preview URL;
2. confirm the app shell renders without console errors;
3. open the primary routine/checklist path;
4. complete one reversible local-only interaction;
5. reload and confirm the expected local persistence behavior;
6. capture a full-page screenshot and console summary.

Do not enter real family data. Save the evidence artifact outside Git if it contains session-bound URLs, then link it from the Delivery Run.

- [ ] **Step 4: Record preview verification**

Create `docs/operations/grok-portfolio/hosting-verification.md` with exact project ID/name, PR, head SHA, preview deployment ID/URL, protection result, HTTP smoke artifact digest, browser evidence link, and verdict.

### Task 7: Enforce merge gates and prove production

- [ ] **Step 1: Configure GitHub merge protection**

After observing the exact successful check names, configure the production branch to:

- require the current CI check suite;
- require the `delivery-verification` gate produced by Plan 3 before autonomous merge;
- require branches to be up to date when compatible with the queue;
- block force pushes and deletion;
- keep fork PR execution denied on the self-hosted runner;
- allow auto-merge/squash only after required checks pass.

If GitHub plan/repository settings cannot enforce these conditions, record the limitation and keep autonomous merge disabled.

- [ ] **Step 2: Merge only after independent PASS**

For this infrastructure PR, Leon may approve the one-time setup merge after checks. Plan 3 supplies the autonomous verifier gate used by later Ready tickets, and Plan 5 proves it operationally. Record the merge commit.

- [ ] **Step 3: Verify the production deployment**

Wait for the Vercel deployment for the merge commit, then run:

```bash
npm run delivery:smoke -- --url PRODUCTION_URL --expected-commit MERGE_SHA --output production-smoke.json
```

Repeat the clean-browser PWA journey. Expected: both PASS and `/version.json` reports the merge SHA.

- [ ] **Step 4: Update Notion only from verified facts**

Set Production URL, Deployment target, and Last verified on the Space Tracker project. Create a Delivery Run receipt for this setup only if a Work Item authorized it; otherwise link the hosting verification report as setup evidence without fabricating a delivery run.

### Task 8: Rehearse rollback safely

- [ ] **Step 1: Establish two known-good production versions**

Do not break real behavior. Deploy a harmless, visible test marker through an approved low-risk ticket so both the prior and current versions pass smoke.

- [ ] **Step 2: Execute the authorized rollback wrapper**

Use the current deployment URL, prior deployment URL, both commits, and the active dispatch ID. Run with `--execute` only after the ticket's Ready snapshot explicitly includes the rollback rehearsal.

- [ ] **Step 3: Verify restoration**

Run HTTP and browser smoke against production expecting the prior commit. Confirm the provider UI/API reports the restored deployment.

- [ ] **Step 4: Restore forward-deployment behavior deliberately**

Because Vercel may suspend automatic domain assignment after Instant Rollback, follow the current documented “undo rollback/promote” process and verify future production-branch deployments will resume. Do not assume rollback automatically resets this state.

- [ ] **Step 5: Complete and commit the verification report**

Add the rollback target, failed/current/restored versions, provider evidence, smoke evidence, and post-rehearsal deployment state to `hosting-verification.md`.

```bash
git add docs/operations/grok-portfolio/hosting-verification.md
git commit -m "docs(delivery): verify hosting smoke and rollback"
```

### Task 9: Final release checks

Run:

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
git diff --check
git status --short
```

Expected: all checks exit `0`; the production URL identifies the expected commit; preview protection and production visibility match the ADR; rollback evidence is complete; `Archive.zip` remains untracked.

### Exit gate

Do not enable autonomous production delivery unless preview, production, version matching, browser smoke, rollback, and GitHub pre-merge enforcement all have recorded PASS evidence. If production must be public contrary to Leon's approved audience, the exit gate fails.
