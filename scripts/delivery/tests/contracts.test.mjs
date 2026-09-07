import assert from "node:assert/strict";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import {
  canonicalJson,
  dispatchIdFor,
  ticketSnapshot,
  ticketVersion,
  validateWorkPacket,
} from "../lib/contracts.mjs";

function clone(value) {
  return structuredClone(value);
}

function packetWithIdentity() {
  const packet = clone(packetFixture);
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
  return packet;
}

function assertRejected(packet) {
  const errors = validateWorkPacket(packet);
  assert.ok(Array.isArray(errors), "validation should return an error array");
  assert.ok(errors.length > 0, "invalid packet should have at least one error");
}

test("canonical JSON sorts object keys recursively but preserves array order", () => {
  const value = {
    z: [{ b: 2, a: 1 }, { d: 4, c: 3 }],
    a: { z: true, c: null },
  };

  assert.equal(
    canonicalJson(value),
    '{"a":{"c":null,"z":true},"z":[{"a":1,"b":2},{"c":3,"d":4}]}'
  );
});

test("changing volatile fields does not change ticketVersion", () => {
  const packet = packetWithIdentity();
  const originalVersion = ticketVersion(packet);
  const changes = [
    (candidate) => { candidate.ticket.authorizedAt = "2026-09-06T01:00:00.000Z"; },
    (candidate) => { candidate.delivery.attempt = 2; },
    (candidate) => { candidate.dispatchId = "PP-1:another-dispatch"; },
  ];

  for (const change of changes) {
    const candidate = clone(packet);
    change(candidate);
    assert.equal(ticketVersion(candidate), originalVersion);
  }
});

test("changing approved delivery fields changes ticketVersion", () => {
  const packet = packetWithIdentity();
  const originalVersion = ticketVersion(packet);
  const changes = [
    ["outcome", (candidate) => { candidate.intent.outcome = "A different observable result"; }],
    ["scope", (candidate) => { candidate.intent.inScope[0] = "A different explicit item"; }],
    ["acceptance criterion", (candidate) => { candidate.intent.acceptanceCriteria[0].result = "A different result"; }],
    ["risk", (candidate) => { candidate.delivery.risk = "Medium"; }],
    ["environment", (candidate) => { candidate.delivery.environment = "Preview"; }],
    ["base branch", (candidate) => { candidate.project.baseBranch = "develop"; }],
    ["base commit", (candidate) => { candidate.project.baseCommit = "2222222222222222222222222222222222222222"; }],
    ["source version", (candidate) => { candidate.sources.productDocuments[0].version = "2026-09-06"; }],
    ["workflow commit", (candidate) => { candidate.sources.workflowCommit = "2222222222222222222222222222222222222222"; }],
  ];

  for (const [field, change] of changes) {
    const candidate = clone(packet);
    change(candidate);
    assert.notEqual(ticketVersion(candidate), originalVersion, `${field} should be hashed`);
  }
});

test("ticketSnapshot contains the approved fields and excludes volatile identity", () => {
  const packet = packetWithIdentity();
  const snapshot = ticketSnapshot(packet);
  const serialized = canonicalJson(snapshot);

  assert.equal(typeof snapshot, "object");
  assert.ok(serialized.includes("Observable result"));
  assert.ok(!serialized.includes("authorizedAt"));
  assert.ok(!serialized.includes("dispatchId"));
  assert.ok(!serialized.includes('"attempt"'));
});

test("dispatchIdFor(packet) is ticket id plus ticket version", () => {
  const packet = packetWithIdentity();
  assert.equal(dispatchIdFor(packet), `${packet.ticket.id}:${packet.ticket.version}`);
});

test("the valid fixture returns no validation errors once generated identity is installed", () => {
  assert.deepEqual(validateWorkPacket(packetWithIdentity()), []);
});

test("non-Ready status is rejected", () => {
  const packet = packetWithIdentity();
  packet.ticket.status = "Draft";
  assertRejected(packet);
});

test("kill switch on is rejected", () => {
  const packet = packetWithIdentity();
  packet.project.killSwitch = true;
  assertRejected(packet);
});

test("wrong repository or missing base commit is rejected", () => {
  const wrongRepository = packetWithIdentity();
  wrongRepository.project.repository = "https://github.com/example/other-project";
  assertRejected(wrongRepository);

  const missingBaseCommit = packetWithIdentity();
  delete missingBaseCommit.project.baseCommit;
  assertRejected(missingBaseCommit);
});

test("executor other than Cursor is rejected for v1 pilot", () => {
  const packet = packetWithIdentity();
  packet.delivery.executor = "Claude";
  assertRejected(packet);
});

test("attempt greater than retry limit is rejected", () => {
  const packet = packetWithIdentity();
  packet.delivery.attempt = packet.delivery.retryLimit + 1;
  assertRejected(packet);
});

test("missing in-scope or out-of-scope entry is rejected", () => {
  const missingInScope = packetWithIdentity();
  missingInScope.intent.inScope = [];
  assertRejected(missingInScope);

  const missingOutOfScope = packetWithIdentity();
  missingOutOfScope.intent.outOfScope = [];
  assertRejected(missingOutOfScope);
});

test("missing, duplicate, or non-sequential AC IDs are rejected", () => {
  const missingId = packetWithIdentity();
  delete missingId.intent.acceptanceCriteria[0].id;
  assertRejected(missingId);

  const duplicateIds = packetWithIdentity();
  duplicateIds.intent.acceptanceCriteria.push(clone(duplicateIds.intent.acceptanceCriteria[0]));
  assertRejected(duplicateIds);

  const nonSequentialId = packetWithIdentity();
  nonSequentialId.intent.acceptanceCriteria[0].id = "AC-2";
  assertRejected(nonSequentialId);
});

test("invalid AC method or blank expected evidence is rejected", () => {
  const invalidMethod = packetWithIdentity();
  invalidMethod.intent.acceptanceCriteria[0].method = "Unrecognized";
  assertRejected(invalidMethod);

  const blankEvidence = packetWithIdentity();
  blankEvidence.intent.acceptanceCriteria[0].expectedEvidence = "   ";
  assertRejected(blankEvidence);
});

test("mismatched ticket hash is rejected", () => {
  const packet = packetWithIdentity();
  packet.ticket.version = "0000000000000000000000000000000000000000000000000000000000000000";
  assertRejected(packet);
});

test("mismatched dispatch ID is rejected", () => {
  const packet = packetWithIdentity();
  packet.dispatchId = "PP-1:wrong-ticket-version";
  assertRejected(packet);
});
