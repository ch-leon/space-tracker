import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import verificationFixture from "../fixtures/valid-verification.json" with { type: "json" };
import failVerificationFixture from "../fixtures/valid-fail-verification.json" with { type: "json" };
import previewVerificationFixture from "../fixtures/valid-preview-verification.json" with { type: "json" };
import { canonicalJson, dispatchIdFor, ticketVersion } from "../lib/contracts.mjs";
import { validateVerification } from "../lib/verification.mjs";

function clone(value) {
  return structuredClone(value);
}

function assertValid(verification, packet, options = {}) {
  assert.deepEqual(validateVerification(verification, packet, options), []);
}

function assertInvalid(verification, packet = packetFixture, options = {}) {
  const errors = validateVerification(verification, packet, options);
  assert.ok(Array.isArray(errors), "invalid verification should return an error array");
  assert.ok(errors.length > 0, "invalid verification should have at least one error");
  return errors;
}

function refreshIdentity(verification, packet) {
  verification.dispatchId = packet.dispatchId;
  verification.ticket = { id: packet.ticket.id, version: packet.ticket.version };
  verification.packetPath = `delivery/runs/${packet.ticket.version}-attempt-${packet.delivery.attempt}/work-packet.json`;
  verification.repository = packet.project.repository;
  verification.baseCommit = packet.project.baseCommit;
  verification.environmentEvidence = packet.delivery.environment === "Local"
    ? { environment: "Local", deployment: "not-required", smoke: "not-required" }
    : {
      environment: packet.delivery.environment,
      deployment: "post-merge-required",
      smoke: "post-merge-required",
      receiptGate: "scripts/delivery/validate-receipt.mjs",
    };
}

function packetForCriterion(criterion, environment = "Local") {
  const packet = clone(packetFixture);
  packet.delivery.environment = environment;
  packet.intent.acceptanceCriteria = [criterion];
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
  return packet;
}

function verificationForCriterion(criterionEvidence, criterion, environment = "Local") {
  const packet = packetForCriterion(criterion, environment);
  const verification = clone(verificationFixture);
  verification.acceptanceCriteria = [criterionEvidence];
  refreshIdentity(verification, packet);
  return { packet, verification };
}

function fingerprintFor(findings) {
  const tuples = findings
    .map(({ code, category, subject }) => ({ code, category, subject }))
    .sort((left, right) => JSON.stringify([left.code, left.category, left.subject.type, left.subject.id])
      .localeCompare(JSON.stringify([right.code, right.category, right.subject.type, right.subject.id])));
  return createHash("sha256").update(canonicalJson(tuples)).digest("hex");
}

test("valid Local PASS verifier artifact has the exact v1 schema", () => {
  assertValid(verificationFixture, packetFixture);
  assert.deepEqual(Object.keys(verificationFixture).sort(), [
    "acceptanceCriteria", "baseCommit", "contractVersion", "createdAt", "dispatchId",
    "environmentEvidence", "failureFingerprint", "findings", "implementationCommit",
    "implementer", "nextAction", "packetPath", "prUrl", "requiredChecks", "repository",
    "riskReview", "ticket", "verdict", "verifier",
  ]);
});

test("Preview PASS permits only a post-merge deferred Live criterion", () => {
  const criterion = {
    id: "AC-1",
    result: "The deployed preview serves the approved routine journey.",
    method: "Live",
    verification: "Open the deployed preview and complete the approved routine journey.",
    expectedEvidence: "The deployed preview serves the approved routine journey.",
  };
  const packet = packetForCriterion(criterion, "Preview");
  const verification = clone(previewVerificationFixture);
  refreshIdentity(verification, packet);
  assertValid(verification, packet);

  const productionPacket = packetForCriterion(criterion, "Production");
  const productionVerification = clone(verification);
  productionVerification.environmentEvidence.environment = "Production";
  refreshIdentity(productionVerification, productionPacket);
  assertValid(productionVerification, productionPacket);
});

test("verification rejects missing, extra, or renamed top-level identity fields", () => {
  const missing = clone(verificationFixture);
  delete missing.implementationCommit;
  assertInvalid(missing);

  const extra = clone(verificationFixture);
  extra.pr = { head: "2222222222222222222222222222222222222222" };
  assertInvalid(extra);

  const renamed = clone(verificationFixture);
  renamed.packetPath = "delivery/runs/PP-1-attempt-1/work-packet.json";
  assertInvalid(renamed);
});

test("verification binds packet, repository, path, PR, and commit identity", () => {
  for (const mutate of [
    (candidate) => { candidate.dispatchId = "PP-1:wrong"; },
    (candidate) => { candidate.ticket.version = "0".repeat(64); },
    (candidate) => { candidate.repository = "https://github.com/other/repo"; },
    (candidate) => { candidate.baseCommit = "3".repeat(40); },
    (candidate) => { candidate.implementationCommit = "not-a-commit"; },
    (candidate) => { candidate.prUrl = "https://example.test/pull/1"; },
    (candidate) => { candidate.packetPath = "delivery/runs/not-attempt-aware/work-packet.json"; },
  ]) {
    const candidate = clone(verificationFixture);
    mutate(candidate);
    assertInvalid(candidate);
  }
});

test("Automated evidence requires exit 0, exact keys, and a safe evidence URL", () => {
  const nonzero = clone(verificationFixture);
  nonzero.acceptanceCriteria[0].evidence.Automated.exit = 1;
  assertInvalid(nonzero);

  const extra = clone(verificationFixture);
  extra.acceptanceCriteria[0].evidence.Automated.log = "raw output";
  assertInvalid(extra);

  const unsafeUrl = clone(verificationFixture);
  unsafeUrl.acceptanceCriteria[0].evidenceUrl = "http://github.com/ch-leon/space-tracker/run";
  assertInvalid(unsafeUrl);
});

test("Visual evidence requires MATCH, capture, and reference or before proof", () => {
  const criterion = {
    id: "AC-1",
    result: "The screen matches the approved reference.",
    method: "Visual",
    verification: "Capture the iPad viewport and compare it with the reference.",
    expectedEvidence: "A matching iPad screenshot and comparison.",
  };
  const criterionEvidence = {
    id: "AC-1",
    verdict: "PASS",
    method: "Visual",
    expectedEvidence: criterion.expectedEvidence,
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-visual",
    evidence: {
      Visual: {
        viewport: "1024x768",
        device: "iPad",
        referenceUrl: "https://github.com/ch-leon/space-tracker/compare/reference",
        beforeUrl: null,
        captureUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-visual/capture",
        comparison: "Reference and capture are visually equivalent.",
        result: "MATCH",
      },
    },
  };
  const valid = verificationForCriterion(criterionEvidence, criterion);
  assertValid(valid.verification, valid.packet);

  const mismatch = clone(valid.verification);
  mismatch.acceptanceCriteria[0].evidence.Visual.result = "MISMATCH";
  assertInvalid(mismatch, valid.packet);

  const noProof = clone(valid.verification);
  noProof.acceptanceCriteria[0].evidence.Visual.referenceUrl = null;
  noProof.acceptanceCriteria[0].evidence.Visual.beforeUrl = null;
  assertInvalid(noProof, valid.packet);
});

test("executed Live evidence is valid locally, while deferred Live is phase-gated", () => {
  const criterion = {
    id: "AC-1",
    result: "The local routine journey succeeds.",
    method: "Live",
    verification: "Run the routine journey locally.",
    expectedEvidence: "The local journey passes.",
  };
  const criterionEvidence = {
    id: "AC-1",
    verdict: "PASS",
    method: "Live",
    expectedEvidence: criterion.expectedEvidence,
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-live",
    evidence: {
      Live: {
        deployedUrl: "https://preview.example.test",
        deployedCommit: "2222222222222222222222222222222222222222",
        journey: "Complete the routine journey.",
        expected: "The routine saves successfully.",
        actual: "The routine saved successfully.",
        result: "PASS",
      },
    },
  };
  const valid = verificationForCriterion(criterionEvidence, criterion);
  assertValid(valid.verification, valid.packet);

  const deferred = clone(valid.verification);
  deferred.acceptanceCriteria[0].verdict = "DEFERRED";
  deferred.acceptanceCriteria[0].evidenceUrl = null;
  deferred.acceptanceCriteria[0].evidence.Live = {
    phase: "post-merge",
    result: "DEFERRED",
    journey: "Complete the routine journey after merge.",
    expected: "The routine saves successfully.",
    requiredEvidence: "Deployed commit and smoke evidence.",
    receiptGate: "scripts/delivery/validate-receipt.mjs",
  };
  assertInvalid(deferred, valid.packet);

  const commitMismatch = clone(valid.verification);
  commitMismatch.acceptanceCriteria[0].evidence.Live.deployedCommit = "3".repeat(40);
  assertInvalid(commitMismatch, valid.packet);
});

test("acceptance criteria copy packet id, method, and expectedEvidence exactly", () => {
  for (const mutate of [
    (candidate) => { candidate.acceptanceCriteria[0].id = "AC-2"; },
    (candidate) => { candidate.acceptanceCriteria[0].method = "Visual"; },
    (candidate) => { candidate.acceptanceCriteria[0].expectedEvidence = "Paraphrased evidence"; },
    (candidate) => { candidate.acceptanceCriteria.push(clone(candidate.acceptanceCriteria[0])); },
    (candidate) => { delete candidate.acceptanceCriteria[0].evidence; },
  ]) {
    const candidate = clone(verificationFixture);
    mutate(candidate);
    assertInvalid(candidate);
  }
});

test("PASS requires exactly the five base checks and justified RLS when scope requires it", () => {
  const missing = clone(verificationFixture);
  missing.requiredChecks.pop();
  assertInvalid(missing);

  const extra = clone(verificationFixture);
  extra.requiredChecks.push({
    name: "rls-test", status: "PASS", command: "npm run test:rls", exit: 0,
    outputSummary: "RLS isolation passed.",
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-rls",
    artifactSha256: null,
  });
  assertInvalid(extra);

  const dbScoped = clone(verificationFixture);
  dbScoped.requiredChecks.push(clone(extra.requiredChecks.at(-1)));
  assertValid(dbScoped, packetFixture, { changedPaths: ["supabase/migrations/001_family_rls.sql"] });

  const explicitlyRequired = clone(verificationFixture);
  assertInvalid(explicitlyRequired, packetFixture, { requiresRls: true });
  explicitlyRequired.requiredChecks.push(clone(extra.requiredChecks.at(-1)));
  assertValid(explicitlyRequired, packetFixture, { requiresRls: true });
});

test("required check status is equivalent to its safe exit and evidence URL", () => {
  for (const mutate of [
    (candidate) => { candidate.requiredChecks[0].status = "FAIL"; },
    (candidate) => { candidate.requiredChecks[0].exit = 1; },
    (candidate) => { candidate.requiredChecks[0].evidenceUrl = "https://ci.example.test/run?token=secret"; },
    (candidate) => { candidate.requiredChecks[0].command = "npm run something-else"; },
    (candidate) => { candidate.requiredChecks[0].name = "typecheck"; },
  ]) {
    const candidate = clone(verificationFixture);
    mutate(candidate);
    assertInvalid(candidate);
  }
});

test("risk review follows packet risk and requires deep review evidence for High", () => {
  const mismatch = clone(verificationFixture);
  mismatch.riskReview.risk = "Medium";
  assertInvalid(mismatch);

  const highPacket = clone(packetFixture);
  highPacket.delivery.risk = "High";
  highPacket.ticket.version = ticketVersion(highPacket);
  highPacket.dispatchId = dispatchIdFor(highPacket);
  const missingDeepReview = clone(verificationFixture);
  refreshIdentity(missingDeepReview, highPacket);
  missingDeepReview.riskReview = { risk: "High", deepReview: "not-required", evidenceUrl: null };
  assertInvalid(missingDeepReview, highPacket);

  const validHigh = clone(missingDeepReview);
  validHigh.riskReview = {
    risk: "High",
    deepReview: "PASS",
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-deep-review",
  };
  assertValid(validHigh, highPacket);
});

test("Local environment evidence is exact and Preview markers contain no fabricated deployment", () => {
  const localClaim = clone(verificationFixture);
  localClaim.environmentEvidence.receiptGate = "scripts/delivery/validate-receipt.mjs";
  assertInvalid(localClaim);

  const localDeployment = clone(verificationFixture);
  localDeployment.environmentEvidence.deployment = "https://preview.example.test";
  assertInvalid(localDeployment);

  const preview = clone(previewVerificationFixture);
  preview.environmentEvidence.deploymentUrl = "https://preview.example.test";
  const previewPacket = packetForCriterion({
    id: "AC-1", result: "The deployed preview serves the approved routine journey.", method: "Live",
    verification: "Open the deployed preview and complete the approved routine journey.",
    expectedEvidence: "The deployed preview serves the approved routine journey.",
  }, "Preview");
  assertInvalid(preview, previewPacket);
});

test("implementer and verifier are independent Cursor identities with distinct stable runs", () => {
  for (const mutate of [
    (candidate) => { candidate.implementer.provider = "Claude"; },
    (candidate) => { candidate.verifier.provider = "GPT"; },
    (candidate) => { candidate.verifier.runId = candidate.implementer.runId; },
    (candidate) => { candidate.verifier.runUrl = candidate.implementer.runUrl; },
    (candidate) => { candidate.implementer.runUrl = "https://evil.example.test/runs/implementer"; },
    (candidate) => { candidate.verifier.id = "legacy-id-field"; },
  ]) {
    const candidate = clone(verificationFixture);
    mutate(candidate);
    assertInvalid(candidate);
  }
});

test("FAIL artifacts require closed finding taxonomy, redacted summaries, fingerprint, and next action", () => {
  assertValid(failVerificationFixture, packetFixture);

  const reordered = clone(failVerificationFixture);
  reordered.findings.push({
    code: "provenance-invalid",
    category: "provenance",
    subject: { type: "run", id: "provenance" },
    summary: "Provenance could not be independently inspected.",
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/fixture-provenance",
  });
  reordered.failureFingerprint = fingerprintFor(reordered.findings);
  const reversed = clone(reordered);
  reversed.findings.reverse();
  assertValid(reversed, packetFixture);

  for (const mutate of [
    (candidate) => { candidate.findings[0].category = "check"; },
    (candidate) => { candidate.findings[0].subject.type = "run"; },
    (candidate) => { candidate.findings[0].subject.id = "unknown"; },
    (candidate) => { candidate.findings[0].summary = "contains\u0001control"; },
    (candidate) => { candidate.findings[0].evidenceUrl = "https://ci.example.test/run?token=secret"; },
    (candidate) => { candidate.failureFingerprint = "0".repeat(64); },
    (candidate) => { candidate.nextAction = null; },
  ]) {
    const candidate = clone(failVerificationFixture);
    mutate(candidate);
    assertInvalid(candidate);
  }
});

test("PASS cannot carry findings or a failure fingerprint, and FAIL cannot be empty", () => {
  const passWithFinding = clone(verificationFixture);
  passWithFinding.findings = clone(failVerificationFixture.findings);
  assertInvalid(passWithFinding);

  const passWithFingerprint = clone(verificationFixture);
  passWithFingerprint.failureFingerprint = "0".repeat(64);
  assertInvalid(passWithFingerprint);

  const failWithoutFinding = clone(failVerificationFixture);
  failWithoutFinding.findings = [];
  failWithoutFinding.failureFingerprint = null;
  assertInvalid(failWithoutFinding);
});

// Git commit ancestry, immutable blob reads, dirty-worktree rejection, and retry ledgers
// are deliberately deferred to the topology/CLI tests in the implementation task.
