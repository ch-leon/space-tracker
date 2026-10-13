import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { history } from "./tests/git-fixture.mjs";
import { canonicalJson, validateReceipt, validateWorkPacket } from "./lib/contracts.mjs";
import { validateCommittedVerification, validateCommittedReceipt } from "./lib/provenance.mjs";

// Committed contract fixtures: v1 stays Cursor-only, v2 stays provider-neutral.
const readFixture = (name) => JSON.parse(readFileSync(join(import.meta.dirname, "fixtures", name), "utf8"));
const v2Packet = readFixture("valid-v2-work-packet.json");
for (const name of ["valid-work-packet.json", "valid-v2-work-packet.json"]) {
  assert.deepEqual(validateWorkPacket(readFixture(name)), [], `${name} must validate`);
}
assert.deepEqual(
  validateWorkPacket(readFixture("invalid-v2-provider-in-packet.json")).map((e) => [e.path, e.code]),
  [["delivery.executor", "provider_in_packet"]]
);
// Non-terminal provider receipts validate offline; a Passed receipt needs the
// verifier artifact and is covered by the delivery tests instead.
for (const name of ["valid-v2-claude-receipt.json", "valid-v2-codex-receipt.json"]) {
  assert.deepEqual(validateReceipt(readFixture(name), v2Packet, null), [], `${name} must validate`);
}

// Offline proof only: operational CLIs must retain the unavailable-capability exit.
const fixture = history({ environment: "Preview" });
const external = realpathSync(mkdtempSync(join(tmpdir(), "delivery-aggregate-")));
function expectCapability(script, args) {
  const result = spawnSync(process.execPath, [join(import.meta.dirname, script), ...args], { cwd: fixture.cwd, encoding: "utf8", timeout: 15000 });
  assert.equal(result.status, 1); assert.equal(result.stderr, "");
  const value = JSON.parse(result.stdout);
  assert.equal(value.authenticated, false); assert.equal(value.authorized, false);
  assert.deepEqual(value.errors.map((e) => e.code), ["capability_unavailable"]);
}
try {
  assert.deepEqual(validateCommittedVerification(fixture.options).errors, []);
  expectCapability("validate-verification.mjs", ["--packet", fixture.packetPath, "--verification", fixture.verificationPath, "--base-sha", fixture.baseSha, "--head-sha", fixture.headSha]);
  const merged = fixture.squash();
  assert.deepEqual(validateCommittedReceipt({ ...fixture.options, ...merged }).errors, []);
  const receiptPath = join(external, "receipt.json"); writeFileSync(receiptPath, canonicalJson(merged.receipt));
  expectCapability("validate-receipt.mjs", ["--receipt", receiptPath, "--packet", fixture.packetPath, "--verification", fixture.verificationPath, "--verification-head", fixture.headSha, "--receipt-sha256", merged.receiptSha256]);
  process.stdout.write(`${JSON.stringify({ valid: true, validation: "offline-fixture-proof", authenticated: false, authorized: false, operationalGate: "capability_unavailable" })}\n`);
} finally { fixture.cleanup(); rmSync(external, { recursive: true, force: true }); }
