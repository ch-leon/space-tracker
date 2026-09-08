import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { history } from "./tests/git-fixture.mjs";
import { canonicalJson } from "./lib/contracts.mjs";
import { validateCommittedVerification, validateCommittedReceipt } from "./lib/provenance.mjs";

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
