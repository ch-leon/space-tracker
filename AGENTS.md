# Space Tracker

Kid-facing family routine tracker. `CLAUDE.md` covers how the app is built.
`CONTEXT.md` is the domain glossary. This file is how work moves through the repo.

## Development process

1. **Issues.** Work comes in as GitHub issues. Each issue has one plain-language
   "Done when" line. Keep a single `Status:` comment and update that comment in
   place.
2. **Build.** Cursor cloud agents, Claude Code on the web, or Codex — whichever
   has usage left. One focused change per PR (`Closes #N`). Big refactors run
   alone. Open the PR as a draft while iterating. Do not force-push, and do not
   rebase commits that have already been pushed.
3. **Check.** Always a different tool, or a fresh session, from the one that
   built it. The checker reviews the diff against the issue's "Done when" line,
   lists problems rather than rewriting code, and posts one explicit verdict
   for the exact head SHA:

   `CHECKER VERDICT: APPROVE at <full sha>`

   or

   `CHECKER VERDICT: REQUEST_CHANGES at <full sha>`
4. **Prove.** CI must be green: `npm run typecheck`, `npm run lint`, `npm test`,
   and `npm run build`. Nothing is done on an agent's say-so. Screenshots go in
   the PR or a CI artifact, never in a commit.
5. **Play-test.** Leon gets the live preview link and one line on what to try.
   Bugs he finds are batched into one fix-up PR.
6. **Merge.** The Space Tracker bot marks the PR ready and squash-merges it,
   after verifying the exact head SHA, once CI is green and an independent
   checker has approved that same SHA. It does not wait for Leon. Escalate to
   Leon for a product, scope, or design call, a Supabase schema or live
   migration change, a CI or test guardrail change, spend, or an account or
   auth change.

## Checks

What CI runs on every PR:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run test:rls` is live-DB only. It is not part of CI.

## Cloud environment

`scripts/cloud-setup.sh` makes a cloud session ready to work. It is idempotent:
it ensures Node 20 (the major CI uses) and runs `npm ci` when `node_modules` is
missing or `package-lock.json` has changed.

- Cursor cloud agents run it from `.cursor/environment.json` (`install`) when
  the environment is built. A failure exits non-zero.
- Claude Code on the web runs it from the SessionStart hook in
  `.claude/settings.json`, only when `CLAUDE_CODE_REMOTE=true`. A failure is
  logged and the session continues.
