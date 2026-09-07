import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import receiptFixture from "../fixtures/valid-receipt.json" with { type: "json" };
import previewReceiptFixture from "../fixtures/valid-preview-receipt.json" with { type: "json" };
import previewVerificationFixture from "../fixtures/valid-preview-verification.json" with { type: "json" };
import {
  dispatchIdFor,
  ticketVersion,
  validateReceipt,
} from "../lib/contracts.mjs";

const BASE_COMMIT = "1111111111111111111111111111111111111111";
const IMPLEMENTATION_COMMIT = "2222222222222222222222222222222222222222";
const VERIFIER_HEAD = "4444444444444444444444444444444444444444";
const MERGE_COMMIT = "5555555555555555555555555555555555555555";
const EVIDENCE_URL = "https://github.com/ch-leon/space-tracker/actions/runs/fixture-receipt-bridge";

function clone(value) {
  return structuredClone(value);
}

function safeDispatchId(packet) {
  return `${packet.ticket.version}-attempt-${packet.delivery.attempt}`;
}

function packetWithIdentity(environment = "Local", includeLive = false) {
  const packet = clone(packetFixture);
  packet.delivery.environment = environment;
  if (includeLive) {
    packet.intent.acceptanceCriteria.push({
      id: "AC-2",
      result: "The routine journey completes and reflects the approved outcome",
      method: "Live",
      verification: "Open the deployed preview and complete the routine journey",
      expectedEvidence: "Deployed URL, commit, and smoke evidence",
    });
  }
  packet.project.baseCommit = BASE_COMMIT;
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
  return packet;
}

function automatedEvidence(criterion) {
  return {
    Automated: {
      command: criterion.verification,
      exit: 0,
      outputSummary: criterion.expectedEvidence,
      artifactSha256: null,
    },
  };
}

function deferredLiveEvidence() {
  return {
    Live: {
      phase: "post-merge",
      result: "DEFERRED",
      journey: "Open the deployed preview and complete the routine journey",
      expected: "The routine journey completes and reflects the approved outcome",
      requiredEvidence: "Deployed URL, commit, and smoke evidence",
      receiptGate: "scripts/delivery/validate-receipt.mjs",
    },
  };
}

function executedLiveEvidence(commit = MERGE_COMMIT) {
  return {
    Live: {
      deployedUrl: "https://preview.example.test",
      deployedCommit: commit,
      journey: "Open the deployed preview and complete the routine journey",
      expected: "The routine journey completes and reflects the approved outcome",
      actual: "The routine journey completed and reflected the approved outcome",
      result: "PASS",
    },
  };
}

function verificationForPacket(packet, verdict = "PASS") {
  const criteria = packet.intent.acceptanceCriteria.map((criterion) => ({
    id: criterion.id,
    verdict: criterion.method === "Live" && packet.delivery.environment !== "Local" ? "DEFERRED" : verdict,
    method: criterion.method,
    expectedEvidence: criterion.expectedEvidence,
    evidenceUrl: criterion.method === "Live" && packet.delivery.environment !== "Local" ? null : EVIDENCE_URL,
    evidence: criterion.method === "Live" && packet.delivery.environment !== "Local"
      ? deferredLiveEvidence()
      : automatedEvidence(criterion),
  }));
  const checks = [
    ["delivery:check", "npm run delivery:check"],
    ["typecheck", "npm run typecheck"],
    ["lint", "npm run lint"],
    ["test", "npm test"],
    ["build", "npm run build"],
  ].map(([name, command]) => ({
    name,
    status: verdict,
    command,
    exit: verdict === "PASS" ? 0 : 1,
    outputSummary: `${command} ${verdict === "PASS" ? "passed" : "failed"}`,
    evidenceUrl: EVIDENCE_URL,
    artifactSha256: null,
  }));
  return {
    contractVersion: 1,
    dispatchId: packet.dispatchId,
    ticket: { id: packet.ticket.id, version: packet.ticket.version },
    packetPath: `delivery/runs/${safeDispatchId(packet)}/work-packet.json`,
    prUrl: "https://github.com/ch-leon/space-tracker/pull/1",
    repository: packet.project.repository,
    baseCommit: packet.project.baseCommit,
    implementationCommit: IMPLEMENTATION_COMMIT,
    implementer: {
      provider: "Cursor",
      runId: "cursor-implementer-fixture",
      runUrl: "https://cursor.com/runs/cursor-implementer-fixture",
    },
    verifier: {
      provider: "Cursor",
      runId: "cursor-verifier-fixture",
      runUrl: "https://cursor.com/runs/cursor-verifier-fixture",
    },
    verdict,
    acceptanceCriteria: criteria,
    requiredChecks: checks,
    riskReview: { risk: packet.delivery.risk, deepReview: "not-required", evidenceUrl: null },
    environmentEvidence: packet.delivery.environment === "Local"
      ? { environment: "Local", deployment: "not-required", smoke: "not-required" }
      : {
        environment: packet.delivery.environment,
        deployment: "post-merge-required",
        smoke: "post-merge-required",
        receiptGate: "scripts/delivery/validate-receipt.mjs",
      },
    findings: verdict === "PASS" ? [] : [{
      code: "acceptance-failed",
      category: "acceptance",
      subject: { type: "acceptanceCriterion", id: "AC-1" },
      summary: "The automated acceptance criterion failed.",
      evidenceUrl: EVIDENCE_URL,
    }],
    failureFingerprint: verdict === "PASS" ? null : "25f0221712e3d90102626e656f110635868a8189f70c68abe0014e3f86b9d804",
    nextAction: verdict === "PASS" ? null : "Create a fresh bounded attempt after correcting the failed evidence.",
    createdAt: "2026-09-05T01:30:00.000Z",
  };
}

function receiptForPacket(packet, source = receiptFixture) {
  const receipt = clone(source);
  receipt.dispatchId = packet.dispatchId;
  receipt.attempt = packet.delivery.attempt;
  receipt.ticket.id = packet.ticket.id;
  receipt.ticket.notionUrl = packet.ticket.notionUrl;
  receipt.ticket.title = packet.ticket.title;
  receipt.ticket.version = packet.ticket.version;
  receipt.git.repository = packet.project.repository;
  receipt.git.prUrl = "https://github.com/ch-leon/space-tracker/pull/1";
  receipt.implementer = clone(receiptFixture.implementer);
  receipt.verifier = clone(receiptFixture.verifier);
  receipt.git.baseCommit = packet.project.baseCommit;
  receipt.deployment.environment = packet.delivery.environment;
  receipt.smoke.environment = packet.delivery.environment;
  receipt.failureFingerprint = null;
  receipt.checks = [
    ["delivery:check", "fixture-receipt-delivery-check"],
    ["typecheck", "fixture-receipt-typecheck"],
    ["lint", "fixture-receipt-lint"],
    ["test", "fixture-receipt-test"],
    ["build", "fixture-receipt-build"],
  ].map(([name, run]) => ({
    name,
    status: "PASS",
    url: `https://github.com/ch-leon/space-tracker/actions/runs/${run}`,
  }));
  receipt.acceptanceCriteria = packet.intent.acceptanceCriteria.map((criterion) => ({
    id: criterion.id,
    status: "PASS",
    method: criterion.method,
    expectedEvidence: criterion.expectedEvidence,
    evidenceUrl: EVIDENCE_URL,
    evidence: criterion.method === "Live" ? executedLiveEvidence() : automatedEvidence(criterion),
  }));
  return receipt;
}

function previewReceiptForPacket(packet) {
  const receipt = receiptForPacket(packet, previewReceiptFixture);
  receipt.git.headCommit = VERIFIER_HEAD;
  receipt.git.mergeCommit = MERGE_COMMIT;
  receipt.deployment = {
    environment: packet.delivery.environment,
    status: "PASS",
    url: "https://preview.example.test/deployments/555",
    commit: MERGE_COMMIT,
  };
  receipt.smoke = {
    environment: packet.delivery.environment,
    status: "PASS",
    url: "https://preview.example.test",
    evidence: "HTTP 200 and approved routine journey passed",
    commit: MERGE_COMMIT,
  };
  return receipt;
}

function assertErrorAt(errors, path, code) {
  assert.ok(
    errors.some((error) => error.path === path && error.code === code),
    `expected ${path} to have ${code}; got ${JSON.stringify(errors)}`,
  );
}

test("terminal Local Passed receipt reconciles with an independent PASS verifier artifact", () => {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);
  const verification = verificationForPacket(packet);
  assert.deepEqual(validateReceipt(receipt, packet, verification), []);
});

test("terminal Passed receipt requires a verifier artifact and an overall PASS", () => {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);

  const missing = validateReceipt(receipt, packet);
  assertErrorAt(missing, "verification", "required");

  const failed = validateReceipt(receipt, packet, verificationForPacket(packet, "FAIL"));
  assertErrorAt(failed, "verification.verdict", "must_pass");
});

test("receipt ACs copy exact packet/verifier fields and use method-specific evidence", () => {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);
  const verification = verificationForPacket(packet);

  const mutations = [
    ["id", (candidate) => { candidate.acceptanceCriteria[0].id = "AC-9"; }, "acceptanceCriteria[0].id", "packet_mismatch"],
    ["method", (candidate) => { candidate.acceptanceCriteria[0].method = "Live"; }, "acceptanceCriteria[0].method", "packet_mismatch"],
    ["expected evidence", (candidate) => { candidate.acceptanceCriteria[0].expectedEvidence = "paraphrased"; }, "acceptanceCriteria[0].expectedEvidence", "packet_mismatch"],
    ["deferred status", (candidate) => { candidate.acceptanceCriteria[0].status = "DEFERRED"; }, "acceptanceCriteria[0].status", "invalid_status"],
    ["evidence shape", (candidate) => { candidate.acceptanceCriteria[0].evidence = { Live: { result: "PASS" } }; }, "acceptanceCriteria[0].evidence", "method_shape_mismatch"],
  ];

  for (const [name, mutate, path, code] of mutations) {
    const candidate = clone(receipt);
    mutate(candidate);
    assertErrorAt(validateReceipt(candidate, packet, verification), path, code, name);
  }
});

test("Preview and Production deferred Live verification converts to executed Live PASS at the merged commit", () => {
  for (const environment of ["Preview", "Production"]) {
    const packet = packetWithIdentity(environment, true);
    const receipt = previewReceiptForPacket(packet);
    const verification = verificationForPacket(packet);
    const live = receipt.acceptanceCriteria.find(({ method }) => method === "Live");

    assert.equal(
      verification.acceptanceCriteria.find(({ method }) => method === "Live").verdict,
      "DEFERRED",
      environment,
    );
    assert.equal(live.status, "PASS");
    assert.equal(live.evidence.Live.deployedCommit, receipt.git.mergeCommit);
    assert.equal(receipt.deployment.commit, receipt.git.mergeCommit);
    assert.equal(receipt.smoke.commit, receipt.git.mergeCommit);
    assert.deepEqual(validateReceipt(receipt, packet, verification), [], environment);
  }
});

test("deferred Live conversion and Preview deployment/smoke evidence fail closed", () => {
  const packet = packetWithIdentity("Preview", true);
  const verification = verificationForPacket(packet);
  const base = previewReceiptForPacket(packet);
  const mutations = [
    ["null evidence URL", (candidate) => { candidate.acceptanceCriteria[1].evidenceUrl = null; }, "acceptanceCriteria[1].evidenceUrl", "invalid_url"],
    ["missing deployed URL", (candidate) => { delete candidate.acceptanceCriteria[1].evidence.Live.deployedUrl; }, "acceptanceCriteria[1].evidence.Live.deployedUrl", "required"],
    ["failed live result", (candidate) => { candidate.acceptanceCriteria[1].evidence.Live.result = "FAIL"; }, "acceptanceCriteria[1].evidence.Live.result", "must_pass"],
    ["deployed commit mismatch", (candidate) => { candidate.acceptanceCriteria[1].evidence.Live.deployedCommit = BASE_COMMIT; }, "acceptanceCriteria[1].evidence.Live.deployedCommit", "merge_commit_mismatch"],
    ["deployment mismatch", (candidate) => { candidate.deployment.commit = BASE_COMMIT; }, "deployment.commit", "merge_commit_mismatch"],
    ["smoke mismatch", (candidate) => { candidate.smoke.commit = BASE_COMMIT; }, "smoke.commit", "deployment_commit_mismatch"],
    ["preview smoke not required", (candidate) => { candidate.smoke.status = "not-required"; }, "smoke.status", "must_pass"],
  ];
  for (const [name, mutate, path, code] of mutations) {
    const candidate = clone(base);
    mutate(candidate);
    assertErrorAt(validateReceipt(candidate, packet, verification), path, code, name);
  }
});

test("Local receipts retain exact not-required deployment and smoke evidence", () => {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);
  const verification = verificationForPacket(packet);
  receipt.deployment.status = "PASS";
  receipt.deployment.url = "https://preview.example.test";
  receipt.deployment.commit = MERGE_COMMIT;
  assertErrorAt(
    validateReceipt(receipt, packet, verification),
    "deployment.status",
    "must_be_not_required",
  );
});

test("receipt bridge does not accept a verifier FAIL as terminal PASS", () => {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);
  const failedVerification = verificationForPacket(packet, "FAIL");
  failedVerification.findings[0].summary = "The verifier found a reproducible acceptance failure.";
  const errors = validateReceipt(receipt, packet, failedVerification);
  assertErrorAt(errors, "verification.verdict", "must_pass");
});

test("Preview receipt fixture is valid JSON and remains structurally terminal", () => {
  const fixtureText = readFileSync(new URL("../fixtures/valid-preview-receipt.json", import.meta.url), "utf8");
  assert.doesNotThrow(() => JSON.parse(fixtureText));
  assert.equal(previewReceiptFixture.status, "Passed");
  assert.equal(previewReceiptFixture.deployment.status, "PASS");
  assert.equal(previewReceiptFixture.smoke.status, "PASS");
  assert.equal(previewReceiptFixture.git.mergeCommit, MERGE_COMMIT);
  assert.equal(previewReceiptFixture.acceptanceCriteria.find(({ method }) => method === "Live").evidence.Live.result, "PASS");
});

test("receipt does not inspect caller-owned verifier accessors", () => {
  const packet = packetWithIdentity(); const receipt = receiptForPacket(packet);
  const verification = verificationForPacket(packet); let invoked = false;
  Object.defineProperty(verification, "requiredChecks", { enumerable: true, get() { invoked = true; throw new Error("SECRET"); } });
  assert.ok(validateReceipt(receipt, packet, verification).length);
  assert.equal(invoked, false);
});

test("committed Preview fixtures pair exactly against their approved packet", () => {
  const packet = packetWithIdentity("Preview");
  packet.intent.acceptanceCriteria = [{ id: "AC-1", result: "The deployed preview serves the approved routine journey.", method: "Live", verification: "Open the deployed preview and complete the approved routine journey.", expectedEvidence: "The deployed preview serves the approved routine journey." }];
  packet.ticket.version = ticketVersion(packet); packet.dispatchId = dispatchIdFor(packet);
  assert.deepEqual(validateReceipt(previewReceiptFixture, packet, previewVerificationFixture), []);
});
