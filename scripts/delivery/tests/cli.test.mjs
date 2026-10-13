import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import test from "node:test";
import { history } from "./git-fixture.mjs";
import { retryHistory } from "./retry-fixture.mjs";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import packetV2Fixture from "../fixtures/valid-v2-work-packet.json" with { type: "json" };
import providerInPacketFixture from "../fixtures/invalid-v2-provider-in-packet.json" with { type: "json" };
import cancellationFixture from "../fixtures/valid-cancellation.json" with { type: "json" };
import { artifactPath, sha256 } from "../lib/evidence.mjs";
import { canonicalJson } from "../lib/contracts.mjs";

const script = (kind) => join(import.meta.dirname, `../validate-${kind}.mjs`);
function run(kind, args, cwd, timeout = 10000) { return spawnSync(process.execPath, [script(kind), ...args], { cwd, encoding: "utf8", timeout }); }
function output(result, code) { assert.equal(result.status, code, `${result.stdout}\n${result.stderr}`); assert.equal(result.stderr, ""); const value = JSON.parse(result.stdout); assert.equal(result.stdout, `${JSON.stringify(value)}\n`); return value; }
const verificationArgs = (f) => ["--packet", f.packetPath, "--verification", f.verificationPath, "--base-sha", f.baseSha, "--head-sha", f.headSha];

test("retry context is required for later attempts and reaches only the unavailable-capability gate", () => {
  const f = retryHistory(); const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-retry-input-"))); const path = join(external, "retry.json");
  try {
    const args = verificationArgs(f.current);
    assert.ok(output(run("verification", args, f.current.cwd), 1).errors.some((e) => e.code === "prior_failure_required"));
    writeFileSync(path, canonicalJson(f.options.retry));
    const committedPath = artifactPath(f.current.packet, "retry-context.json");
    const result = output(run("verification", [...args, "--retry-context", committedPath], f.current.cwd), 1);
    assert.deepEqual(result.errors.map((e) => e.code), ["capability_unavailable"]); assert.equal(result.authorized, false); assert.equal(result.authenticated, false);
    assert.ok(output(run("verification", [...args, "--retry-context", path], f.current.cwd), 1).errors.some((e) => e.code === "retry_path_mismatch"));
    for (const mutation of [ (r) => { r.ledgerPath = "../SECRET_PATH"; }, (r) => { r.authorizationCommit = "--all"; }, (r) => { r.priorExpected.extra = "SECRET_DATA"; }, (r) => { r.priorExpected.verifier.runUrl = "https://cursor.com/runs/other"; } ]) {
      const value = structuredClone(f.options.retry); mutation(value); writeFileSync(path, canonicalJson(value));
      const bad = run("verification", [...args, "--retry-context", path], f.current.cwd); assert.ok(output(bad, 1).errors.some((e) => e.code !== "capability_unavailable")); assert.doesNotMatch(bad.stdout + bad.stderr, /SECRET/);
    }
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});

test("retry context inputs have exact usage, bounded safe reads and no leakage", () => {
  const f = history(); const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-retry-input-"))); const path = join(external, "retry.json");
  try {
    const base = verificationArgs(f); const args = [...base, "--retry-context", path];
    for (const malformed of [[...base, "--retry-context"], [...args, "--retry-context", "SECRET"], [...base, "--retry-context=SECRET"]]) {
      const result = run("verification", malformed, f.cwd); assert.equal(result.status, 2); assert.equal(result.stdout, ""); assert.equal(result.stderr, usages.verification);
    }
    for (const [text, code] of [["{SECRET", "invalid_json"], ["x".repeat(1048577), "input_too_large"]]) {
      writeFileSync(path, text); const result = run("verification", args, f.cwd); assert.equal(output(result, 2).errors[0].code, code); assert.doesNotMatch(result.stdout + result.stderr, /SECRET/);
    }
    rmSync(path); execFileSync("mkfifo", [path]); const fifo = run("verification", args, f.cwd, 1000); assert.equal(fifo.error, undefined); assert.equal(output(fifo, 2).errors[0].code, "input_not_regular"); rmSync(path);
    writeFileSync(path, "{}"); assert.ok(output(run("verification", args, f.cwd), 1).errors.some((e) => e.code === "unexpected_retry_context"));
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});
const usages = {
  verification: "Usage: node scripts/delivery/validate-verification.mjs --packet WORK_PACKET_JSON --verification VERIFICATION_JSON --base-sha BASE_SHA --head-sha HEAD_SHA [--retry-context RETRY_JSON]\n",
  cancellation: "Usage: node scripts/delivery/validate-cancellation.mjs --packet WORK_PACKET_JSON --cancellation CANCELLATION_JSON\n",
  receipt: "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON [--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA --receipt-sha256 RECEIPT_SHA256] [--retry-context RETRY_JSON]\n",
};
for (const kind of Object.keys(usages)) test(`${kind} CLI has exact usage exits without reflecting arguments`, () => {
  for (const args of [[], ["--unknown", "SECRET_BODY"], ["--packet"], ["--packet", "p", "--packet", "q"], ["--packet=p"], ["--verification-head", "--packet"]]) {
    const result = run(kind, args);
    assert.equal(result.status, 2); assert.equal(result.stdout, ""); assert.equal(result.stderr, usages[kind]);
  }
});

for (const kind of Object.keys(usages)) test(`${kind} CLI bounds JSON inputs, rejects FIFOs and symlinks, and redacts failures`, () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "delivery-input-")));
  const path = join(cwd, "input.json");
  const args = kind === "verification" ? ["--packet", path, "--verification", path, "--base-sha", "1".repeat(40), "--head-sha", "2".repeat(40)] : kind === "cancellation" ? ["--packet", path, "--cancellation", path] : ["--receipt", path, "--packet", path];
  try {
    for (const [text, code] of [["{\"secret\":\"SECRET_NOTION_BODY", "invalid_json"], ["x".repeat(1_048_577), "input_too_large"]]) {
      writeFileSync(path, text); const result = run(kind, args, cwd); assert.equal(output(result, 2).errors[0].code, code); assert.doesNotMatch(result.stdout + result.stderr, /SECRET_NOTION_BODY|SyntaxError|at /);
    }
    rmSync(path); mkdirSync(path); assert.equal(output(run(kind, args, cwd), 2).errors[0].code, "input_not_regular"); rmSync(path, { recursive: true });
    execFileSync("mkfifo", [path]); const fifo = run(kind, args, cwd, 1000); assert.equal(fifo.error, undefined); assert.equal(output(fifo, 2).errors[0].code, "input_not_regular"); rmSync(path);
    assert.equal(output(run(kind, args, cwd), 2).errors[0].code, "input_unreadable");
    writeFileSync(join(cwd, "target"), canonicalJson(packetFixture)); symlinkSync("target", path);
    if (kind !== "receipt") assert.equal(output(run(kind, args, cwd), 2).errors[0].code, "input_not_regular");
    rmSync(path); writeFileSync(path, canonicalJson({ ...packetFixture, SECRET_FIELD: "SECRET_NOTION_BODY" }));
    const invalid = run(kind, args, cwd); output(invalid, 1); assert.doesNotMatch(invalid.stdout + invalid.stderr, /SECRET_FIELD|SECRET_NOTION_BODY/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("static cancellation CLI accepts only exact sibling artifact paths and declares no live authority", () => {
  const cwd = mkdtempSync(join(tmpdir(), "delivery-cancel-"));
  const packetPath = artifactPath(packetFixture, "work-packet.json"); const cancellationPath = artifactPath(packetFixture, "cancellation.json");
  try {
    mkdirSync(dirname(join(cwd, packetPath)), { recursive: true });
    writeFileSync(join(cwd, packetPath), canonicalJson(packetFixture)); writeFileSync(join(cwd, cancellationPath), canonicalJson(cancellationFixture));
    assert.deepEqual(output(run("cancellation", ["--packet", packetPath, "--cancellation", cancellationPath], cwd), 0), { valid: true, authenticated: false, authorized: false, validation: "static" });
    writeFileSync(join(cwd, "other.json"), canonicalJson(cancellationFixture));
    output(run("cancellation", ["--packet", packetPath, "--cancellation", "other.json"], cwd), 1);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("operational verifier CLI validates committed PASS then fails closed without trusted provenance", () => {
  const f = history();
  try {
    const args = ["--packet", f.packetPath, "--verification", f.verificationPath, "--base-sha", f.baseSha, "--head-sha", f.headSha];
    const result = output(run("verification", args, f.cwd), 1);
    assert.ok(result.errors.some((error) => error.code === "capability_unavailable"));
    assert.equal(result.authenticated, false); assert.equal(result.authorized, false);
    f.write(f.verificationPath, "{}"); const dirty = output(run("verification", args, f.cwd), 1);
    assert.ok(dirty.errors.some((error) => error.code !== "capability_unavailable"));
  } finally { f.cleanup(); }
});

test("operational verifier CLI records FAIL as exit 1 and missing committed evidence as exit 1", () => {
  const f = history({ fail: true });
  try {
    const args = ["--packet", f.packetPath, "--verification", f.verificationPath, "--base-sha", f.baseSha, "--head-sha", f.headSha];
    assert.ok(output(run("verification", args, f.cwd), 1).errors.some((e) => e.code === "verifier_failed"));
    f.write("uncommitted.json", canonicalJson(f.verification));
    args[3] = "uncommitted.json"; assert.ok(output(run("verification", args, f.cwd), 1).errors.length);
  } finally { f.cleanup(); }
});

test("terminal receipt CLI permits squash checkout and requires verification head plus capability", () => {
  const f = history({ environment: "Preview" });
  const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-receipt-")));
  try {
    const m = f.squash(); const receiptPath = join(external, "receipt.json"); writeFileSync(receiptPath, canonicalJson(m.receipt));
    const baseArgs = ["--receipt", receiptPath, "--packet", f.packetPath];
    assert.ok(output(run("receipt", baseArgs, f.cwd), 1).errors.some((e) => e.code === "required"));
    const args = [...baseArgs, "--verification", f.verificationPath, "--verification-head", f.headSha, "--receipt-sha256", m.receiptSha256];
    const result = output(run("receipt", args, f.cwd), 1);
    assert.ok(result.errors.some((e) => e.code === "capability_unavailable"));
    assert.ok(!result.errors.some((e) => e.code === "checkout_head_mismatch"));
    const wrongHead = [...args]; wrongHead[7] = f.evidenceCommit; output(run("receipt", wrongHead, f.cwd), 1);
    const malformedHead = [...args]; malformedHead[7] = "main"; output(run("receipt", malformedHead, f.cwd), 2);
    const partial = args.slice(0, -2); const usage = run("receipt", partial, f.cwd); assert.equal(usage.status, 2); assert.equal(usage.stderr, usages.receipt);
    const mismatch = [...args]; mismatch[9] = "0".repeat(64); assert.ok(output(run("receipt", mismatch, f.cwd), 1).errors.some((e) => e.code === "receipt_binding_mismatch"));
    const malformed = [...args]; malformed[9] = "SECRET_DIGEST"; const invalid = run("receipt", malformed, f.cwd); output(invalid, 2); assert.doesNotMatch(invalid.stdout + invalid.stderr, /SECRET_DIGEST/);
    const formatted = JSON.stringify(m.receipt, null, 2); writeFileSync(receiptPath, formatted); const noncanonical = [...args]; noncanonical[9] = sha256(formatted);
    assert.ok(output(run("receipt", noncanonical, f.cwd), 1).errors.some((e) => e.code === "receipt_binding_mismatch"));
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});

test("retry terminal receipt CLI consumes only its committed retry context and fails closed", () => {
  const f = retryHistory(); const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-retry-receipt-"))); const path = join(external, "receipt.json");
  try {
    const m = f.current.squash(); writeFileSync(path, m.receiptJson);
    const args = ["--receipt", path, "--packet", f.current.packetPath, "--verification", f.current.verificationPath, "--verification-head", f.current.headSha, "--receipt-sha256", m.receiptSha256];
    assert.ok(output(run("receipt", args, f.current.cwd), 1).errors.some((e) => e.code === "prior_failure_required"));
    const context = artifactPath(f.current.packet, "retry-context.json");
    const result = output(run("receipt", [...args, "--retry-context", context], f.current.cwd), 1);
    assert.deepEqual(result.errors.map((e) => e.code), ["capability_unavailable"]); assert.equal(result.authorized, false);
    const duplicate = join(external, "retry.json"); writeFileSync(duplicate, canonicalJson(f.options.retry));
    assert.ok(output(run("receipt", [...args, "--retry-context", duplicate], f.current.cwd), 1).errors.some((e) => e.code === "retry_path_mismatch"));
    for (const [value, code] of [["{SECRET", "invalid_json"], ["x".repeat(1048577), "input_too_large"]]) {
      writeFileSync(duplicate, value); const invalid = run("receipt", [...args, "--retry-context", duplicate], f.current.cwd); assert.equal(output(invalid, 2).errors[0].code, code); assert.doesNotMatch(invalid.stdout + invalid.stderr, /SECRET/);
    }
    rmSync(duplicate); execFileSync("mkfifo", [duplicate]); const fifo = run("receipt", [...args, "--retry-context", duplicate], f.current.cwd, 1000); assert.equal(fifo.error, undefined); assert.equal(output(fifo, 2).errors[0].code, "input_not_regular");
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});

test("attempt-one terminal receipt rejects unexpected retry context", () => {
  const f = history(); const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-receipt-input-")));
  try {
    const m = f.squash(); const receiptPath = join(external, "receipt.json"); const context = join(external, "retry.json"); writeFileSync(receiptPath, m.receiptJson); writeFileSync(context, "{}");
    const args = ["--receipt", receiptPath, "--packet", f.packetPath, "--verification", f.verificationPath, "--verification-head", f.headSha, "--receipt-sha256", m.receiptSha256, "--retry-context", context];
    assert.ok(output(run("receipt", args, f.cwd), 1).errors.some((e) => e.code === "unexpected_retry_context"));
    for (const malformed of [args.slice(0, -1), [...args, "--retry-context", "SECRET"]]) { const result = run("receipt", malformed, f.cwd); assert.equal(result.status, 2); assert.equal(result.stdout, ""); assert.equal(result.stderr, usages.receipt); }
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});

test("standalone packet CLI accepts contract v2 and rejects provider data, stale versions and routing fields", () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "delivery-v2-packet-")));
  const path = join(cwd, "packet.json");
  const check = (value) => {
    writeFileSync(path, canonicalJson(value));
    return spawnSync(process.execPath, [script("work-packet"), path], { cwd, encoding: "utf8", timeout: 10000 });
  };
  try {
    const accepted = check(packetV2Fixture);
    assert.equal(accepted.status, 0); assert.equal(accepted.stderr, "");
    assert.deepEqual(JSON.parse(accepted.stdout), { valid: true });
    assert.equal(accepted.stdout, `${JSON.stringify({ valid: true })}\n`);

    const cases = [
      [providerInPacketFixture, "delivery.executor", "provider_in_packet"],
      [{ ...structuredClone(packetV2Fixture), ticket: { ...packetV2Fixture.ticket, version: "0".repeat(64) } }, "ticket.version", "version_mismatch"],
      [{ ...structuredClone(packetV2Fixture), providerPreference: "SECRET_PREFERENCE" }, "", "unexpected_field"],
      [{ ...structuredClone(packetV2Fixture), contractVersion: 3 }, "contractVersion", "unsupported_contract_version"],
    ];
    for (const [value, path_, code] of cases) {
      const result = check(value);
      assert.equal(result.status, 1); assert.equal(result.stderr, "");
      const parsed = JSON.parse(result.stdout);
      assert.equal(result.stdout, `${JSON.stringify(parsed)}\n`);
      assert.equal(parsed.valid, false);
      assert.ok(parsed.errors.some((e) => e.path === path_ && e.code === code), `${code}: ${result.stdout}`);
      assert.doesNotMatch(result.stdout + result.stderr, /SECRET_PREFERENCE|SyntaxError|at /);
    }
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
