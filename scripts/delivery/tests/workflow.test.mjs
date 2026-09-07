import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("delivery workflow guards forks and pp branches with immutable PR-head checkout", () => {
  const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
  for (const fragment of ["types: [opened, synchronize, reopened]", "contents: read", "name: delivery-verification", "github.event.pull_request.head.repo.full_name == github.repository", "runs-on: [self-hosted, macOS, space-tracker]", "ref: ${{ github.event.pull_request.head.sha }}", "fetch-depth: 0", "startsWith(github.head_ref, 'leon/pp-')", "npm ci", "scripts/delivery/validate-verification.mjs"]) assert.ok(workflow.includes(fragment), fragment);
  assert.doesNotMatch(workflow, /pull_request_target|gh pr merge|contents: write|persist-credentials: true/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /packets\.length !== 1/);
  assert.match(workflow, /verifications\.length !== 1/);
});

test("aggregate executes Node delivery suites and application discovery excludes them", () => {
  const config = readFileSync(new URL("../../../vite.config.ts", import.meta.url), "utf8");
  assert.ok(config.includes("scripts/delivery/tests/**/*.test.mjs"));
  const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.scripts["delivery:test"], "node --test scripts/delivery/tests/*.test.mjs");
  assert.ok(pkg.scripts["delivery:check"].includes("npm run delivery:test"));
  assert.ok(pkg.scripts["delivery:check"].includes("check-fixtures.mjs"));
});

test("autonomy is OFF until trusted atomic capabilities exist, regardless of offline aggregate success", () => {
  const config = readFileSync(new URL("../../../.agent-loop/project.yml", import.meta.url), "utf8");
  assert.match(config, /auto_merge_enabled: false/);
  assert.match(config, /autonomy OFF.*trusted atomic merge\/cancellation\/provenance capabilities/);
  assert.match(config, /pr_merge_command: "gh pr merge --squash --delete-branch".*non-invocable/);
  const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
  assert.match(workflow, /timeout-minutes: 15/);
  assert.doesNotMatch(workflow, /continue-on-error|capability_unavailable/);
});
