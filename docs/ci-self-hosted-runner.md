# CI — self-hosted macOS runner

GitHub-hosted runners are unavailable on this account (billing/spending limit), so CI runs
on a **self-hosted macOS runner** (Leon's Mac) — free, no Actions minutes consumed. This
mirrors the setup used by the Mustard and Pulse repos.

## How it's wired
- **Runner install:** `~/actions-runner-space-tracker/` (registered to `ch-leon/space-tracker`).
- **Labels:** `self-hosted, macOS, ARM64, space-tracker`. The custom `space-tracker` label
  ensures only this repo's runner picks up the jobs.
- **Service:** launchd — `actions.runner.ch-leon-space-tracker.space-tracker-mac`
  (auto-starts on login). Logs in `~/Library/Logs/actions.runner.ch-leon-space-tracker.*`.
- **Workflow:** `.github/workflows/ci.yml` → `runs-on: [self-hosted, macOS, space-tracker]`.

## Security
Self-hosted runners must never execute untrusted fork-PR code. `ci.yml` gates to pushes and
to PRs whose head branch is in this same repo:
`if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`

## Manage the runner
```bash
cd ~/actions-runner-space-tracker
./svc.sh status     # check
./svc.sh stop       # stop
./svc.sh start      # start
# Remove entirely:
./svc.sh uninstall
TOKEN=$(gh api -X POST repos/ch-leon/space-tracker/actions/runners/remove-token --jq .token)
./config.sh remove --token "$TOKEN"
```

## To re-register on a new machine
```bash
mkdir ~/actions-runner-space-tracker && cd $_
# download the runner (or copy binaries from another actions-runner dir), then:
TOKEN=$(gh api -X POST repos/ch-leon/space-tracker/actions/runners/registration-token --jq .token)
./config.sh --url https://github.com/ch-leon/space-tracker --token "$TOKEN" \
  --name space-tracker-mac --labels space-tracker --work _work --unattended --replace
./svc.sh install && ./svc.sh start
```

> If GitHub-hosted billing is later restored, switch `runs-on` back to `ubuntu-24.04`
> (and re-add `cache: npm`) to move CI back to hosted runners.
