# Space Tracker Agent Contract

## Authority and precedence

- Notion owns approved product intent; the immutable packet is a delivery snapshot, not a new source of truth.
- Git owns code, technical plans, ADRs, tests, workflow, and evidence artifacts.
- This file is the platform-neutral repository contract. Platform adapters may explain how to invoke it, but may not weaken its gates or change its scope.
- The executor stops when sources conflict or the packet validator fails. Conflicts must be resolved by the appropriate owner before work resumes.
- The Space Tracker Product Manager may authorise and mark an item `Ready` when its current packet is complete and validated, including large or High-risk repository work. Size is not an approval boundary; decomposition is a risk-control decision.
- Product Manager `Ready` authorises the packet's declared implementation, independent verification, merge, deployment, smoke, rollback, and receipt path. No extra prompt is required for those declared steps.
- The Product Manager must not implement or verify product code. The Delivery Manager must not change product intent and must not verify its own orchestration. Implementation and verification use separate fresh Cursor Auto agents; contract-v2 runs may use managed Cloud Agent or self-hosted isolation, and must record that target in the Delivery Run.
- Consult Leon only for undeclared new spend, credential/account/permission changes, destructive remote actions, production data migrations without proven rollback, or unresolved material privacy, legal, or family-policy decisions. This never weakens CI, risk, fresh-review, evidence, smoke, or rollback gates.

## Required reading

Before planning, implementing, verifying, or delivering a packet, read:

- `CONTEXT.md` for shared domain language;
- `CLAUDE.md` for existing project architecture and context (non-Claude agents must not assume its Claude-only commands or tools work for them);
- the relevant PRD or specification in `docs/`;
- `.agent-loop/project.yml` for repository identity, branch policy, and the autonomy kill switch;
- `.agent-loop/checks.yml` for required verification commands;
- `.agent-loop/risk.yml` for risk classes and outward-action gates;
- `.agent-loop/done-criteria.md` for completion requirements; and
- `.agent-loop/review-rubric.md` for fresh-context review requirements.

## Work packet gate

- Work starts only from a complete, immutable work packet whose approved sources, base commit, scope, acceptance criteria, verification methods, risk, environment, executor, retry limit, cost limit, and rollback policy are declared.
- `Ready` authorizes the declared delivery path only when packet validation passes, with the Product Manager's recorded authorisation covering the declared implementation, independent verification, merge, deployment, smoke, rollback, and receipt path. It does not authorize changing approved intent, bypassing risk, secrets, CI, smoke, or rollback requirements.
- Recompute and check the packet version and dispatch identity at dispatch. A stale, incomplete, changed, duplicated, or unsupported packet is not executable.
- Do not implement, dispatch, or mark work complete while the packet is missing, invalid, not `Ready`, or contradicted by an authoritative source.
- A verifier `FAIL` terminalizes the current attempt and may set the Work Item to `Blocked`. If the immutable Product-Manager-authorised packet, version, and sources are unchanged and a valid bounded `retryAuthorization` confirms the next attempt is within attempt, cost, and applicable runtime limits, the Delivery Manager may CAS-transition the Work Item directly from `Blocked` to `In progress` for that new attempt without marking `Ready` again. The immutable packet retains the original `Ready` authorisation; the current Work Item state is separate.
- Any hashed-field, source, base, risk, acceptance-criteria, or scope change returns the Work Item to `Draft` or `Needs input` and requires the Product Manager to authorise the changed packet as `Ready` again. A retry never overwrites a prior run, artifact, or PR.

### Manual Notion-only pilot exception

- The serialized Space Tracker delivery path may use `.agents/skills/manual-notion-pilot/SKILL.md`, one ticket at a time, for one manually initiated, serialized interactive Delivery Manager invocation. It may deliver Product-Manager-authorised product-code or documentation work at any declared risk when the verification and rollback plan is executable. No other project, routine, scheduled run, or parallel coordinator may use this exception.
- The exception replaces only the transaction-capable adapter requirement for this bounded manual mode. Product Manager `Ready`, the kill switch, exact-path scope, current `origin/main` base, source and repository allowlists, one active run, isolated implementation, separate verification, bounded execution, evidence, and the gated automatic merge rule all remain required.
- Notion's non-transactional writes require a fail-closed re-fetch before Cursor starts. The strict production `claim-and-dispatch` path remains unchanged and OFF.

## Branch and isolation rules

- Use an isolated branch, worktree, or Cloud Agent from the packet's exact base commit.
- Validated portable-packet work uses `leon/pp-<ticket-id>-<slug>`. Legacy or integration-generated Linear work may keep its configured `leon/bak-<number>-<slug>` name; never rename or translate silently. The setup branch remains `leon/pp-delivery-system`; the old feature branch is not the baseline.
- Retry attempt `N > 1` uses `leon/pp-<ticket-id>-<slug>-attempt-<N>` in a fresh workspace. The initial attempt keeps `leon/pp-<ticket-id>-<slug>`, and legacy or integration-generated Linear work keeps its configured format.
- Keep one packet and one delivery run scoped to one isolated workspace. Do not mix unrelated work or dirty paths into a change.
- Never stage `Archive.zip` or unrelated dirty files. Inspect the staged path list before committing. Preserve every prior retry run, artifact, and PR; each attempt gets a new branch, workspace, run, artifact directory, and PR.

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
- Product Manager `Ready` covers implementation, independent verification, merge, deployment, smoke, rollback, and receipt steps declared in the validated packet; no second prompt is required for those declared steps. Consult Leon only for undeclared new spend, credential/account/permission changes, destructive remote actions, production data migrations without proven rollback, or unresolved material privacy, legal, or family-policy decisions.
- Apply the declared risk policy and all CI, fresh-review, evidence, smoke, and rollback gates even when `Ready` covers the delivery path. Never treat `Ready` as permission to expand scope or weaken a gate.
- Code Heroes is out of scope. Do not access, modify, or reuse Code Heroes work for a Space Tracker delivery.

## Independent verification

- A fresh pre-merge verifier reviews the exact produced commit, reruns the packet's verification plan and required checks, and maps every acceptance criterion to objective evidence or an explicitly permitted deferral.
- For new contract-v2 runs, `run.executionTarget` is required and must be exactly `managed-cloud` or `self-hosted`. The independent v2 verifier artifact must also record its own top-level `executionTarget` with one of those values. `managed-cloud` means the provider-hosted isolated agent environment and does not require Cursor Remote Control. The packet's product environment (`Local`, `Preview`, or `Production`) is a separate fact; never infer the execution target from a workspace path or prose.
- Live RLS acceptance criteria remain mandatory on managed Cloud Agent runs. Required credentials belong only in the provider runtime secret store and never in packets, Git, Notion, prompts, logs, receipts, or screenshots.
- A `Live` acceptance criterion targeting Preview or Production may be marked `DEFERRED` only for the post-merge receipt gate. `Automated`, `Visual`, and `Local` `Live` criteria must have evidence before merge and may not be deferred.
- The verifier's overall verdict remains strictly `PASS` or `FAIL`; `DEFERRED` is an eligible per-criterion state, never a third overall verdict. Verifier `PASS` means merge-ready, not `Done`.
- The verifier does not fix its own findings or approve its own implementation.
- A failed verification remains recorded and must be remediated in a bounded, new attempt; it must not be silently rewritten.

## Merge, deployment, smoke, and rollback

- A fresh verifier `PASS` plus green required checks authorises the Delivery Manager to merge automatically after it revalidates the exact head, base ancestry, packet hash, changed paths, and kill switch. A verifier `FAIL`, red or missing check, stale state, changed scope, missing evidence, or kill switch `ON` must never merge.
- Deploy only through the declared delivery path and only after the applicable outward-action confirmation. A `Ready` packet does not bypass deployment, smoke, or rollback requirements.
- After merge, deployment and smoke checks must convert every eligible deferred Preview or Production `Live` criterion to actual `PASS` in the validated append-only receipt before the work can become `Done`.
- Missing deferred-criterion evidence blocks `Done` and requires the packet's block or rollback path. A fresh smoke check verifies the declared live journey or request against the deployed commit or version.
- On live failure, stop or roll back according to the packet policy, verify the restored version, and record the failed and restored versions. Do not conceal a failed deployment by rewriting evidence.

## Evidence and receipts

- For `leon/pp-*` pull requests, the authoritative committed portable packet and verifier artifacts are `delivery/runs/<safe-dispatch-id>/work-packet.json` and `delivery/runs/<safe-dispatch-id>/verification.json`, exactly as the future pull-request gate expects.
- For contract v1, `<safe-dispatch-id>` is `<ticket.version>-attempt-<delivery.attempt>`, derived from the validated packet: `<ticket.version>` is a 64-character lowercase hexadecimal version and `<delivery.attempt>` is a safe integer. Use this value as the directory component, never raw ticket or user path text; each retry attempt therefore has its own directory.
- `.agent-loop/runs/<run-id>/` remains the linked legacy/orchestration summary and evidence record. It must reference the authoritative portable artifacts rather than replace them; artifacts do not need to be duplicated across both locations.
- Record the exact packet version, run, branch, base and head commits, checks, acceptance-criteria results, verifier identity and verdict, deployment/smoke evidence, known limitations, and rollback or undo path.
- The receipt is an append-only Delivery Run in Notion with links to authoritative GitHub, run, and hosting evidence. If a repository receipt is created, keep it under `.agent-loop/runs/` and link it. Receipts describe the observable product or operational outcome in plain language and are not a substitute for the authoritative Notion intent or Git artifacts.

## Platform-specific guidance

- Preserve `CLAUDE.md`; Claude-specific instructions apply to Claude only and do not redefine the shared contract. Existing Claude workflows and `.claude/` configuration remain intact.
- Non-Claude agents read `CLAUDE.md` for architecture and context only; they must not assume Claude-only commands or tools work for them. Cursor, Grok, GPT, and other agents consume this repository-owned contract through their platform adapters. Adapters may add invocation details but may not relax validation or approve their own evidence.
- The Space Tracker Product Manager may author and refine product intent and mark an item `Ready`; it must not implement and must not verify product code. The Delivery Manager may validate, claim, dispatch, orchestrate, reconcile, and perform the gated automatic merge; it must not change product intent, implement, or verify. Implementation and verification use distinct fresh Cursor Auto agents.
- Shared Grok computers and Bot names are not security isolation. Use the exact Space Tracker Notion and repository starting locations plus source and action allowlists. Stop on any unrelated project access, reuse, or routing, including Code Heroes.
- Cursor Remote Control is an optional self-hosted-machine feature, not a prerequisite for managed Cloud Agent execution. An existing v1 packet that declares the Mac cannot be silently translated to managed Cloud; issue a fresh v2 packet and Ready authorization when the approved execution lane changes.
- When a platform's capabilities or integrations differ, stop at the documented gate and report the limitation rather than inventing an equivalent or silently translating a workflow.
