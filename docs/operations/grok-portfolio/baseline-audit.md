# Space Tracker Baseline Audit

## 2026-09-08 post-audit reconciliation

The Plan 1 baseline audit work is complete; its original verdict was **CONDITIONAL** and its dated evidence below remains unchanged. The bounded pre-Plan-2 documentation-only handoff is now **operational PASS**, based on proof commits `b21fce64cbe8511c3377969b41dd0381cad76ca0` and `55bcc926419ca65a87b2d95a1866ae02935b07eb` plus draft PR [#26](https://github.com/ch-leon/space-tracker/pull/26). The proof identifies historical Bot name `Space Tracker Delivery`, exact Space Tracker Notion source page `3a70870d-4c44-81ad-818d-f915d7c0f4ac`, repository `ch-leon/space-tracker`, base `leon/pp-delivery-system@fa0db6a07da7d64a4257000e14398933b9c8569f`, Cursor run `bc-4b7756b2-167a-4470-8b92-b079ce084e35`, and one documentation-only changed file. This is bounded routing evidence only; provider grants, account isolation, unrelated-project exclusion, retained Bot remit, and explicit allowlist retention remain unproven beyond the recorded operational evidence.

## 2026-09-06 clean setup amendment

- **OBSERVED — local Git verification, 2026-09-06:** `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.worktrees/pp-delivery-system` was clean before the ten approved documentation artifacts were imported. Its branch was `leon/pp-delivery-system`; HEAD and the current local `origin/main` both resolved to `b29fc370a86dab84148e56677a56bbeb9e3510ab`. No commits or product code were imported from the old feature line.
- **USER DECISION:** The repository is `ch-leon/space-tracker`. `leon/bak-family-goals-purchase-history` is an old feature branch and the exact-path documentation import source only, never the repository identity or automation baseline. Future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless a ticketing integration requires an exact generated name.
- **USER-ACCEPTED RISK / USER-CONFIRMED, 2026-09-06:** Shared user-scoped Grok computing is accepted for this pilot and is explicitly not a security/isolation boundary. Leon confirms Grok has Notion and Git access, but exact page/repository scope is not independently observed. Operational controls require explicit Bot identity/remit, exact Space Tracker Notion/repo starting locations, allowlists, and no unrelated-project access/reuse. Code Heroes visibility alone is not a blocker; stop if the Bot accesses, reuses, writes to, or routes pilot work through unrelated Code Heroes data or credentials.
- **Gate:** Capability/Plan 1 verdict is **CONDITIONAL**. Plan 2 remains held until one safe documentation-only handoff proves Grok reads Space Tracker Notion page `3a70870d-4c44-81ad-818d-f915d7c0f4ac` and natively delegates only to `ch-leon/space-tracker` on the declared branch/base. Exact scoped routing and native delegation remain **UNKNOWN** until that proof. See the [operating decision](../../superpowers/specs/2026-09-05-grok-portfolio-delivery-system-design.md#2026-09-06-operating-decision-and-evidence-classes).
- **Evidence boundary:** The Tasks 1–3 sections below are preserved 2026-09-05 observations, including their historical refs, worktree state, and test results. This amendment does not re-run app tests or re-verify GitHub, Notion, Grok, Cursor, hosting, or runner state. Unprotected `main`, disabled Auto-merge, missing enforcement, runner failure, and missing GitHub-observable hosting/version/rollback evidence remain unchanged. The current amendment authorizes no product-code edits, merging, deployment, secrets changes, or other irreversible actions. It does not inspect the original checkout's `Archive.zip`.

## Audit metadata

- Audit scope: Tasks 1–3, covering local and remote Git state, the current local quality baseline, live GitHub enforcement/Actions evidence, and read-only verification of the personal Notion project scope.
- Task 1 observed at: 2026-09-05 14:30:59 AEST (+1000).
- Task 2 observed at: 2026-09-05 14:47:20–14:50:46 AEST (+1000).
- Task 3 observed at: 2026-09-05 14:58:20 AEST (+1000).
- Repository root: `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.worktrees/grok-baseline-capability-audit`.
- Remote: `origin` = `https://github.com/ch-leon/space-tracker.git` for fetch and push.
- Method: read-only Git inspection, including `git ls-remote` for live remote refs; read-only GitHub CLI/REST/GraphQL inspection of repository metadata, branch enforcement, workflows, runs, jobs, deployments, and environments; and Notion `self`, fetch, scoped search, and data-source query operations restricted to the named personal pages/data source. No fetch of Git refs, branch switch, merge, rebase, push, GitHub setting change, Notion change, connector creation, account sign-in, or dependency remediation was performed.
- At the original Tasks 1–3 audit stage, the only intended tracked change was this report; the 2026-09-06 amendment imports and amends exactly the ten approved documentation artifacts.

## Dirty-state preservation

- `git rev-parse --show-toplevel` returned the expected isolated worktree root exactly: `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.worktrees/grok-baseline-capability-audit`.
- Initial `git status --short` in the isolated worktree returned no entries: the tracked and untracked state was clean.
- The original checkout at `/Users/leoncreed-baker/Documents/Cavehole/Space tracker` returned `?? Archive.zip`; a direct existence check also succeeded. That unrelated untracked archive was not present in, copied to, or staged from the isolated worktree.
- After the quality commands, tracked status remained clean before this report was added. `dist/` and `node_modules/` existed only as ignored paths (`!!`) produced/used by the baseline commands.

## Branch and worktree graph

- Audited branch: `leon/grok-baseline-capability-audit`.
- Pre-report audited HEAD and approved-plan SHA: `5fb47921641c7d72be433b80e1e38fc26bceb740` (`docs(agents): plan Grok portfolio delivery rollout`).
- The initial Task 1 report was committed afterward as `15dcd803c4408743e8e5e498b303ee1d2e400420`; that documentation commit is not part of the pre-report baseline snapshot or the approved plan.
- The approved-plan SHA is also the pre-report local tip of `leon/bak-family-goals-purchase-history`, which is checked out in the original checkout.
- Local `main`: `4c29ee6153303447c531615a59946e1cfb4c1e7d`.
- The merge base of local `main` and the pre-report audited HEAD is `4698a814bc3dd4f223f3bb0a846cde29108fa136`. Before report creation, `git rev-list --left-right --count main...HEAD` returned `3 27`: local `main` had 3 commits not in the audit branch, and the audit branch had 27 commits not in local `main`.

Local branch tips observed before creating the report commit with `git show-ref --heads`:

| Local branch | SHA |
|---|---|
| `claude/creature-adventures` | `5fcb38c62ef6200fe1078c9716f89b9f9b5fed7b` |
| `claude/local-testing-setup-0765c8` | `4c29ee6153303447c531615a59946e1cfb4c1e7d` |
| `claude/pending-work-status-dfb333` | `bb7615bc70290731acc38434bd0ebc9cc36b5b80` |
| `claude/tamagotchi-creature-feature-86160e` | `52cbc1430d6ba757e47252a98f214733e45db93b` |
| `leon/bak-family-goals-purchase-history` | `5fb47921641c7d72be433b80e1e38fc26bceb740` |
| `leon/design-review-improvements` | `4d17854e0a04790cd6e036cc2302cdd69cd59fe3` |
| `leon/grok-baseline-capability-audit` | `5fb47921641c7d72be433b80e1e38fc26bceb740` |
| `leon/space-robot-avatar-smoke` | `bc57009abcc67e68a27fa3033b5d4efcd14ecbb9` |
| `main` | `4c29ee6153303447c531615a59946e1cfb4c1e7d` |

Worktrees observed before creating the report commit with `git worktree list --porcelain`:

| Worktree path | Checked-out state |
|---|---|
| `/Users/leoncreed-baker/Documents/Cavehole/Space tracker` | `leon/bak-family-goals-purchase-history` at `5fb47921641c7d72be433b80e1e38fc26bceb740` |
| `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.claude/worktrees/tamagotchi-creature-feature-86160e` | detached HEAD at `4c29ee6153303447c531615a59946e1cfb4c1e7d` |
| `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.worktrees/grok-baseline-capability-audit` | `leon/grok-baseline-capability-audit` at `5fb47921641c7d72be433b80e1e38fc26bceb740` |
| `/Users/leoncreed-baker/Documents/Cavehole/Space tracker/.worktrees/space-robot-avatar-smoke` | `leon/space-robot-avatar-smoke` at `bc57009abcc67e68a27fa3033b5d4efcd14ecbb9` |

## Remote and default branch

- `git ls-remote --symref origin HEAD` identifies `refs/heads/main` as the live remote default branch and reports live remote HEAD `b29fc370a86dab84148e56677a56bbeb9e3510ab`.
- Live remote `main` is therefore `b29fc370a86dab84148e56677a56bbeb9e3510ab` at the time of this audit.
- The local cached `refs/remotes/origin/main` is `a0d26e6972e61fc7153350b1fc21ac69e8ab8ac8`, not the live remote SHA. Local `main` is `4c29ee6153303447c531615a59946e1cfb4c1e7d`. Neither local ref can be treated as a current copy of live remote `main`.
- The live remote object `b29fc370a86dab84148e56677a56bbeb9e3510ab` is not present in the local object database, so a direct local comparison against the approved-plan SHA is unavailable under the no-fetch rule.
- There is no live remote branch named `leon/grok-baseline-capability-audit`.
- The local `leon/bak-family-goals-purchase-history` tip is `5fb47921641c7d72be433b80e1e38fc26bceb740`; the live remote branch of that name is `9354fbd98112c608a5e0e780e584daa4270f5d80`.
- A read-only GitHub comparison of live `main` (`b29fc370a86dab84148e56677a56bbeb9e3510ab`) as base and the remote-reachable feature SHA (`9354fbd98112c608a5e0e780e584daa4270f5d80`) as head returned `diverged`, with the feature SHA 25 commits ahead and 9 behind and merge base `4698a814bc3dd4f223f3bb0a846cde29108fa136`.
- Local ancestry evidence shows `9354fbd98112c608a5e0e780e584daa4270f5d80` is an ancestor of the approved-plan SHA and that the approved-plan SHA is exactly two commits ahead: `43ce075` (`docs(agents): design Grok portfolio delivery system`) and `5fb4792` (`docs(agents): plan Grok portfolio delivery rollout`). This chains a remote-reachable comparison to the local-only plan commits without updating any worktree refs.

All live remote heads observed with `git ls-remote --heads origin`:

| Remote branch | SHA |
|---|---|
| `cursor/bak-338-foundation-schema-rls-9bd8` | `fff4670fcb2f8502bdfd152616d3fa38adb2fa9d` |
| `cursor/bak-339-magic-link-auth-9bd8` | `ea5c0d1a53a8dbeab2f7f71c3aebd26dba85e` |
| `cursor/mechanical-companions-ui-spec-9bd8` | `808ce812c397b5e5f4c528f9fbb869f5e3e0982a` |
| `cursor/pre-reader-finale-9bd8` | `795c4372c3ba3767f7b6c6a138848ca126f1de90` |
| `cursor/pre-reader-mission-strip-9bd8` | `13877d1d5d03979e39be95a9a8af259531586fb1` |
| `cursor/pre-reader-tap-juice-9bd8` | `00259501c172a83cf0a1bd8e06521292ef63efde` |
| `cursor/prod-4-6-supabase-swap-host-9bd8` | `162216433bf371bf6b5eb022bf435acba501bbeb` |
| `leon/bak-family-goals-purchase-history` | `9354fbd98112c608a5e0e780e584daa4270f5d80` |
| `leon/design-review-improvements` | `4d17854e0a04790cd6e036cc2302cdd69cd59fe3` |
| `leon/space-robot-avatar-smoke` | `bc57009abcc67e68a27fa3033b5d4efcd14ecbb9` |
| `main` | `b29fc370a86dab84148e56677a56bbeb9e3510ab` |

## Existing agent policies

CI policy from `.github/workflows/ci.yml`:

- CI triggers on pushes to `main` and on pull requests.
- The workflow grants only `contents: read` to `GITHUB_TOKEN`.
- The single `verify` job runs on `[self-hosted, macOS, space-tracker]` using Node 20.
- Pull requests from forks are explicitly skipped; only pushes and same-repository pull-request heads can execute on the self-hosted Mac.
- CI runs `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` in that order.

Agent-loop policy from `.agent-loop/`:

- `project.yml` declares `main` as both default branch and PR target, requires `leon/` branch prefixes, permits one agent at a time, requires fresh-context review, and enables autonomous squash merge with branch deletion through `gh pr merge --squash --delete-branch`.
- `checks.yml` requires typecheck, lint, test, and build before a PR; migration/RLS work additionally requires `npm run test:rls`. It requires focused tests during work, the full required set before PR, and output in a per-run `verification.md`.
- `risk.yml` classifies docs-only changes as low risk and allows low- and medium-risk auto-merge. High-risk work includes workflows, environment files, Supabase/migrations, secrets, auth, RLS, payments, security, database, and deployment; it may auto-merge only after adversarial deep review.
- The only human per-occurrence gate is for irreversible outward actions: deploy, publish a release, create a cloud resource, send email, send Slack, delete remote data, rotate secrets, or force-push.
- `done-criteria.md` requires scope completion, required checks, recorded verification, fresh-context standards and spec reviews, a risk report, deep review for high-risk work, explicit confirmation for outward actions, and PR/digest records before a task is done.
- `review-rubric.md` covers standards, spec, risk, and test quality; any blocking finding stops merge.

Claude-specific repository rules from `CLAUDE.md`:

- Work is issue-branched as `leon/bak-<n>-<slug>`, commits are conventional and scoped, PRs link Linear and require green CI, and secrets must not be committed.
- It says Claude-authored commit messages end with `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`. This is a Claude-specific attribution instruction, not evidence that a Codex-authored audit commit should claim Claude authorship; this audit does not add that trailer.
- It restates autonomous builder/PR/merge behavior, required checks, fresh-context review, deep review for high-risk work, Leon's explicit confirmation for irreversible outward actions, and digest entries with revert commands.

## Current local checks

| Command | Exit code | Concise result |
|---|---:|---|
| `npm ci` | 0 | Added 560 packages and audited 561. Reported 8 vulnerabilities: 2 moderate and 6 high. Also emitted deprecation warnings for `whatwg-encoding`, `source-map@0.8.0-beta.0`, and `glob@11.1.0`. No audit fix was run. |
| `npm run typecheck` | 0 | `tsc --noEmit` completed successfully. |
| `npm run lint` | 0 | `eslint .` completed successfully with no reported findings. |
| `npm test` | 0 | Vitest passed 40 test files and 358 tests. The intentional outside-provider guard test emitted React/jsdom error output while its suite still passed. |
| `npm run build` | 0 | TypeScript plus Vite production build completed; 103 modules transformed, and PWA generation precached 8 entries and generated `dist/sw.js` plus `dist/workbox-9c191d2f.js`. |

Controller worktree-setup observation (before Task 1): npm install exited 0 and reported 8 vulnerabilities (2 moderate, 6 high); no audit fix was run. This was supplied as Task 1 context, not produced by a command run during this audit or represented by a retained external receipt. The independent `npm ci` run during Task 1 later corroborated the same count and severity split.

This task did not run `npm audit fix` or otherwise change dependencies.

## GitHub enforcement

Authenticated GitHub identity and repository metadata observed in Task 2:

```text
github.com
  ✓ Logged in to github.com account BiggestFella (keyring)
  - Active account: true
  - Git operations protocol: https
  - Token: gho_************************************
  - Token scopes: 'gist', 'read:org', 'repo', 'workflow'
```

| Repository setting | Observed value |
|---|---|
| Repository | `ch-leon/space-tracker` |
| Visibility | `PRIVATE` |
| Viewer permission | `ADMIN` |
| Default branch | `main` |
| Delete head branches on merge | `false` |
| Merge commits allowed | `true` |
| Squash merges allowed | `true` |
| Rebase merges allowed | `true` |
| GitHub Auto-merge allowed | `false` |

The merge-method settings above only allow manual merge strategies; they do not establish GitHub Auto-merge availability. The GraphQL repository field independently returned `{"data":{"repository":{"autoMergeAllowed":false}}}`.

The branch detail endpoint returned:

```json
{"name":"main","protected":false,"protection":{"enabled":false,"required_status_checks":{"checks":[],"contexts":[],"enforcement_level":"off"}}}
```

The branch-protection endpoint failed verbatim:

```text
gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)
{"message":"Upgrade to GitHub Pro or make this repository public to enable this feature.","documentation_url":"https://docs.github.com/rest/branches/branch-protection#get-branch-protection","status":"403"}
```

The repository-rulesets endpoint failed verbatim with the same availability boundary:

```text
gh: Upgrade to GitHub Pro or make this repository public to enable this feature. (HTTP 403)
{"message":"Upgrade to GitHub Pro or make this repository public to enable this feature.","documentation_url":"https://docs.github.com/rest/repos/rules#get-all-repository-rulesets","status":"403"}
```

GitHub listed one active workflow: `CI` (workflow ID `305005851`, path `.github/workflows/ci.yml`). Task 2 reconfirmed live `main` at [`b29fc370a86dab84148e56677a56bbeb9e3510ab`](https://github.com/ch-leon/space-tracker/commit/b29fc370a86dab84148e56677a56bbeb9e3510ab). The workflow at that immutable commit uses the job condition `github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`, so a pull request whose head repository is a fork cannot execute the self-hosted job. It targets `[self-hosted, macOS, space-tracker]` and declares `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` after `npm ci`. [Audited workflow](https://github.com/ch-leon/space-tracker/blob/b29fc370a86dab84148e56677a56bbeb9e3510ab/.github/workflows/ci.yml).

The ten newest completed CI runs returned by GitHub were:

| Run ID | Created (UTC) | Event / branch | Conclusion |
|---:|---|---|---|
| [33880415799](https://github.com/ch-leon/space-tracker/actions/runs/33880415799) | 2026-09-04 13:51:41 | `pull_request` / `cursor/prod-4-6-supabase-swap-host-9bd8` | failure |
| [33870328333](https://github.com/ch-leon/space-tracker/actions/runs/33870328333) | 2026-09-04 11:56:48 | `pull_request` / `cursor/prod-4-6-supabase-swap-host-9bd8` | failure |
| [33842903176](https://github.com/ch-leon/space-tracker/actions/runs/33842903176) | 2026-09-04 06:04:47 | `push` / `main` | success |
| [33842353167](https://github.com/ch-leon/space-tracker/actions/runs/33842353167) | 2026-09-04 05:56:19 | `pull_request` / `cursor/mechanical-companions-ui-spec-9bd8` | success |
| [33841897832](https://github.com/ch-leon/space-tracker/actions/runs/33841897832) | 2026-09-04 05:48:59 | `pull_request` / `cursor/mechanical-companions-ui-spec-9bd8` | failure |
| [33841861708](https://github.com/ch-leon/space-tracker/actions/runs/33841861708) | 2026-09-04 05:48:22 | `pull_request` / `cursor/mechanical-companions-ui-spec-9bd8` | failure |
| [33841324734](https://github.com/ch-leon/space-tracker/actions/runs/33841324734) | 2026-09-04 05:39:53 | `push` / `main` | success |
| [33841275975](https://github.com/ch-leon/space-tracker/actions/runs/33841275975) | 2026-09-04 05:39:06 | `pull_request` / `cursor/bak-339-magic-link-auth-9bd8` | success |
| [33841246287](https://github.com/ch-leon/space-tracker/actions/runs/33841246287) | 2026-09-04 05:38:36 | `push` / `main` | success |
| [33836786064](https://github.com/ch-leon/space-tracker/actions/runs/33836786064) | 2026-09-04 04:26:05 | `pull_request` / `cursor/bak-339-magic-link-auth-9bd8` | failure |

The newest completed run, [33880415799](https://github.com/ch-leon/space-tracker/actions/runs/33880415799), targeted commit [`162216433bf371bf6b5eb022bf435acba501bbeb`](https://github.com/ch-leon/space-tracker/commit/162216433bf371bf6b5eb022bf435acba501bbeb). Its job `101047422810` was assigned to runner ID `2`, name `space-tracker-mac`, group `Default`, with labels `self-hosted`, `macOS`, and `space-tracker`; it started at `2026-09-04T17:45:39Z`, so the self-hosted runner did pick it up. It completed with failure at `2026-09-04T17:55:39Z`. The check annotation says verbatim: `The self-hosted runner lost communication with the server. Verify the machine is running and has a healthy network connection. Anything in your workflow that terminates the runner process, starves it for CPU/Memory, or blocks its network access can cause this error.`

GitHub returned an empty `steps` array for that job. Additional log inspection failed verbatim:

```text
log not found: 101047422810
```

Consequently, the newest run proves runner pickup but does not prove that typecheck, lint, test, or build ran; each command is `UNKNOWN` for that run.

| Enforcement requirement | Verdict | Evidence |
|---|---|---|
| Default branch identified | **PASS** | Repository metadata reports `main`, consistent with the live remote HEAD evidence from Task 1. |
| Untrusted fork PRs denied on the self-hosted runner | **PASS** | The live default-branch workflow's job-level condition admits pushes and same-repository PR heads only. |
| Required checks enforced before merge | **FAIL** | `main` is unprotected; required-status-check enforcement is `off` with no checks or contexts. Branch-protection and ruleset APIs return HTTP 403 because the feature is unavailable under the current private-repository plan. |
| Auto-merge available | **FAIL** | `autoMergeAllowed` is `false`; allowed merge methods do not change that result. |
| Independent-verifier result enforceable | **FAIL** | GitHub lists only the CI workflow, and `main` has no protection/ruleset capable of requiring an independent-verifier result before merge. |
| Deployment workflow present | **FAIL** | The complete workflow list contains only `.github/workflows/ci.yml`. |
| Production version and rollback observable | **FAIL** | GitHub returned no deployments and no environments, and no deployment workflow or GitHub deployment status exposes an active production version or rollback target. This does not assert that no external host exists; external hosting was not selected or inspected in Task 2. |

## Hosting and production state

**FAIL — no GitHub-observable deployment path.** GitHub's complete workflow list contains only the active CI workflow. `GET /repos/ch-leon/space-tracker/deployments?per_page=10` returned `[]`, while `GET /repos/ch-leon/space-tracker/environments` returned `{"total_count":0,"environments":[]}`. There is therefore no observed deployment workflow/status, environment, production commit/version, or deterministic rollback target in the audited GitHub surface. No hosting provider was selected, configured, or inspected.

## Notion source state

Task 3 used the existing Notion connection as Leon Creed-Baker (`2bcd872b-594c-8194-b178-000244937be2`) in workspace `Code Heroes' Notion` (`87e9d3bb-4e63-4e90-bbd9-5bf893bb6f6f`). The connection reported fetch, search, and data-source query access as available. No email address is retained in this report, and no workspace-wide search or Code Heroes page/content inspection was performed.

| Scope check | Verdict | Direct evidence |
|---|---|---|
| Personal scope parent | **PASS** | [`Projects & Ideas`](https://app.notion.com/p/3940870d4c4481b1a0b6cfbe35688e11) fetched as page `3940870d-4c44-81b1-a0b6-cfbe35688e11`, with parent `Personal`. |
| Space Tracker project exists | **PASS** | [`Space Tracker`](https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac) fetched as page `3a70870d-4c44-81ad-818d-f915d7c0f4ac`; an exact-name query of the named Active Projects data source returned one row and `has_more: false`. |
| Space Tracker parentage | **PASS** | The Space Tracker page fetch names data source `collection://67a030ee-cd38-4357-b159-2d5b28bcc755`, database [`Active Projects`](https://app.notion.com/p/bd74f0bf781f4750b7b94d384da847b7) (`bd74f0bf-781f-4750-b7b9-4d384da847b7`), then the audited `Projects & Ideas` page in its ancestor path. The database fetch independently places Active Projects under the same `Projects & Ideas` page. The data-source fetch confirms the data-source identity and schema, not the ancestor chain. |
| `Product Documents` search completeness under `Projects & Ideas` | **UNKNOWN — 0 exact-title hits in the returned scoped results** | A bounded ranked `workspace_search`, scoped by `page_url` to the audited personal parent with `page_size=25`, returned 19 results and no result titled exactly `Product Documents`. This does not prove exhaustive descendant absence; there is no exact-hit URL or parent location in the returned results. |
| `Work Items` search completeness under `Projects & Ideas` | **UNKNOWN — 0 exact-title hits in the returned scoped results** | A bounded ranked `workspace_search`, scoped by `page_url` to the audited personal parent with `page_size=25`, returned 18 results and no result titled exactly `Work Items`. This does not prove exhaustive descendant absence; there is no exact-hit URL or parent location in the returned results. |
| `Delivery Runs` search completeness under `Projects & Ideas` | **UNKNOWN — 0 exact-title hits in the returned scoped results** | A bounded ranked `workspace_search`, scoped by `page_url` to the audited personal parent with `page_size=25`, returned 9 results and no result titled exactly `Delivery Runs`. This does not prove exhaustive descendant absence; there is no exact-hit URL or parent location in the returned results. |

The current `Active Projects` data-source schema is:

| Field | Type | Current constrained values |
|---|---|---|
| `Name` | title | — |
| `Tagline` | text | — |
| `Backend` | select | `Supabase`, `Local-only`, `Static` |
| `Platform` | multi-select | `macOS`, `iOS`, `watchOS`, `Web / PWA` |
| `Status` | select | `Building`, `Maintained`, `Paused`, `Shipped`, `Archived` |
| `Tech` | multi-select | `Swift`, `SwiftUI`, `SwiftData`, `React`, `TypeScript`, `Vite`, `Tailwind CSS`, `Phaser 3`, `Supabase`, `Gemini`, `Vitest`, `Zustand`, `Vercel` |
| `Repo` | text | — |
| `Type` | select | `App`, `Game` |
| `Last active` | date | — |

The Space Tracker row currently records `Status=Building`, `Backend=Supabase`, `Platform=[Web / PWA]`, `Repo=~/Documents/Cavehole/Space tracker (main)`, and `Last active=2026-07-24`. The page was last edited at `2026-07-24T09:27:50.942Z`. Its project narrative is therefore treated as a dated historical snapshot, not as current delivery evidence.

| Project-page claim | Verdict | Comparison with accepted Tasks 1–2 evidence |
|---|---|---|
| Repository identity/path | **PASS, with incomplete identity** | `~/Documents/Cavehole/Space tracker` is the existing original checkout path. The page omits the authoritative remote identity `https://github.com/ch-leon/space-tracker.git`; its `(main)` suffix is a branch claim, not part of the path. |
| Branch as original checkout state | **FAIL — stale** | If the page's `branch main` wording describes the original checkout's current branch, it is stale: that checkout was on `leon/bak-family-goals-purchase-history` at `5fb47921641c7d72be433b80e1e38fc26bceb740` during Task 1. The audit worktree was separately on `leon/grok-baseline-capability-audit`. |
| Branch as delivery default | **PASS** | If `branch main` identifies the delivery/default branch, it is supported: live remote HEAD and repository metadata both designate `main`, observed at `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Local `main` and cached `origin/main` were different stale refs and are not the live baseline. |
| SHA | **FAIL — incomplete** | The page supplies no SHA, so it cannot identify the current checkout or immutable delivery baseline. |
| Test count | **FAIL — stale** | The page's `251/251 tests green` is superseded by the accepted local Task 1 run: 40 files and 358 tests passed. |
| Hosting/deployment | **UNKNOWN — unsupported external-hosting claim** | The page says `no production hosting yet`. Task 2 proved only that GitHub exposes no deployment workflow, deployment, environment, production version, or rollback target; external hosting was not selected or inspected, so the broader no-hosting claim is not proven. Its statement that CI targets a self-hosted macOS runner remains consistent, but it omits the newest run's runner-communication failure and absent step/log evidence. Next action: inspect the selected hosting provider only after the provider and read-only access path are approved. |
| Issue references | **UNKNOWN — historical/unsupported** | `BAK-141`, `PRs #1–#15`, and the statement that creature/adventure work shipped without Linear issues were not audited in Tasks 1–3. They are preserved as historical wording, not promoted to current facts. Next action: audit the selected issue tracker and named references read-only before using them for planning. |
| Configured agent-loop autonomy | **PASS — confirmed configuration** | The page's configured-policy description is consistent with `.agent-loop`: `project.yml` enables the global autonomy switch and CLI-driven squash merge, `risk.yml` permits low/medium auto-merge and high-risk auto-merge after adversarial deep review, and the only human gate is for listed irreversible outward actions. |
| Runtime and platform enforcement of autonomous delivery | **UNKNOWN — unsupported** | Tasks 1–3 did not observe an agent-loop task complete its delivery/review/merge sequence. Live GitHub has Auto-merge disabled, unprotected `main`, no required checks, and no enforceable independent-verifier result; the newest CI run also failed after the self-hosted runner lost communication. Next action: after the required GitHub gates are installed, run one observed agent-loop delivery through review and CLI merge, retaining its CI, independent-verifier, risk/deep-review, merge, and digest evidence. |

The three bounded scoped searches produced zero exact-title hits in their returned results, but completeness is **UNKNOWN** and this evidence is not permission to create databases. Immediately before any Plan 2 create-database call, perform an exhaustive/manual duplicate check across descendants of the verified personal parent. Reuse any suitable exact match; create only if that check establishes that none exists and the write is separately authorized.

## Risks and contradictions

- **Delivery lines have diverged:** the remote feature SHA below the approved plan is 25 commits ahead of and 9 commits behind live remote `main`; the approved plan adds two further local-only commits on that feature line. The pre-report audit SHA must not be mistaken for an up-to-date `main` baseline.
- **Local ref drift:** local `main` is `4c29ee6153303447c531615a59946e1cfb4c1e7d`, cached `origin/main` is `a0d26e6972e61fc7153350b1fc21ac69e8ab8ac8`, and live remote `main` is `b29fc370a86dab84148e56677a56bbeb9e3510ab`. Local tracking metadata is stale relative to the live remote.
- **Audit branch is local-only:** `leon/grok-baseline-capability-audit` has no matching live remote head and does not use the documented issue-branch form `leon/bak-<n>-<slug>`.
- **Stale checks comment:** `.agent-loop/checks.yml` says the required scripts are expected to fail until BAK-120 lands, but all four required scripts exist and passed in this audit.
- **Dependency exposure:** the controller worktree-setup observation reported 8 vulnerabilities (2 moderate, 6 high), and this task's independent `npm ci` corroborated that count; severity is known, but exploitability and production relevance were not evaluated.
- **Repository policy is not platform enforcement:** the checked-in auto-merge, review, and independent-verifier policies are not enforced by GitHub. Live `main` is unprotected with required checks off, rulesets/protection are unavailable on the current private-repository plan, and repository Auto-merge is disabled. All three manual merge methods remain allowed.
- **Self-hosted runner boundary and reliability:** the live workflow denies fork PR heads, and the newest completed CI job reached the named `space-tracker-mac` runner. That job then failed because the runner lost communication; its steps are absent and its log is unavailable, so execution of typecheck, lint, test, and build in that run is unproven.
- **No deployment observability:** GitHub exposes no deployment workflow, deployment record, environment, production version, or rollback target. Hosting outside GitHub remains unassessed rather than disproved.
- **Notion delivery drift:** the Space Tracker project page is a 2026-07-24 snapshot whose branch context and test count do not match the accepted Tasks 1–2 evidence. Its configured agent-loop autonomy description is supported by repository configuration, but current end-to-end runtime behavior is unobserved and platform enforcement is absent. Its broader no-production-hosting and issue-history statements remain unsupported rather than disproved.
- **Competing-database completeness is unknown:** bounded ranked searches under the verified `Projects & Ideas` parent returned zero exact-title hits for `Product Documents`, `Work Items`, and `Delivery Runs`, but do not prove exhaustive descendant absence. Plan 2 must perform an exhaustive/manual duplicate check immediately before any create-database call; the current search does not authorize creation.

## Recommended delivery baseline

Use `main` at `b29fc370a86dab84148e56677a56bbeb9e3510ab` as the evidenced delivery baseline. The 2026-09-05 remote audit identified that SHA; the 2026-09-06 local setup verification confirms `leon/pp-delivery-system` was created clean at the same SHA as current local `origin/main`. The repository is `ch-leon/space-tracker`; the old feature branch is never an automation baseline.

The 2026-09-06 authorized setup preserves the approved design, seven plan documents, and two audit reports by exact-path import from local `leon/bak-family-goals-purchase-history` onto the clean setup branch. Do not import the feature branch's commits or product code. Historical commit/graph evidence above remains intact. Future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless the ticketing integration requires an exact generated name.

Before relying on autonomous merge, choose a repository/plan enforcement path that can require CI plus an independent-verifier result, enable GitHub Auto-merge only after those gates exist, and re-establish a completed CI run whose retained evidence shows all four required commands. Then run one observed agent-loop delivery/review/CLI-merge proof and retain the CI, verifier, risk/deep-review, merge, and digest evidence. Hosting remains a separate unresolved decision; its future baseline must expose the deployed commit/version and a deterministic rollback target.

Retain the existing Space Tracker record in the existing `Active Projects` database under the verified personal `Projects & Ideas` parent. Treat its current project narrative as historical until a separately authorized update reconciles checkout branch/SHA, test count, hosting evidence, and workflow enforcement. Before any Plan 2 create-database call, perform an exhaustive/manual duplicate check across the parent's descendants, reuse any suitable exact match, and create only if that check establishes none exists and the write is separately authorized. The bounded Task 3 search alone is not creation permission.

## Unresolved decisions

- Whether and how the local-only audit branch should be published or reconciled; this task does not authorize a push.
- Which repository/plan enforcement path will provide protected required checks or rulesets for this private repository.
- How the independent verifier will publish a GitHub-enforceable result before merge.
- How and when to run the first observed end-to-end agent-loop delivery/review/CLI-merge proof after the enforcement gates are installed.
- Whether to repair/restart the self-hosted runner and produce a fresh completed run with retained step/log evidence; Task 2 made no runner change or rerun request.
- Which hosting provider and deployment workflow will provide observable production versions and deterministic rollback; Task 2 did not select one.
- Whether the 8 dependency advisories require a dedicated remediation task after impact analysis.
- Whether the obsolete pre-BAK-120 note in `.agent-loop/checks.yml` should be corrected in a later scoped documentation change.
- Whether and when a separately authorized Notion update should reconcile the Space Tracker page's stale branch, test-count, and workflow claims; Task 3 performed no Notion write.
- Whether Plan 2 should create `Product Documents`, `Work Items`, and `Delivery Runs` under the verified personal scope. Task 3 returned zero exact-title hits in bounded ranked results, but exhaustive descendant absence is **UNKNOWN**; creation remains behind the Plan 2 write gate and an exhaustive/manual duplicate check immediately before execution.

## Evidence commands

All commands were run from the isolated worktree unless an explicit `-C` path is shown:

```text
git rev-parse --show-toplevel
git status --short
git -C '/Users/leoncreed-baker/Documents/Cavehole/Space tracker' status --short
test -e '/Users/leoncreed-baker/Documents/Cavehole/Space tracker/Archive.zip'
git branch --show-current
git rev-parse HEAD
git show-ref --heads
git worktree list --porcelain
git ls-remote --symref origin HEAD
git ls-remote --heads origin
git ls-remote origin refs/heads/main refs/heads/leon/bak-family-goals-purchase-history
git remote -v
git for-each-ref --format='%(refname) %(objectname) upstream=%(upstream:short) track=%(upstream:track)' refs/heads
git show-ref refs/remotes/origin/main
git merge-base 5fb47921641c7d72be433b80e1e38fc26bceb740 main
git merge-base --is-ancestor main 5fb47921641c7d72be433b80e1e38fc26bceb740
git rev-list --left-right --count main...HEAD
git rev-list --left-right --count refs/remotes/origin/main...HEAD
git cat-file -t b29fc370a86dab84148e56677a56bbeb9e3510ab
git log --oneline --decorate -n 8 HEAD
git log --oneline --decorate -n 6 main
git merge-base --is-ancestor 9354fbd98112c608a5e0e780e584daa4270f5d80 5fb47921641c7d72be433b80e1e38fc26bceb740
git rev-list --count 9354fbd98112c608a5e0e780e584daa4270f5d80..5fb47921641c7d72be433b80e1e38fc26bceb740
git log --oneline --reverse 9354fbd98112c608a5e0e780e584daa4270f5d80..5fb47921641c7d72be433b80e1e38fc26bceb740
gh api 'repos/ch-leon/space-tracker/compare/b29fc370a86dab84148e56677a56bbeb9e3510ab...9354fbd98112c608a5e0e780e584daa4270f5d80' --jq '{status: .status, ahead_by: .ahead_by, behind_by: .behind_by, total_commits: .total_commits, merge_base: .merge_base_commit.sha}'
sed -n '1,260p' .github/workflows/ci.yml
sed -n '1,260p' .agent-loop/project.yml
sed -n '1,260p' .agent-loop/checks.yml
sed -n '1,260p' .agent-loop/risk.yml
sed -n '1,260p' .agent-loop/done-criteria.md
sed -n '1,260p' .agent-loop/review-rubric.md
sed -n '1,320p' CLAUDE.md
npm ci
npm run typecheck
npm run lint
npm test
npm run build
git status --short
git status --ignored --short

gh auth status
gh repo view ch-leon/space-tracker --json nameWithOwner,visibility,defaultBranchRef,viewerPermission,deleteBranchOnMerge,mergeCommitAllowed,squashMergeAllowed,rebaseMergeAllowed
gh api repos/ch-leon/space-tracker/branches/main/protection
gh workflow list --repo ch-leon/space-tracker --all
gh run list --repo ch-leon/space-tracker --workflow ci.yml --limit 10
gh run view 33880415799 --repo ch-leon/space-tracker --json databaseId,status,conclusion,event,headBranch,headSha,jobs,url
gh run view 33880415799 --repo ch-leon/space-tracker --log
gh api repos/ch-leon/space-tracker/actions/jobs/101047422810
gh api repos/ch-leon/space-tracker/check-runs/101047422810
gh api repos/ch-leon/space-tracker/check-runs/101047422810/annotations
gh api graphql -f query='query { repository(owner: "ch-leon", name: "space-tracker") { autoMergeAllowed } }'
gh api 'repos/ch-leon/space-tracker/rulesets?includes_parents=true'
gh api repos/ch-leon/space-tracker/branches/main --jq '{name: .name, protected: .protected, protection: .protection}'
gh api 'repos/ch-leon/space-tracker/contents/.github/workflows/ci.yml?ref=b29fc370a86dab84148e56677a56bbeb9e3510ab' --jq .content | base64 --decode
gh api repos/ch-leon/space-tracker/actions/workflows/305005851 --jq '{id: .id, name: .name, path: .path, state: .state, html_url: .html_url}'
gh api 'repos/ch-leon/space-tracker/deployments?per_page=10'
gh api repos/ch-leon/space-tracker/environments
gh api repos/ch-leon/space-tracker/commits/main --jq '{sha: .sha, html_url: .html_url}'
gh api 'repos/ch-leon/space-tracker/contents/.github/workflows/ci.yml?ref=b29fc370a86dab84148e56677a56bbeb9e3510ab' --jq '{sha: .sha, html_url: .html_url, download_url: .download_url}'

Notion fetch `self`
Notion fetch `https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac`
Notion fetch `https://app.notion.com/p/bd74f0bf781f4750b7b94d384da847b7`
Notion fetch `collection://67a030ee-cd38-4357-b159-2d5b28bcc755`
Notion fetch `3940870d-4c44-81b1-a0b6-cfbe35688e11`
Notion query data source `collection://67a030ee-cd38-4357-b159-2d5b28bcc755` with `Name = Space Tracker`
Notion `workspace_search` for `Product Documents`, scoped by `page_url` to `https://app.notion.com/p/3940870d4c4481b1a0b6cfbe35688e11`, `page_size=25`; 19 results returned
Notion `workspace_search` for `Work Items`, scoped by `page_url` to `https://app.notion.com/p/3940870d4c4481b1a0b6cfbe35688e11`, `page_size=25`; 18 results returned
Notion `workspace_search` for `Delivery Runs`, scoped by `page_url` to `https://app.notion.com/p/3940870d4c4481b1a0b6cfbe35688e11`, `page_size=25`; 9 results returned
```
