import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { history } from "./git-fixture.mjs";
import { canonicalJson } from "../lib/contracts.mjs";
import { sha256 } from "../lib/evidence.mjs";
import { failureFingerprint, recurringFindings } from "../lib/verification.mjs";
import { validateCommittedVerification } from "../lib/provenance.mjs";

function retryHistory({ ledgerMutation = () => {}, authorizationMutation = () => {}, failPrior = true, priorFixture = null, priorRetry = null, retryLimit = 2, failCurrent = false, stageMutation } = {}) {
  const prior = priorFixture ?? history({ fail: failPrior, retryLimit });
  const attempt = prior.packet.delivery.attempt + 1;
  const directory = mkdtempSync(join(tmpdir(), "delivery-retry-"));
  prior.git("worktree", "add", "--detach", "-q", directory, prior.baseSha);
  const current = history({ directory, baseSha: prior.baseSha, attempt, retryLimit, fail: failCurrent, stageMutation });
  prior.git("switch", "-q", "-c", `ledger-attempt-${attempt - 1}`, prior.headSha);
  const ledger = {
    attempt: attempt - 1, verifierCommit: prior.headSha, verificationBlobSha256: sha256(canonicalJson(prior.verification)), failureFingerprint: prior.verification.failureFingerprint,
    prUrl: prior.verification.prUrl, prHead: prior.headSha, terminalRunId: `delivery-run-${attempt - 1}`, terminalStatus: "Failed", ledgerRevision: 1, dispatchId: prior.packet.dispatchId,
    authorization: { authorizedBy: prior.packet.ticket.authorizedBy, authorizedAt: prior.packet.ticket.authorizedAt, ticketVersion: prior.packet.ticket.version },
  };
  const ledgerPath = ".agent-loop/runs/prior-terminal.json";
  ledgerMutation(ledger);
  prior.write(ledgerPath, ledger); const ledgerCommit = prior.commit("append prior terminal ledger");
  const authorization = {
    authorizedBy: "Space Tracker Delivery Manager", nextAttempt: attempt, dispatchId: current.packet.dispatchId, ticketVersion: current.packet.ticket.version,
    ledgerCommit, ledgerPath, ledgerSha256: sha256(canonicalJson(ledger)), ledgerRevision: 1, terminalRunId: `delivery-run-${attempt - 1}`,
    originalReady: { authorizedBy: prior.packet.ticket.authorizedBy, authorizedAt: prior.packet.ticket.authorizedAt, ticketVersion: prior.packet.ticket.version },
    priorBranch: prior.expected.branch, branch: current.expected.branch, priorWorkspaceId: prior.expected.workspaceId, workspaceId: current.expected.workspaceId,
    runId: `delivery-run-${attempt}`, implementer: current.verification.implementer, verifier: current.verification.verifier, prUrl: current.verification.prUrl,
    budget: { settled: 0, reserved: 0, estimatedNextCost: 0, costLimit: null },
    runtime: { policyVersion: "runtime-policy-1", reservationId: "runtime-reservation-2", deadline: "2026-09-08T01:00:00.000Z", enforced: true },
    authorizedAt: "2026-09-07T01:00:00.000Z",
  };
  authorizationMutation(authorization);
  const authorizationPath = ".agent-loop/runs/retry-authorization.json";
  prior.write(authorizationPath, authorization); const authorizationCommit = prior.commit("append retry authorization");
  const retry = { ledgerCommit, ledgerPath, ledgerSha256: sha256(canonicalJson(ledger)), authorizationCommit, authorizationPath, authorizationSha256: sha256(canonicalJson(authorization)), priorExpected: prior.expected };
  if (priorRetry) retry.priorRetry = priorRetry;
  const options = { ...current.options, retry };
  return { prior, current, ledger, authorization, options, cleanup() { current.cleanup(); if (!priorFixture) prior.cleanup(); rmSync(directory, { force: true, recursive: true }); } };
}

test("a fresh retry binds immutable prior FAIL and append-only ledger/authorization without changing prior bytes", () => {
  const f = retryHistory();
  try {
    const before = f.prior.git("show", `${f.prior.headSha}:${f.prior.verificationPath}`);
    assert.deepEqual(validateCommittedVerification(f.options).errors, []);
    assert.equal(f.prior.git("show", `${f.prior.headSha}:${f.prior.verificationPath}`), before);
    assert.equal(f.current.git("rev-parse", "HEAD"), f.current.headSha);
  } finally { f.cleanup(); }
});

for (const field of ["attempt", "verifierCommit", "verificationBlobSha256", "failureFingerprint", "prUrl", "prHead", "terminalRunId", "terminalStatus", "ledgerRevision", "dispatchId", "authorization"]) test(`retry rejects missing or mismatched terminal ledger ${field}`, () => {
  const f = retryHistory({ ledgerMutation(ledger) { delete ledger[field]; } });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
});

for (const [name, mutate] of [
  ["stale ledger revision", (a) => { a.ledgerRevision = 2; }],
  ["rewritten ledger digest", (a) => { a.ledgerSha256 = "0".repeat(64); }],
  ["changed Ready authority", (a) => { a.originalReady.authorizedBy = "other"; }],
  ["reused workspace", (a) => { a.workspaceId = a.priorWorkspaceId; }],
  ["reused branch", (a) => { a.branch = a.priorBranch; }],
  ["reused run", (a) => { a.runId = a.terminalRunId; }],
  ["reused PR", (a) => { a.prUrl = "https://github.com/ch-leon/space-tracker/pull/1"; }],
  ["unbounded cost", (a) => { a.budget.estimatedNextCost = null; }],
  ["unenforced runtime", (a) => { a.runtime.enforced = false; }],
  ["expired deadline", (a) => { a.runtime.deadline = "2026-09-06T01:00:00.000Z"; }],
]) test(`retry rejects ${name}`, () => {
  const f = retryHistory({ authorizationMutation: mutate });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
});

test("retry rejects PASS prior evidence and mutable/uncommitted anchors", () => {
  const f = retryHistory({ failPrior: false });
  try {
    assert.ok(validateCommittedVerification(f.options).errors.length);
    f.options.retry.authorizationCommit = f.current.headSha;
    assert.ok(validateCommittedVerification(f.options).errors.length);
    f.options.retry = {}; assert.ok(validateCommittedVerification(f.options).errors.length);
  } finally { f.cleanup(); }
});

test("recurrence detects canonical individual tuples when aggregate finding sets differ", () => {
  const first = { code: "acceptance-failed", category: "acceptance", subject: { type: "acceptanceCriterion", id: "AC-1" }, summary: "first", evidenceUrl: "https://example.test/evidence" };
  const other = { code: "provenance-invalid", category: "provenance", subject: { type: "run", id: "provenance" }, summary: "other", evidenceUrl: "https://example.test/provenance" };
  assert.notEqual(failureFingerprint([first]), failureFingerprint([first, other]));
  assert.equal(recurringFindings({ findings: [other, { ...first, summary: "changed summary" }] }, { findings: [first] }).length, 1);
  assert.deepEqual(recurringFindings({ findings: [other] }, { findings: [first] }), []);
});

for (const disjoint of [false, true]) test(`third attempt checks immutable consecutive FAIL tuples (${disjoint ? "disjoint" : "recurring"})`, () => {
  const second = retryHistory({ retryLimit: 3, failCurrent: true, stageMutation(stage, { write, verification }) {
    if (stage !== "verifier") return;
    const other = { code: "provenance-invalid", category: "provenance", subject: { type: "run", id: "provenance" }, summary: "The provenance proof was unavailable.", evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/123" };
    verification.findings = disjoint ? [other] : [...verification.findings, other];
    verification.failureFingerprint = failureFingerprint(verification.findings);
    write(verification.packetPath.replace("work-packet.json", "verification.json"), verification);
  } });
  const third = retryHistory({ priorFixture: second.current, priorRetry: second.options.retry, retryLimit: 3 });
  try {
    const result = validateCommittedVerification(third.options);
    if (disjoint) assert.deepEqual(result.errors, []);
    else assert.ok(result.errors.some((e) => e.code === "recurring_failure"));
    assert.equal(third.current.git("rev-parse", second.prior.expected.branch), second.prior.headSha);
    assert.equal(third.current.git("rev-parse", second.current.expected.branch), second.current.headSha);
  } finally { third.cleanup(); second.cleanup(); }
});
