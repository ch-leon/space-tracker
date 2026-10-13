import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import cancellationFixture from "../fixtures/valid-cancellation.json" with { type: "json" };
import * as cancellation from "../lib/cancellation.mjs";
import { canonicalJson } from "../lib/contracts.mjs";

function clone(value) {
  return structuredClone(value);
}

const packet = clone(packetFixture);
const cancellationPath = `delivery/runs/${packet.ticket.version}-attempt-${packet.delivery.attempt}/cancellation.json`;
const packetPath = cancellationPath.replace("cancellation.json", "work-packet.json");

function digest(value) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function staticErrors(value = cancellationFixture, options = {}) {
  return cancellation.validateCancellation(value, packet, {
    artifactPath: cancellationPath,
    expected: cancellationFixture,
    ...options,
  });
}

function assertRejected(value, options = {}) {
  const errors = staticErrors(value, options);
  assert.ok(Array.isArray(errors), "validator should return an error array");
  assert.ok(errors.length > 0, "invalid cancellation evidence should be rejected");
  return errors;
}

function cancellationRequest() {
  return {
    repository: packet.project.repository,
    runId: cancellationFixture.runId,
    dispatchId: packet.dispatchId,
    attempt: packet.delivery.attempt,
    ticketVersion: packet.ticket.version,
    claimToken: "claim-token-pp-1-fixture",
    runRevision: 11,
    expectedRunState: "In progress",
    workItemRevision: 4,
    expectedWorkItemState: "In progress",
    prUrl: cancellationFixture.pr.url,
    expectedHeadSha: cancellationFixture.pr.headSha,
    expectedBaseSha: cancellationFixture.pr.baseSha,
    cancellationPath,
    cancellationBlobSha256: digest(cancellationFixture),
  };
}

function cancellationResult() {
  const request = cancellationRequest();
  return {
    providerOperationId: "cursor-cancel-operation-pp-1",
    principal: "Leon",
    authenticated: true,
    observed: {
      runRevision: request.runRevision,
      workItemRevision: request.workItemRevision,
      pr: {
        url: request.prUrl,
        state: "OPEN",
        baseSha: request.expectedBaseSha,
        headSha: request.expectedHeadSha,
        mergeCommit: null,
      },
      agent: {
        provider: "Cursor",
        runId: cancellationFixture.agent.runId,
        status: "interrupted",
      },
    },
    artifact: {
      path: request.cancellationPath,
      sha256: request.cancellationBlobSha256,
    },
    transition: {
      run: "Cancelled",
      workItem: "Blocked",
      revision: 12,
    },
    outcome: "cancelled",
    completedAt: "2026-09-07T01:00:03.000Z",
  };
}

function squashMergeRequest() {
  return {
    repository: packet.project.repository,
    prUrl: cancellationFixture.pr.url,
    targetBaseRef: packet.project.baseBranch,
    expectedBaseSha: packet.project.baseCommit,
    expectedHeadSha: cancellationFixture.pr.headSha,
    packetPath,
    dispatchId: packet.dispatchId,
    attempt: packet.delivery.attempt,
    fence: "claim-token-pp-1-fixture",
  };
}

function squashMergeResult() {
  const request = squashMergeRequest();
  return {
    providerOperationId: "github-squash-operation-pp-1",
    authenticatedPr: {
      repository: request.repository,
      url: request.prUrl,
      targetBaseRef: request.targetBaseRef,
      baseSha: request.expectedBaseSha,
      headSha: request.expectedHeadSha,
      mergeCommitSha: "3333333333333333333333333333333333333333",
      state: "MERGED",
    },
    observed: {
      baseSha: request.expectedBaseSha,
      headSha: request.expectedHeadSha,
    },
    mergeCommitSha: "3333333333333333333333333333333333333333",
    timestamp: "2026-09-07T01:01:00.000Z",
    outcome: "merged",
  };
}

for (const kind of ["getter", "proxy"]) test(`cancellation and merge boundaries reject ${kind}s without evaluating them`, () => {
  let evaluations = 0;
  const unsafe = (value, key) => kind === "proxy" ? new Proxy(value, { get() { evaluations++; throw new Error("SECRET_TRAP"); }, ownKeys() { evaluations++; throw new Error("SECRET_TRAP"); } })
    : Object.defineProperty(value, key, { get() { evaluations++; throw new Error("SECRET_GETTER"); }, enumerable: true, configurable: true });
  const calls = [
    () => cancellation.validateCancellation(unsafe(clone(cancellationFixture), "reason"), packet),
    () => cancellation.validateCancellation(cancellationFixture, packet, unsafe({}, "artifactPath")),
    () => cancellation.validateCancellation(cancellationFixture, packet, { expected: unsafe(clone(cancellationFixture), "reason") }),
    () => cancellation.validateCancellationRequest(unsafe(cancellationRequest(), "runRevision"), packet),
    () => cancellation.validateCancellationRequest(cancellationRequest(), packet, unsafe({}, "expected")),
    () => cancellation.validateCancellationResult(unsafe(cancellationResult(), "artifact"), cancellationRequest(), packet),
    () => cancellation.validateCancellationResult(cancellationResult(), unsafe(cancellationRequest(), "runRevision"), packet),
    () => cancellation.validateCancellationResult(cancellationResult(), cancellationRequest(), packet, unsafe({}, "cancellation")),
    () => cancellation.validateCancellationResult(cancellationResult(), cancellationRequest(), packet, { cancellation: unsafe(clone(cancellationFixture), "agent") }),
    () => cancellation.validateSquashMergeRequest(squashMergeRequest(), packet, unsafe({}, "expected")),
    () => cancellation.validateSquashMergeResult(squashMergeResult(), unsafe(squashMergeRequest(), "repository"), packet),
    () => cancellation.validateSquashMergeResult(unsafe(squashMergeResult(), "authenticatedPr"), squashMergeRequest(), packet),
  ];
  for (const call of calls) { const errors = call(); assert.ok(errors.length); assert.equal(evaluations, 0); assert.doesNotMatch(JSON.stringify(errors), /SECRET/); }
});

test("the valid cancellation fixture parses and validates at its exact attempt-aware path", () => {
  assert.deepEqual(staticErrors(), []);
});

test("cancellation artifact requires the exact top-level schema and path", () => {
  const extra = clone(cancellationFixture);
  extra.untrusted = "ignored";
  assertRejected(extra);

  const missing = clone(cancellationFixture);
  delete missing.agent;
  assertRejected(missing);

  assertRejected(cancellationFixture, { artifactPath: "delivery/runs/PP-1/cancellation.json" });
  assertRejected(cancellationFixture, { artifactPath: cancellationPath.replace("cancellation.json", "other.json") });
});

test("cancellation identity is bound to packet, run, attempt, PR, and agent", () => {
  for (const mutate of [
    (value) => { value.dispatchId = "PP-1:wrong"; },
    (value) => { value.attempt = 2; },
    (value) => { value.ticket.id = "PP-2"; },
    (value) => { value.ticket.version = "0".repeat(64); },
    (value) => { value.runId = "delivery-run-other"; },
    (value) => { value.pr.url = "https://github.com/ch-leon/space-tracker/pull/102"; },
    (value) => { value.pr.headSha = "4444444444444444444444444444444444444444"; },
    (value) => { value.git.repository = "https://github.com/other/repo"; },
    (value) => { value.git.headCommit = "4444444444444444444444444444444444444444"; },
    (value) => { value.agent.runId = "cursor-run-other"; },
    (value) => { value.agent.provider = "Claude"; },
  ]) {
    const candidate = clone(cancellationFixture);
    mutate(candidate);
    assertRejected(candidate);
  }
});

test("cancellation reason and authorization are nonblank, redacted, and exact", () => {
  for (const reason of ["", "  ", "Bearer super-secret-token", "ghp_12345678901234567890", "private\u0004body"]) {
    const candidate = clone(cancellationFixture);
    candidate.reason = reason;
    const errors = assertRejected(candidate);
    assert.doesNotMatch(JSON.stringify(errors), /super-secret-token|ghp_123|private\u0004body/);
  }

  const wrongPrincipal = clone(cancellationFixture);
  wrongPrincipal.authorization.authorizedBy = "someone-else";
  assertRejected(wrongPrincipal);

  const extraAuthorization = clone(cancellationFixture);
  extraAuthorization.authorization.authenticated = true;
  assertRejected(extraAuthorization);
});

test("cancellation remains pre-merge and rejects merged PR or merge metadata", () => {
  for (const mutate of [
    (value) => { value.pr.state = "MERGED"; },
    (value) => { value.pr.mergeCommit = "3333333333333333333333333333333333333333"; },
    (value) => { value.git.mergeCommit = "3333333333333333333333333333333333333333"; },
    (value) => { value.pr.mergedAt = "2026-09-07T01:00:03.000Z"; },
  ]) {
    const candidate = clone(cancellationFixture);
    mutate(candidate);
    assertRejected(candidate);
  }
});

test("cancellation requires interrupted Cursor agent and Cancelled/Blocked CAS state", () => {
  for (const mutate of [
    (value) => { value.agent.status = "running"; },
    (value) => { value.state.run = "Passed"; },
    (value) => { value.state.workItem = "Done"; },
    (value) => { value.state.casRevision = null; },
    (value) => { value.status = "Passed"; },
  ]) {
    const candidate = clone(cancellationFixture);
    mutate(candidate);
    assertRejected(candidate);
  }
});

test("static cancellation validation does not claim Leon authentication or CAS proof", () => {
  assert.deepEqual(staticErrors(), []);
  assert.equal(cancellationFixture.authorization.authorizedBy, "Leon");
  assert.equal(Object.hasOwn(cancellationFixture.authorization, "authenticated"), false);
  assert.equal(Object.hasOwn(cancellationFixture.state, "casApplied"), false);
});

test("cancelRunIfAuthorized request has the exact guarded fields", () => {
  const request = cancellationRequest();
  assert.deepEqual(cancellation.validateCancellationRequest(request, packet), []);
  for (const [field, value] of [
    ["repository", "https://github.com/other/repo"],
    ["runId", "other-run"],
    ["dispatchId", "PP-1:wrong"],
    ["attempt", 2],
    ["ticketVersion", "0".repeat(64)],
    ["claimToken", "wrong-claim"],
    ["runRevision", 10],
    ["expectedRunState", "Ready"],
    ["workItemRevision", 3],
    ["expectedWorkItemState", "Ready"],
    ["prUrl", "https://github.com/ch-leon/space-tracker/pull/102"],
    ["expectedHeadSha", "4".repeat(40)],
    ["expectedBaseSha", "4".repeat(40)],
    ["cancellationPath", "delivery/runs/PP-1/cancellation.json"],
    ["cancellationBlobSha256", "0".repeat(64)],
  ]) {
    const candidate = { ...request, [field]: value };
    assert.ok(cancellation.validateCancellationRequest(candidate, packet, { expected: request }).length > 0, field);
  }
  assert.ok(cancellation.validateCancellationRequest({ ...request, extra: true }, packet).length > 0);
});

test("cancelRunIfAuthorized result requires exact observation, artifact, and atomic transition", () => {
  const request = cancellationRequest();
  assert.deepEqual(cancellation.validateCancellationResult(cancellationResult(), request, packet), []);
  for (const mutate of [
    (value) => { value.authenticated = false; },
    (value) => { value.principal = "unknown"; },
    (value) => { value.observed.runRevision = 10; },
    (value) => { value.observed.workItemRevision = 3; },
    (value) => { value.observed.pr.mergeCommit = "3333333333333333333333333333333333333333"; },
    (value) => { value.observed.pr.headSha = "4".repeat(40); },
    (value) => { value.observed.agent.runId = "other-agent"; },
    (value) => { value.observed.agent.status = "running"; },
    (value) => { value.artifact.path = "delivery/runs/other/cancellation.json"; },
    (value) => { value.artifact.sha256 = "0".repeat(64); },
    (value) => { value.transition.run = "Passed"; },
    (value) => { value.transition.workItem = "Done"; },
    (value) => { value.transition.revision = 11; },
  ]) {
    const candidate = cancellationResult();
    mutate(candidate);
    assert.ok(cancellation.validateCancellationResult(candidate, request, packet, { cancellation: cancellationFixture }).length > 0);
  }
});

test("unsupported or unauthenticated cancellation capability cannot terminalize", async () => {
  const request = cancellationRequest();
  const unauthenticated = cancellationResult();
  unauthenticated.authenticated = false;
  unauthenticated.principal = "unknown";
  assert.ok(cancellation.validateCancellationResult(unauthenticated, request, packet).length > 0);

  assert.equal(typeof cancellation.cancelRunIfAuthorized, "function");
  if (typeof cancellation.cancelRunIfAuthorized === "function") {
    await assert.rejects(
      () => cancellation.cancelRunIfAuthorized(request),
      /unsupported|unauthenticated|not authorized|capability/i,
    );
  } else {
    assert.equal(cancellation.cancelRunIfAuthorized, undefined);
  }
});

test("squashMergeIfUnchanged request is exact and attempt-aware", () => {
  const request = squashMergeRequest();
  assert.deepEqual(cancellation.validateSquashMergeRequest(request, packet), []);
  for (const [field, value] of [
    ["repository", "https://github.com/other/repo"],
    ["prUrl", "https://github.com/ch-leon/space-tracker/pull/102"],
    ["targetBaseRef", "develop"],
    ["expectedBaseSha", "4".repeat(40)],
    ["expectedHeadSha", "4".repeat(40)],
    ["packetPath", "delivery/runs/other/work-packet.json"],
    ["dispatchId", "PP-1:wrong"],
    ["attempt", 2],
    ["fence", "wrong-fence"],
  ]) {
    assert.ok(cancellation.validateSquashMergeRequest({ ...request, [field]: value }, packet, { expected: request }).length > 0, field);
  }
  assert.ok(cancellation.validateSquashMergeRequest({ ...request, extra: true }, packet).length > 0);
});

test("squashMergeIfUnchanged result validates provenance structurally without authorizing merge", () => {
  const request = squashMergeRequest();
  const result = squashMergeResult();
  assert.deepEqual(cancellation.validateSquashMergeResult(result, request, packet), []);
  for (const mutate of [
    (value) => { value.authenticatedPr.repository = "https://github.com/other/repo"; },
    (value) => { value.authenticatedPr.url = "https://github.com/ch-leon/space-tracker/pull/102"; },
    (value) => { value.authenticatedPr.targetBaseRef = "develop"; },
    (value) => { value.authenticatedPr.baseSha = "4".repeat(40); },
    (value) => { value.authenticatedPr.headSha = "4".repeat(40); },
    (value) => { value.authenticatedPr.mergeCommitSha = "4".repeat(40); },
    (value) => { value.observed.baseSha = "4".repeat(40); },
    (value) => { value.observed.headSha = "4".repeat(40); },
    (value) => { value.mergeCommitSha = "4".repeat(40); },
    (value) => { value.outcome = "pre-read-only"; },
  ]) {
    const candidate = squashMergeResult();
    mutate(candidate);
    assert.ok(cancellation.validateSquashMergeResult(candidate, request, packet).length > 0);
  }
  assert.equal(result.authenticatedPr.state, "MERGED");
  assert.notEqual(result.mergeCommitSha, null);
});

test("absent squash merge capability remains disabled", async () => {
  assert.equal(typeof cancellation.squashMergeIfUnchanged, "function");
  if (typeof cancellation.squashMergeIfUnchanged === "function") {
    await assert.rejects(
      () => cancellation.squashMergeIfUnchanged(squashMergeRequest()),
      /unsupported|disabled|not authorized|capability/i,
    );
  } else {
    assert.equal(cancellation.squashMergeIfUnchanged, undefined);
  }
});

test("malformed expected observations fail closed and cannot be silently ignored", () => {
  assert.ok(cancellation.validateCancellation(cancellationFixture, packet, { expected: { field: undefined } }).length);
});

test("cancellation result must bind the canonical artifact bytes and its CAS revision", () => {
  const request = cancellationRequest();
  const matching = clone(cancellationFixture); matching.state.casRevision = 12;
  request.cancellationBlobSha256 = digest(matching);
  const result = cancellationResult(); result.artifact.sha256 = request.cancellationBlobSha256;
  assert.deepEqual(cancellation.validateCancellationResult(result, request, packet, { cancellation: matching }), []);
  matching.state.casRevision = 13;
  assert.ok(cancellation.validateCancellationResult(result, request, packet, { cancellation: matching }).length);
});
