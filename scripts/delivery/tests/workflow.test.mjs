import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { retryHistory } from "./retry-fixture.mjs";

test("delivery workflow guards forks and pp branches with immutable PR-head checkout", () => {
  const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
  for (const fragment of ["types: [opened, synchronize, reopened]", "contents: read", "name: delivery-verification", "github.event.pull_request.head.repo.full_name == github.repository", "runs-on: [self-hosted, macOS, space-tracker]", "ref: ${{ github.event.pull_request.head.sha }}", "fetch-depth: 0", "startsWith(github.head_ref, 'leon/pp-')", "vars.PP7_BOOTSTRAP_HEAD_SHA", "scripts/delivery/validate-verification.mjs"]) assert.ok(workflow.includes(fragment), fragment);
  assert.doesNotMatch(workflow, /pull_request_target|gh pr merge|contents: write|persist-credentials: true|npm ci/);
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

test("workflow supplies only the current attempt's exact committed retry context", () => {
  const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
  for (const fragment of ["retry-context.json", "--retry-context", "attempt > 1", "retryContexts.length !== 1", "retryContexts[0] !== retryPath", "Missing prior Git objects fail closed"]) assert.ok(workflow.includes(fragment), fragment);
  assert.doesNotMatch(workflow, /curl|wget|continue-on-error/);
});

const bootstrapBase = "f9e30115089ebe6a89a5bcf3d0cb8ffb93d88adf";
const bootstrapPredecessor = "6f8e55e11bb8203c6ef21a6747891f6dceee945f";
const bootstrapHead = "1111111111111111111111111111111111111111";
const bootstrapChanged = [
  ".agents/skills/manual-notion-pilot/SKILL.md",
  ".github/workflows/delivery-verification.yml",
  "AGENTS.md",
  "scripts/delivery/tests/manual-notion-pilot.test.mjs",
  "scripts/delivery/tests/workflow.test.mjs",
];
const bootstrapResolutionChanged = [
  ".github/workflows/delivery-verification.yml",
  "scripts/delivery/tests/workflow.test.mjs",
];

function runWorkflowWithFakeGit(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "space-tracker-workflow-"));
  const bin = join(root, "bin");
  const npmLog = join(root, "npm.log");
  try {
    mkdirSync(bin);
    writeFileSync(npmLog, "");
    const fakeGit = join(bin, "git");
    const fakeNpm = join(bin, "npm");
    writeFileSync(fakeGit, `#!/usr/bin/env node
const args = process.argv.slice(2);
if (args.includes("rev-list")) {
  process.stdout.write(process.env.FAKE_PARENTS + "\\n");
} else if (args.includes("--name-only")) {
  const ref = args.at(-2);
  const paths = ref === process.env.BOOTSTRAP_PREDECESSOR
    ? JSON.parse(process.env.FAKE_RESOLUTION_CHANGED)
    : JSON.parse(process.env.FAKE_CHANGED);
  process.stdout.write(paths.join("\\0") + "\\0");
} else {
  process.stderr.write("unexpected fake git call: " + JSON.stringify(args) + "\\n");
  process.exit(2);
}
`);
    writeFileSync(fakeNpm, `#!/usr/bin/env node
import { appendFileSync } from "node:fs";
appendFileSync(process.env.FAKE_NPM_LOG, JSON.stringify(process.argv.slice(2)) + "\\n");
process.exit(Number(process.env.FAKE_NPM_STATUS ?? "0"));
`);
    chmodSync(fakeGit, 0o755);
    chmodSync(fakeNpm, 0o755);

    const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
    const script = workflow.split("node --input-type=module <<'NODE'\n")[1].split("\n          NODE")[0];
    const env = {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      DELIVERY_REPOSITORY: "ch-leon/space-tracker",
      DELIVERY_PR_NUMBER: "45",
      DELIVERY_BASE_SHA: bootstrapBase,
      DELIVERY_HEAD_SHA: bootstrapHead,
      DELIVERY_BOOTSTRAP_HEAD_SHA: bootstrapHead,
      BOOTSTRAP_PREDECESSOR: bootstrapPredecessor,
      FAKE_PARENTS: `${bootstrapHead} ${bootstrapPredecessor}`,
      FAKE_CHANGED: JSON.stringify(bootstrapChanged),
      FAKE_RESOLUTION_CHANGED: JSON.stringify(bootstrapResolutionChanged),
      FAKE_NPM_LOG: npmLog,
      ...overrides,
    };
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd: root,
      encoding: "utf8",
      timeout: 15000,
      env,
    });
    return { result, npmCalls: readFileSync(npmLog, "utf8").trim().split("\n").filter(Boolean).map(JSON.parse) };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("workflow permits only the immutable one-use PP-7 bootstrap identity and reruns delivery tests", () => {
  const { result, npmCalls } = runWorkflowWithFakeGit();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PASS .* exact PP-7 manual-pilot bootstrap/);
  assert.deepEqual(npmCalls, [["run", "delivery:test"]]);
});

test("workflow fails the exact PP-7 bootstrap when the delivery suite fails", () => {
  const { result, npmCalls } = runWorkflowWithFakeGit({ FAKE_NPM_STATUS: "7" });
  assert.equal(result.status, 7);
  assert.doesNotMatch(result.stdout, /PASS .* exact PP-7 manual-pilot bootstrap/);
  assert.deepEqual(npmCalls, [["run", "delivery:test"]]);
});

for (const [name, overrides] of [
  ["wrong repository", { DELIVERY_REPOSITORY: "example/space-tracker" }],
  ["wrong PR", { DELIVERY_PR_NUMBER: "46" }],
  ["wrong base", { DELIVERY_BASE_SHA: "2222222222222222222222222222222222222222" }],
  ["missing attested head", { DELIVERY_BOOTSTRAP_HEAD_SHA: "" }],
  ["wrong attested head", { DELIVERY_BOOTSTRAP_HEAD_SHA: "2222222222222222222222222222222222222222" }],
  ["non-direct history", { FAKE_PARENTS: `${bootstrapHead} 3333333333333333333333333333333333333333` }],
  ["extra cumulative path", { FAKE_CHANGED: JSON.stringify([...bootstrapChanged, "src/escape.ts"]) }],
  ["missing cumulative path", { FAKE_CHANGED: JSON.stringify(bootstrapChanged.slice(1)) }],
  ["extra resolution path", { FAKE_RESOLUTION_CHANGED: JSON.stringify([...bootstrapResolutionChanged, "AGENTS.md"]) }],
]) test(`workflow refuses PP-7 bootstrap on ${name} and falls through to strict validation`, () => {
  const { result, npmCalls } = runWorkflowWithFakeGit(overrides);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr, "Expected exactly one attempt-aware packet and matching verifier sibling.\n");
  assert.deepEqual(npmCalls, []);
});

for (const missing of [false, true]) test(`workflow executable retry gate ${missing ? "rejects missing context" : "reaches only unavailable capability"}`, () => {
  const f = retryHistory(missing ? { contextWrite() {} } : {});
  try {
    const workflow = readFileSync(new URL("../../../.github/workflows/delivery-verification.yml", import.meta.url), "utf8");
    // The minimal Git fixture has no application scripts; use the real CLI under test.
    const script = workflow.split("node --input-type=module <<'NODE'\n")[1].split("\n          NODE")[0]
      .replace("'scripts/delivery/validate-verification.mjs'", JSON.stringify(join(import.meta.dirname, "../validate-verification.mjs")));
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: f.current.cwd, encoding: "utf8", timeout: 15000, env: { ...process.env, DELIVERY_BASE_SHA: f.current.baseSha, DELIVERY_HEAD_SHA: f.current.headSha } });
    assert.equal(result.status, 1);
    if (missing) { assert.equal(result.stdout, ""); assert.equal(result.stderr, "Expected only the exact current attempt retry context.\n"); }
    else { assert.equal(result.stderr, ""); assert.deepEqual(JSON.parse(result.stdout).errors.map((e) => e.code), ["capability_unavailable"]); }
  } finally { f.cleanup(); }
});
