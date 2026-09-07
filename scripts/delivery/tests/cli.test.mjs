import assert from "node:assert/strict";
import { spawnSync, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import test from "node:test";
import { history } from "./git-fixture.mjs";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import cancellationFixture from "../fixtures/valid-cancellation.json" with { type: "json" };
import { artifactPath } from "../lib/evidence.mjs";
import { canonicalJson } from "../lib/contracts.mjs";

const script = (kind) => join(import.meta.dirname, `../validate-${kind}.mjs`);
function run(kind, args, cwd, timeout = 10000) { return spawnSync(process.execPath, [script(kind), ...args], { cwd, encoding: "utf8", timeout }); }
function output(result, code) { assert.equal(result.status, code, `${result.stdout}\n${result.stderr}`); assert.equal(result.stderr, ""); const value = JSON.parse(result.stdout); assert.equal(result.stdout, `${JSON.stringify(value)}\n`); return value; }
const usages = {
  verification: "Usage: node scripts/delivery/validate-verification.mjs --packet WORK_PACKET_JSON --verification VERIFICATION_JSON --base-sha BASE_SHA --head-sha HEAD_SHA\n",
  cancellation: "Usage: node scripts/delivery/validate-cancellation.mjs --packet WORK_PACKET_JSON --cancellation CANCELLATION_JSON\n",
  receipt: "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON [--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA]\n",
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
    const args = [...baseArgs, "--verification", f.verificationPath, "--verification-head", f.headSha];
    const result = output(run("receipt", args, f.cwd), 1);
    assert.ok(result.errors.some((e) => e.code === "capability_unavailable"));
    assert.ok(!result.errors.some((e) => e.code === "checkout_head_mismatch"));
    const wrongHead = [...args]; wrongHead[7] = f.evidenceCommit; output(run("receipt", wrongHead, f.cwd), 1);
    const malformedHead = [...args]; malformedHead[7] = "main"; output(run("receipt", malformedHead, f.cwd), 2);
    const partial = args.slice(0, -2); const usage = run("receipt", partial, f.cwd); assert.equal(usage.status, 2); assert.equal(usage.stderr, usages.receipt);
  } finally { f.cleanup(); rmSync(external, { recursive: true, force: true }); }
});
