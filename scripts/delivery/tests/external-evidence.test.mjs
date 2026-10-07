import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  assertRouteRunner,
  classifyDeliveryRoute,
  evidenceRefName,
  externalValidationArgs,
} from "../lib/external-evidence.mjs";

const VERSION = "ab".repeat(32);
const OTHER_VERSION = "cd".repeat(32);
const OTHER_HEAD = "2222222222222222222222222222222222222222";
const LIB = new URL("../lib/external-evidence.mjs", import.meta.url).pathname;

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const packetPathFor = (version, attempt) => `delivery/runs/${version}-attempt-${attempt}/work-packet.json`;

function git(cwd, args, { input } = {}) {
  const result = execGit(cwd, args, { input, encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || `git ${args.join(" ")} failed`);
  return result.stdout.trim();
}

function execGit(cwd, args, { input, encoding } = {}) {
  return spawnSync("git", ["-c", "core.autocrlf=false", "-c", "commit.gpgsign=false", ...args], {
    cwd,
    input,
    encoding,
    env: gitEnv(),
  });
}

function gitEnv() {
  return {
    ...process.env,
    GIT_AUTHOR_NAME: "Fixture",
    GIT_AUTHOR_EMAIL: "fixture@example.test",
    GIT_COMMITTER_NAME: "Fixture",
    GIT_COMMITTER_EMAIL: "fixture@example.test",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
    GIT_TERMINAL_PROMPT: "0",
  };
}

function write(cwd, path, bytes) {
  const destination = join(cwd, path);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, bytes);
}

function commitAll(cwd, message) {
  const added = execGit(cwd, ["add", "--all"]);
  assert.equal(added.status, 0, added.stderr?.toString());
  const committed = execGit(cwd, ["commit", "-qm", message]);
  assert.equal(committed.status, 0, committed.stderr?.toString());
  return git(cwd, ["rev-parse", "HEAD"]);
}

function buildFixture(options = {}) {
  const attempt = options.attempt ?? 1;
  const version = options.pathVersion ?? VERSION;
  const jsonVersion = options.jsonVersion ?? version;
  const root = mkdtempSync(join(tmpdir(), "external-evidence-"));
  const product = join(root, "product");
  const bare = join(root, "bare.git");
  const evidence = join(root, "evidence");
  mkdirSync(product);
  mkdirSync(bare);
  const productInit = execGit(product, ["init", "-q", "-b", "main"]);
  assert.equal(productInit.status, 0, productInit.stderr);
  const bareInit = execGit(bare, ["init", "-q", "--bare"]);
  assert.equal(bareInit.status, 0, bareInit.stderr);
  write(product, "README.md", "base\n");
  const baseSha = commitAll(product, "base");
  const packetPath = packetPathFor(version, attempt);
  write(product, packetPath, `${JSON.stringify({ ticket: { id: "PP-17", version: jsonVersion }, delivery: { attempt: options.jsonAttempt ?? attempt } })}\n`);
  if (options.siblings === "in-pr") write(product, packetPath.replace("work-packet.json", "verification.json"), "{}\n");
  if (options.siblings === "retry-only") write(product, packetPath.replace("work-packet.json", "retry-context.json"), "{}\n");
  if (options.siblings === "two-packets") write(product, packetPathFor(OTHER_VERSION, attempt), "{}\n");
  const productHead = commitAll(product, "packet");
  execGit(product, ["remote", "add", "origin", bare]);
  const pushed = execGit(product, ["push", "-q", "origin", "HEAD:refs/heads/main"]);
  assert.equal(pushed.status, 0, pushed.stderr?.toString());

  const verification = Buffer.from('{"kind":"verification"}\n');
  const retry = Buffer.from('{"kind":"retry"}\n');
  const files = { "verification.json": Buffer.from(verification) };
  if (attempt > 1) files["retry-context.json"] = Buffer.from(retry);
  if (options.extraFile) files["notes.txt"] = Buffer.from("nope\n");
  const digests = Object.fromEntries(Object.entries(files).filter(([name]) => name !== "notes.txt").map(([name, bytes]) => [name, sha256(bytes)]));
  if (options.tamperDigest) files["verification.json"] = Buffer.from('{"kind":"tampered"}\n');
  const manifest = {
    productHead: options.manifestHead ?? productHead,
    ticketVersion: options.manifestVersion ?? jsonVersion,
    attempt: options.manifestAttempt ?? attempt,
    files: options.manifestFiles ?? digests,
  };
  if (!options.omitManifest) files["manifest.json"] = Buffer.from(`${JSON.stringify(manifest)}\n`);
  if (options.omitVerification) delete files["verification.json"];
  if (!options.skipPublish) publishEvidence(evidence, bare, evidenceRefName(options.refHead ?? productHead, options.refVersion ?? jsonVersion, options.refAttempt ?? attempt), files);
  const argvPath = join(root, "argv.json");
  mkdirSync(join(product, "scripts/delivery"), { recursive: true });
  writeFileSync(join(product, "scripts/delivery/validate-verification.mjs"), `import { writeFileSync } from "node:fs";
writeFileSync(process.env.VALIDATOR_ARGV, JSON.stringify(process.argv.slice(2)));
process.exit(Number(process.env.VALIDATOR_STATUS ?? "0"));
`);
  return {
    root, product, baseSha, productHead, packetPath, argvPath, attempt, version: jsonVersion,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function publishEvidence(evidence, bare, ref, files) {
  assert.equal(typeof ref, "string", ref);
  mkdirSync(evidence);
  execGit(evidence, ["init", "-q", "-b", "evidence"]);
  for (const [name, bytes] of Object.entries(files)) write(evidence, name, bytes);
  commitAll(evidence, "evidence");
  execGit(evidence, ["remote", "add", "origin", bare]);
  const pushed = execGit(evidence, ["push", "-q", "origin", `HEAD:${ref}`]);
  assert.equal(pushed.status, 0, pushed.stderr?.toString());
}

function runCli(fixture, args, env = {}) {
  return spawnSync(process.execPath, [LIB, ...args], {
    cwd: fixture.product,
    encoding: "utf8",
    timeout: 20000,
    env: {
      ...gitEnv(),
      DELIVERY_BASE_SHA: fixture.baseSha,
      DELIVERY_HEAD_SHA: fixture.productHead,
      DELIVERY_HEAD_REF: "leon/pp-17-external-evidence-path",
      DELIVERY_RUNNER: "github-hosted",
      VALIDATOR_ARGV: fixture.argvPath,
      VALIDATOR_STATUS: "0",
      ...env,
    },
  });
}

function validatorArgs(fixture) {
  assert.equal(existsSync(fixture.argvPath), true);
  return JSON.parse(readFileSync(fixture.argvPath, "utf8"));
}

test("evidence ref names bind the product head, ticket version, and attempt", () => {
  assert.equal(evidenceRefName("a".repeat(40), VERSION, 1), `refs/delivery-evidence/${"a".repeat(40)}/${VERSION}-attempt-1`);
  assert.equal(evidenceRefName("a".repeat(40), VERSION, 2), `refs/delivery-evidence/${"a".repeat(40)}/${VERSION}-attempt-2`);
  assert.equal(evidenceRefName("A".repeat(40), VERSION, 1), null);
  assert.equal(evidenceRefName("a".repeat(40), "zz".repeat(32), 1), null);
  assert.equal(evidenceRefName("a".repeat(40), VERSION, 0), null);
});

test("changed-set routing prefers in-PR siblings and fails closed when ambiguous", () => {
  const headRef = "leon/pp-17-external-evidence-path";
  const packet = packetPathFor(VERSION, 1);
  const verification = packet.replace("work-packet.json", "verification.json");
  const retry = packet.replace("work-packet.json", "retry-context.json");
  assert.equal(classifyDeliveryRoute(["docs/change.md"], { headRef }), "in-pr");
  assert.equal(classifyDeliveryRoute([packet, "scripts/delivery/lib/external-evidence.mjs"], { headRef }), "external");
  assert.equal(classifyDeliveryRoute([packet, verification, "docs/change.md"], { headRef }), "in-pr");
  assert.equal(classifyDeliveryRoute([packet, verification, retry], { headRef }), "in-pr");
  assert.equal(classifyDeliveryRoute([packet, retry], { headRef }), "fail");
  assert.equal(classifyDeliveryRoute([verification], { headRef }), "fail");
  assert.equal(classifyDeliveryRoute([packet, packetPathFor(OTHER_VERSION, 1)], { headRef }), "fail");
  assert.equal(classifyDeliveryRoute(["delivery/runs/not-a-version/work-packet.json"], { headRef }), "fail");
  assert.equal(classifyDeliveryRoute([packet], { headRef: "feature/not-portable" }), "skip");
  assert.equal(classifyDeliveryRoute([packet], {}), "fail");
});

test("runner eligibility is mutually exclusive and has no silent swap", () => {
  assert.deepEqual(assertRouteRunner("in-pr", "self-hosted-mac"), { ok: true });
  assert.deepEqual(assertRouteRunner("external", "github-hosted"), { ok: true });
  assert.equal(assertRouteRunner("in-pr", "github-hosted").ok, false);
  assert.match(assertRouteRunner("in-pr", "github-hosted").message, /GitHub-hosted/);
  assert.equal(assertRouteRunner("external", "self-hosted-mac").ok, false);
  assert.match(assertRouteRunner("external", "self-hosted-mac").message, /self-hosted Mac/);
  assert.equal(assertRouteRunner("fail", "github-hosted").ok, false);
  assert.equal(assertRouteRunner("external", "ubuntu-latest").ok, false);
});

test("validation argv uses the product base and head, never an evidence ref commit", () => {
  const packet = packetPathFor(VERSION, 2);
  const productHead = "b".repeat(40);
  const evidenceCommit = "c".repeat(40);
  const args = externalValidationArgs({ packetPath: packet, baseSha: "d".repeat(40), headSha: productHead, attempt: 2 });
  assert.deepEqual(args, [
    "scripts/delivery/validate-verification.mjs",
    "--packet", packet,
    "--verification", packet.replace("work-packet.json", "verification.json"),
    "--base-sha", "d".repeat(40),
    "--head-sha", productHead,
    "--retry-context", packet.replace("work-packet.json", "retry-context.json"),
  ]);
  assert.equal(args.includes(evidenceCommit), false);
  assert.equal(args.includes("refs/delivery-evidence"), false);
});

test("external gate passes a bound packet-only PR into validate-verification with product SHAs", () => {
  const fixture = buildFixture();
  try {
    const classified = runCli(fixture, ["--classify"]);
    assert.equal(classified.status, 0, classified.stderr);
    assert.equal(classified.stdout, "external\n");
    const result = runCli(fixture, ["--external-gate"]);
    assert.equal(result.status, 0, result.stderr);
    const args = validatorArgs(fixture);
    assert.equal(args[args.indexOf("--base-sha") + 1], fixture.baseSha);
    assert.equal(args[args.indexOf("--head-sha") + 1], fixture.productHead);
    assert.equal(args[args.indexOf("--packet") + 1], fixture.packetPath);
    assert.equal(args[args.indexOf("--verification") + 1], fixture.packetPath.replace("work-packet.json", "verification.json"));
    assert.equal(args.includes("--retry-context"), false);
  } finally { fixture.cleanup(); }
});

test("external gate forwards a non-zero validator status and retry context for attempt 2", () => {
  const fixture = buildFixture({ attempt: 2 });
  try {
    const result = runCli(fixture, ["--external-gate"], { VALIDATOR_STATUS: "9" });
    assert.equal(result.status, 9, result.stderr);
    const args = validatorArgs(fixture);
    assert.equal(args[args.indexOf("--head-sha") + 1], fixture.productHead);
    assert.equal(args[args.indexOf("--retry-context") + 1], fixture.packetPath.replace("work-packet.json", "retry-context.json"));
  } finally { fixture.cleanup(); }
});

for (const [name, options, message] of [
  ["wrong product head", { manifestHead: OTHER_HEAD }, "product head mismatch"],
  ["wrong ticket version", { manifestVersion: OTHER_VERSION }, "ticket version mismatch"],
  ["wrong attempt", { manifestAttempt: 3 }, "attempt mismatch"],
  ["tampered digest", { tamperDigest: true }, "digest mismatch"],
  ["missing evidence ref", { skipPublish: true }, "external evidence ref missing"],
  ["missing verification file", { omitVerification: true }, "required file missing"],
  ["evidence published for a different head", { refHead: OTHER_HEAD }, "external evidence ref missing"],
]) test(`external evidence fails closed on ${name}`, (t) => {
  if (options.refHead && evidenceRefName(options.refHead, VERSION, 1) === null) t.skip();
  const fixture = buildFixture(options);
  try {
    const result = runCli(fixture, ["--external-gate"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(message));
    assert.equal(existsSync(fixture.argvPath), false);
  } finally { fixture.cleanup(); }
});

test("in-PR siblings, Mac runner, and ambiguous sets do not reach validate-verification", () => {
  const cases = [
    [{ siblings: "in-pr" }, { DELIVERY_RUNNER: "github-hosted" }, /GitHub-hosted/],
    [{}, { DELIVERY_RUNNER: "self-hosted-mac" }, /self-hosted Mac/],
    [{ siblings: "retry-only" }, {}, /ambiguous/],
    [{ siblings: "two-packets" }, {}, /ambiguous/],
  ];
  for (const [options, env, pattern] of cases) {
    const fixture = buildFixture(options);
    try {
      const result = runCli(fixture, ["--external-gate"], env);
      assert.notEqual(result.status, 0, result.stderr);
      assert.match(result.stderr, pattern);
      assert.equal(existsSync(fixture.argvPath), false);
    } finally { fixture.cleanup(); }
  }
});

test("packet binding mismatches fail before validate-verification", () => {
  const fixture = buildFixture({ jsonVersion: OTHER_VERSION });
  try {
    const result = runCli(fixture, ["--external-gate"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /ticket version mismatch|packet binding/);
    assert.equal(existsSync(fixture.argvPath), false);
  } finally { fixture.cleanup(); }
});

test("operations runbook documents the external evidence ref, manifest, and dual runner", () => {
  const doc = readFileSync(new URL("../../../docs/operations/cursor-cloud-agent-verification.md", import.meta.url), "utf8");
  for (const phrase of [
    "refs/delivery-evidence/",
    "verification.json",
    "retry-context.json",
    "sha256",
    "manifest.json",
    "fail-closed",
    "missing",
    "[self-hosted, macOS, space-tracker]",
    "GitHub-hosted",
    "ubuntu-latest",
    "PR #96",
    "4205b78925d736ea45ec77a8e17a321682639f84",
    "--base-sha",
    "--head-sha",
    "validate-verification.mjs",
  ]) assert.ok(doc.includes(phrase), phrase);
});
