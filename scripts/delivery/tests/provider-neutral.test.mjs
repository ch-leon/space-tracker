import assert from "node:assert/strict";
import test from "node:test";
import packetV1Fixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import packetV2Fixture from "../fixtures/valid-v2-work-packet.json" with { type: "json" };
import receiptV2Fixture from "../fixtures/valid-v2-receipt.json" with { type: "json" };
import claudeReceiptFixture from "../fixtures/valid-v2-claude-receipt.json" with { type: "json" };
import codexReceiptFixture from "../fixtures/valid-v2-codex-receipt.json" with { type: "json" };
import verificationFixture from "../fixtures/valid-verification.json" with { type: "json" };
import {
  canonicalJson,
  dispatchIdFor,
  ticketSnapshot,
  ticketVersion,
  validateReceipt,
  validateRunAppendOnly,
  validateWorkPacket,
} from "../lib/contracts.mjs";
import {
  EXECUTABLE_PROVIDERS,
  PREFERENCE_PROVIDERS,
  RECEIPT_PROVIDERS,
  validateManualDispatch,
  validateProviderPreference,
} from "../lib/providers.mjs";

const clone = (value) => structuredClone(value);

function v2Packet() {
  return clone(packetV2Fixture);
}

function refreshIdentity(packet) {
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
  return packet;
}

function verificationFor(packet, receipt) {
  const verification = clone(verificationFixture);
  verification.dispatchId = packet.dispatchId;
  verification.ticket = { id: packet.ticket.id, version: packet.ticket.version };
  verification.packetPath = `delivery/runs/${packet.ticket.version}-attempt-${packet.delivery.attempt}/work-packet.json`;
  verification.baseCommit = packet.project.baseCommit;
  if (packet.delivery.environment !== "Local") {
    verification.environmentEvidence = {
      environment: packet.delivery.environment,
      deployment: "post-merge-required",
      smoke: "post-merge-required",
      receiptGate: "scripts/delivery/validate-receipt.mjs",
    };
  }
  if (packet.contractVersion === 2) verification.executionTarget = "managed-cloud";
  return receipt.status === "Passed" ? verification : null;
}

function checkReceipt(receipt, packet = v2Packet()) {
  return validateReceipt(receipt, packet, verificationFor(packet, receipt));
}

function assertHas(errors, path, code) {
  assert.ok(
    errors.some((entry) => entry.path === path && entry.code === code),
    `expected ${path} to have code ${code}, got ${JSON.stringify(errors)}`
  );
  return errors;
}

// --- Packet identity -------------------------------------------------------

test("the contract v2 work packet fixture validates", () => {
  assert.deepEqual(validateWorkPacket(v2Packet()), []);
});

test("one contract v2 packet authorizes Cursor, Claude and Codex dispatch", () => {
  const packet = v2Packet();
  for (const provider of ["Cursor", "Claude", "Codex"]) {
    assert.deepEqual(validateWorkPacket(packet), []);
    assert.deepEqual(validateManualDispatch(provider), []);
    assert.equal(packet.ticket.version, ticketVersion(packet));
  }
  assert.deepEqual([...EXECUTABLE_PROVIDERS].sort(), ["Claude", "Codex", "Cursor"]);
});

test("the contract v2 hash snapshot carries no provider, session or run facts", () => {
  const snapshot = ticketSnapshot(v2Packet());
  assert.equal(snapshot.contractVersion, 2);
  assert.ok(!Object.hasOwn(snapshot.delivery, "executor"));
  const serialized = canonicalJson(snapshot);
  for (const term of ["executor", "provider", "Cursor", "Claude", "Codex", "model", "session", "runId", "attempt"]) {
    assert.doesNotMatch(serialized, new RegExp(term, "i"), `snapshot must not carry ${term}`);
  }
});

test("changing only the external provider preference leaves the v2 packet version unchanged", () => {
  const packet = v2Packet();
  const baseline = ticketVersion(packet);
  for (const preference of PREFERENCE_PROVIDERS) {
    const routing = { workItemId: packet.ticket.id, providerPreference: preference };
    assert.deepEqual(validateProviderPreference(routing.providerPreference), []);
    assert.equal(ticketVersion(packet), baseline);
    assert.equal(dispatchIdFor(packet), packet.dispatchId);
  }
});

test("a v1 packet and an otherwise identical v2 packet do not share an identity", () => {
  const v1 = clone(packetV1Fixture);
  assert.notEqual(ticketVersion(v2Packet()), ticketVersion(v1));
  assert.deepEqual(validateWorkPacket(v1), []);
});

test("provider data inside a v2 packet is rejected as routing metadata in the wrong place", () => {
  const packet = v2Packet();
  packet.delivery.executor = "Claude";
  assertHas(validateWorkPacket(packet), "delivery.executor", "provider_in_packet");
});

test("contract v1 stays Cursor-only and unknown contract versions stay rejected", () => {
  const v1 = clone(packetV1Fixture);
  v1.delivery.executor = "Claude";
  v1.ticket.version = ticketVersion(v1);
  v1.dispatchId = dispatchIdFor(v1);
  assertHas(validateWorkPacket(v1), "delivery.executor", "executor_not_allowed");

  const unsupported = refreshIdentity(Object.assign(v2Packet(), { contractVersion: 3 }));
  assertHas(validateWorkPacket(unsupported), "contractVersion", "unsupported_contract_version");
});

test("Auto is a recordable preference but is not an execution authorization", () => {
  assert.ok(PREFERENCE_PROVIDERS.includes("Auto"));
  assert.deepEqual(validateProviderPreference("Auto"), []);
  assertHas(validateManualDispatch("Auto"), "providerPreference", "automatic_routing_not_enabled");
  assertHas(validateManualDispatch("Grok"), "providerPreference", "provider_not_allowed");
  assertHas(validateProviderPreference("Grok"), "providerPreference", "provider_not_allowed");
});

// --- Delivery Run ----------------------------------------------------------

test("the contract v2 receipt fixtures validate for Cursor, Claude and Codex", () => {
  assert.deepEqual(checkReceipt(clone(receiptV2Fixture)), []);
  assert.deepEqual(checkReceipt(clone(claudeReceiptFixture)), []);
  assert.deepEqual(checkReceipt(clone(codexReceiptFixture)), []);
  assert.deepEqual([...RECEIPT_PROVIDERS].sort(), ["Claude", "Codex", "Cursor", "Manual"]);
});

test("a requested provider may differ from the actual provider without changing packet identity", () => {
  const packet = v2Packet();
  const receipt = clone(claudeReceiptFixture);
  receipt.run.requestedProvider = "Cursor";
  assert.deepEqual(checkReceipt(receipt, packet), []);
  assert.equal(packet.ticket.version, ticketVersion(packet));
  assert.equal(receipt.run.packetVersion, packet.ticket.version);
});

test("actual provider, model, session and idempotency facts are required on every v2 run", () => {
  for (const [field, code] of [
    ["actualProvider", "required"],
    ["model", "required"],
    ["sessionId", "required"],
    ["idempotencyKey", "required"],
    ["runId", "required"],
    ["workspace", "required"],
  ]) {
    const receipt = clone(claudeReceiptFixture);
    delete receipt.run[field];
    assertHas(checkReceipt(receipt), `run.${field}`, code);
  }
});

test("run providers are restricted to Cursor, Claude, Codex and Manual", () => {
  for (const field of ["requestedProvider", "actualProvider"]) {
    const receipt = clone(claudeReceiptFixture);
    receipt.run[field] = "Auto";
    if (field === "actualProvider") receipt.implementer.provider = "Auto";
    assertHas(checkReceipt(receipt), `run.${field}`, "provider_not_allowed");
  }
});

test("the recorded implementer identity must match the actual provider that ran", () => {
  const receipt = clone(claudeReceiptFixture);
  receipt.implementer.provider = "Codex";
  assertHas(checkReceipt(receipt), "implementer.provider", "provider_mismatch");
});

test("blank or unsafe run URLs are rejected", () => {
  for (const runUrl of ["", "   ", "https://claude.ai/runs/x?token=SECRET", "https://claude.ai/logs/x", "ftp://claude.ai/runs/x"]) {
    const receipt = clone(claudeReceiptFixture);
    receipt.implementer.runUrl = runUrl;
    const errors = checkReceipt(receipt);
    assert.ok(
      errors.some((entry) => entry.path === "implementer.runUrl"),
      `expected implementer.runUrl to be rejected for ${JSON.stringify(runUrl)}`
    );
  }
});

test("a v2 run must agree with the approved packet on work item, version, attempt and base commit", () => {
  for (const [field, value] of [
    ["workItemId", "PP-2"],
    ["packetVersion", "0".repeat(64)],
    ["attempt", 2],
    ["baseCommit", "9".repeat(40)],
  ]) {
    const receipt = clone(claudeReceiptFixture);
    receipt.run[field] = value;
    assertHas(checkReceipt(receipt), `run.${field}`, "packet_mismatch");
  }
});

test("v2 runs require an explicit managed-cloud or self-hosted execution target", () => {
  for (const target of ["managed-cloud", "self-hosted"]) {
    const receipt = clone(claudeReceiptFixture);
    receipt.run.executionTarget = target;
    assert.deepEqual(checkReceipt(receipt), []);
  }

  const missing = clone(claudeReceiptFixture);
  delete missing.run.executionTarget;
  assertHas(checkReceipt(missing), "run.executionTarget", "required");

  const unsupported = clone(claudeReceiptFixture);
  unsupported.run.executionTarget = "remote-control";
  assertHas(checkReceipt(unsupported), "run.executionTarget", "execution_target_not_allowed");

  const packet = v2Packet();
  const baseline = ticketVersion(packet);
  assert.equal(ticketVersion(packet), baseline);
  assert.doesNotMatch(canonicalJson(ticketSnapshot(packet)), /executionTarget/);
});

test("a v2 receipt cannot claim a verified outcome without verifier evidence", () => {
  const receipt = clone(receiptV2Fixture);
  assertHas(validateReceipt(receipt, v2Packet(), null), "verification", "required");
});

test("two attempts keep distinct run identities and neither record is overwritten", () => {
  const first = clone(receiptV2Fixture).run;
  const second = clone(claudeReceiptFixture).run;
  assert.deepEqual(validateRunAppendOnly(second, [first]), []);
  assert.notEqual(first.runId, second.runId);

  const reused = { ...second, runId: first.runId };
  assertHas(validateRunAppendOnly(reused, [first]), "run.runId", "run_id_reuse");

  const duplicateKey = { ...second, idempotencyKey: first.idempotencyKey };
  assertHas(validateRunAppendOnly(duplicateKey, [first]), "run.idempotencyKey", "idempotency_conflict");

  assert.deepEqual(validateRunAppendOnly(first, [first]), []);
});
