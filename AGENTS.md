# Space Tracker Agent Contract

## Authority and precedence

- Notion owns approved product intent; the immutable packet is a delivery snapshot, not a new source of truth.
- Git owns code, technical plans, ADRs, tests, workflow, and evidence artifacts.
- This file is the platform-neutral repository contract. Platform adapters may explain how to invoke it, but may not weaken its gates or change its scope.
- The executor stops when sources conflict or the packet validator fails. Conflicts must be resolved by the appropriate owner before work resumes.

## Required reading

Before planning, implementing, verifying, or delivering a packet, read:

- `CONTEXT.md` for shared domain language;
- `CLAUDE.md` for existing project architecture and Claude-specific guidance;
- the relevant PRD or specification in `docs/`;
- `.agent-loop/project.yml` for repository identity, branch policy, and the autonomy kill switch;
- `.agent-loop/checks.yml` for required verification commands;
- `.agent-loop/risk.yml` for risk classes and outward-action gates;
- `.agent-loop/done-criteria.md` for completion requirements; and
- `.agent-loop/review-rubric.md` for fresh-context review requirements.

## Work packet gate

- Work starts only from a complete, immutable work packet whose approved sources, base commit, scope, acceptance criteria, verification methods, risk, environment, executor, retry limit, cost limit, and rollback policy are declared.
- `Ready` authorizes the declared delivery path only when packet validation passes. It does not authorize changing approved intent, bypassing risk, secrets, CI, smoke, or rollback requirements.
- Recompute and check the packet version and dispatch identity at dispatch. A stale, incomplete, changed, duplicated, or unsupported packet is not executable.
- Do not implement, dispatch, or mark work complete while the packet is missing, invalid, not `Ready`, or contradicted by an authoritative source.

## Branch and isolation rules

- Use an isolated branch, worktree, or Cloud Agent from the packet's exact base commit.
- Future personal-project ticket branches use `leon/pp-<ticket-id>-<slug>` unless the ticketing integration requires an exact generated name. Preserve that integration's configured name when required; never silently translate between ticket systems. The setup branch is `leon/pp-delivery-system`, not the old feature branch.
- Keep one packet and one delivery run scoped to one isolated workspace. Do not mix unrelated work or dirty paths into a change.
- Never stage `Archive.zip` or unrelated dirty files. Inspect the staged path list before committing.

## Test-first implementation

- Implement the smallest change that satisfies the approved packet and its acceptance criteria.
- Use test-first development for behavior and pure logic: establish a meaningful failing test when applicable, make it pass, then refactor without broadening scope.
- Test observable behavior through public interfaces. For database changes, include the required Row-Level Security proof that a different family cannot read or write the rows.
- Preserve existing architecture and project vocabulary; do not replace or rewrite unrelated workflows.

## Required checks

Run and record the results of all of the following before requesting review or delivery:

```bash
npm run delivery:check
npm run typecheck
npm run lint
npm test
npm run build
```

Run any packet-specific checks and the applicable RLS checks as well. A check that cannot run is a failure or an explicitly recorded limitation, not an implied pass.

## Risk and outward actions

- Apply `.agent-loop/risk.yml` to both the ticket labels and touched paths, using the highest applicable risk class.
- High-risk work requires the specified deep review; no risk classification authorizes bypassing independent verification.
- Irreversible outward actions, including deployment, release publication, external messages, remote-data deletion, cloud-resource creation, secret rotation, and force-push, stop for Leon's explicit yes/no confirmation.
- Code Heroes is out of scope. Do not access, modify, or reuse Code Heroes work for a Space Tracker delivery.

## Independent verification

- A fresh verifier reviews the exact produced commit, reruns the packet's verification plan and required checks, and maps objective evidence to every acceptance criterion.
- The verifier returns only `PASS` or `FAIL` with actionable evidence and does not fix its own findings or approve its own implementation.
- A failed verification remains recorded and must be remediated in a bounded, new attempt; it must not be silently rewritten.

## Merge, deployment, smoke, and rollback

- Merge only after packet validation, required checks, risk review, and independent verification pass.
- Deploy only through the declared delivery path and only after the applicable outward-action confirmation. A `Ready` packet does not bypass deployment, smoke, or rollback requirements.
- A fresh smoke check verifies the declared live journey or request against the deployed commit or version.
- On live failure, stop or roll back according to the packet policy, verify the restored version, and record the failed and restored versions. Do not conceal a failed deployment by rewriting evidence.

## Evidence and receipts

- Preserve immutable, append-only evidence for each attempt under `.agent-loop/runs/<run-id>/`, including verification output, review reports, risk findings, and the final receipt where applicable.
- Record the exact packet version, run, branch, base and head commits, checks, acceptance-criteria results, verifier identity and verdict, deployment/smoke evidence, known limitations, and rollback or undo path.
- Receipts describe the observable product or operational outcome in plain language and are not a substitute for the authoritative Notion intent or Git artifacts.

## Platform-specific guidance

- Preserve `CLAUDE.md`; Claude-specific instructions apply to Claude only and do not redefine the shared contract. Existing Claude workflows and `.claude/` configuration remain intact.
- Cursor, Grok, GPT, and other agents consume this repository-owned contract through their platform adapters. Adapters may add invocation details but may not authorize `Ready`, relax validation, merge, deploy, or approve their own evidence.
- When a platform's capabilities or integrations differ, stop at the documented gate and report the limitation rather than inventing an equivalent or silently translating a workflow.
