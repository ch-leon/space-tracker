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
  return errors;
}

function refreshIdentity(packet) {
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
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
    (candidate) => { candidate.ticket.status = "In progress"; },
    (candidate) => { candidate.ticket.authorizedBy = "another-user"; },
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

test("changing every approved leaf changes ticketVersion", () => {
  const packet = packetWithIdentity();
  const originalVersion = ticketVersion(packet);
  const changes = [
    ["ticket id", (candidate) => { candidate.ticket.id = "PP-2"; }],
    ["ticket title", (candidate) => { candidate.ticket.title = "A different title"; }],
    ["project URL", (candidate) => { candidate.project.notionUrl = "https://www.notion.so/another-project"; }],
    ["repository", (candidate) => { candidate.project.repository = "https://github.com/example/other-project"; }],
    ["base branch", (candidate) => { candidate.project.baseBranch = "develop"; }],
    ["base commit", (candidate) => { candidate.project.baseCommit = "2222222222222222222222222222222222222222"; }],
    ["executor", (candidate) => { candidate.delivery.executor = "Claude"; }],
    ["risk", (candidate) => { candidate.delivery.risk = "Medium"; }],
    ["environment", (candidate) => { candidate.delivery.environment = "Preview"; }],
    ["retry limit", (candidate) => { candidate.delivery.retryLimit = 3; }],
    ["cost limit", (candidate) => { candidate.delivery.costLimit = 10; }],
    ["rollback policy", (candidate) => { candidate.delivery.rollbackPolicy = "Keep the previous commit"; }],
    ["outcome", (candidate) => { candidate.intent.outcome = "A different observable result"; }],
    ["context", (candidate) => { candidate.intent.context = "A different reason"; }],
    ["in-scope entry", (candidate) => { candidate.intent.inScope[0] = "A different explicit item"; }],
    ["out-of-scope entry", (candidate) => { candidate.intent.outOfScope[0] = "A different explicit boundary"; }],
    ["AC id", (candidate) => { candidate.intent.acceptanceCriteria[0].id = "AC-2"; }],
    ["AC result", (candidate) => { candidate.intent.acceptanceCriteria[0].result = "A different result"; }],
    ["AC method", (candidate) => { candidate.intent.acceptanceCriteria[0].method = "Manual"; }],
    ["AC verification", (candidate) => { candidate.intent.acceptanceCriteria[0].verification = "A different verification"; }],
    ["AC expected evidence", (candidate) => { candidate.intent.acceptanceCriteria[0].expectedEvidence = "Different evidence"; }],
    ["product-document URL", (candidate) => { candidate.sources.productDocuments[0].url = "https://www.notion.so/another-document"; }],
    ["product-document version", (candidate) => { candidate.sources.productDocuments[0].version = "2026-09-06"; }],
    ["technical plan", (candidate) => { candidate.sources.technicalPlan = "https://github.com/ch-leon/space-tracker/blob/2222222222222222222222222222222222222222/docs/other-plan.md"; }],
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
  assert.deepEqual(ticketSnapshot(packet), {
    delivery: {
      costLimit: null,
      environment: "Local",
      executor: "Cursor",
      retryLimit: 2,
      risk: "Low",
      rollbackPolicy: "Revert the documentation commit",
    },
    intent: {
      acceptanceCriteria: [{
        expectedEvidence: "Exit 0 and changed-file list",
        id: "AC-1",
        method: "Automated",
        result: "Observable result",
        verification: "git diff --check",
      }],
      context: "Why it matters",
      inScope: ["One explicit item"],
      outcome: "Observable result",
      outOfScope: ["One explicit boundary"],
    },
    project: {
      baseBranch: "main",
      baseCommit: "1111111111111111111111111111111111111111",
      notionUrl: "https://www.notion.so/space-tracker-project",
      repository: "https://github.com/ch-leon/space-tracker",
    },
    sources: {
      productDocuments: [{
        url: "https://www.notion.so/space-tracker-product-document",
        version: "2026-09-05",
      }],
      technicalPlan: "https://github.com/ch-leon/space-tracker/blob/1111111111111111111111111111111111111111/docs/superpowers/plans/example.md",
      workflowCommit: "1111111111111111111111111111111111111111",
    },
    ticket: {
      id: "PP-1",
      title: "Observable outcome",
    },
  });
  assert.equal(
    ticketVersion(packet),
    "787dc7d2059aa765813f9a096e47a227e4090143468043a11110b4a1d95f81b6"
  );
});

test("contract helpers do not mutate packets or supplied values", () => {
  const value = { z: [{ b: 2, a: 1 }], a: { c: 3 } };
  const originalValue = clone(value);
  canonicalJson(value);
  assert.deepEqual(value, originalValue);

  const packet = packetWithIdentity();
  const originalPacket = clone(packet);
  ticketSnapshot(packet);
  assert.deepEqual(packet, originalPacket);
  ticketVersion(packet);
  assert.deepEqual(packet, originalPacket);
  dispatchIdFor(packet);
  assert.deepEqual(packet, originalPacket);
  validateWorkPacket(packet);
  assert.deepEqual(packet, originalPacket);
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
  refreshIdentity(packet);
  assertRejected(packet);
});

test("kill switch on is rejected", () => {
  const packet = packetWithIdentity();
  packet.project.killSwitch = true;
  refreshIdentity(packet);
  assertRejected(packet);
});

test("wrong repository or missing base commit is rejected", () => {
  const wrongRepository = packetWithIdentity();
  wrongRepository.project.repository = "https://github.com/example/other-project";
  refreshIdentity(wrongRepository);
  assertRejected(wrongRepository);

  const missingBaseCommit = packetWithIdentity();
  delete missingBaseCommit.project.baseCommit;
  refreshIdentity(missingBaseCommit);
  assertRejected(missingBaseCommit);
});

test("executor other than Cursor is rejected for v1 pilot", () => {
  const packet = packetWithIdentity();
  packet.delivery.executor = "Claude";
  refreshIdentity(packet);
  assertRejected(packet);
});

test("attempt greater than retry limit is rejected", () => {
  const packet = packetWithIdentity();
  packet.delivery.attempt = packet.delivery.retryLimit + 1;
  refreshIdentity(packet);
  assertRejected(packet);
});

test("missing in-scope or out-of-scope entry is rejected", () => {
  const missingInScope = packetWithIdentity();
  missingInScope.intent.inScope = [];
  refreshIdentity(missingInScope);
  assertRejected(missingInScope);

  const missingOutOfScope = packetWithIdentity();
  missingOutOfScope.intent.outOfScope = [];
  refreshIdentity(missingOutOfScope);
  assertRejected(missingOutOfScope);
});

test("missing, duplicate, or non-sequential AC IDs are rejected", () => {
  const missingId = packetWithIdentity();
  delete missingId.intent.acceptanceCriteria[0].id;
  refreshIdentity(missingId);
  assertRejected(missingId);

  const duplicateIds = packetWithIdentity();
  duplicateIds.intent.acceptanceCriteria.push(clone(duplicateIds.intent.acceptanceCriteria[0]));
  refreshIdentity(duplicateIds);
  assertRejected(duplicateIds);

  const nonSequentialId = packetWithIdentity();
  nonSequentialId.intent.acceptanceCriteria[0].id = "AC-2";
  refreshIdentity(nonSequentialId);
  assertRejected(nonSequentialId);
});

test("invalid AC method or blank expected evidence is rejected", () => {
  const invalidMethod = packetWithIdentity();
  invalidMethod.intent.acceptanceCriteria[0].method = "Unrecognized";
  refreshIdentity(invalidMethod);
  assertRejected(invalidMethod);

  const blankEvidence = packetWithIdentity();
  blankEvidence.intent.acceptanceCriteria[0].expectedEvidence = "   ";
  refreshIdentity(blankEvidence);
  assertRejected(blankEvidence);
});

test("mismatched ticket hash is rejected", () => {
  const packet = packetWithIdentity();
  packet.ticket.version = "0000000000000000000000000000000000000000000000000000000000000000";
  packet.dispatchId = dispatchIdFor(packet);
  const errors = assertRejected(packet);
  assert.ok(errors.some(({ path }) => path === "ticket.version"));
});

test("mismatched dispatch ID is rejected", () => {
  const packet = packetWithIdentity();
  packet.dispatchId = "PP-1:wrong-ticket-version";
  const errors = assertRejected(packet);
  assert.ok(errors.some(({ path }) => path === "dispatchId"));
});
