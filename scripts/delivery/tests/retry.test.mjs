import assert from "node:assert/strict";
import test from "node:test";
import { retryHistory } from "./retry-fixture.mjs";
import { history } from "./git-fixture.mjs";
import { failureFingerprint, recurringFindings } from "../lib/verification.mjs";
import { validateCommittedVerification, sameRepositoryRemote, canonicalRepositoryRemote } from "../lib/provenance.mjs";
import { artifactPath } from "../lib/evidence.mjs";
import { canonicalJson } from "../lib/contracts.mjs";

test("repository identity matching ignores transport credential rewrites", () => {
  const expected = "https://github.com/ch-leon/space-tracker";
  assert.equal(sameRepositoryRemote("https://x-access-token:example@github.com/ch-leon/space-tracker", expected), true);
  assert.equal(sameRepositoryRemote("https://x-access-token:example@github.com/ch-leon/space-tracker.git", expected), true);
  assert.equal(sameRepositoryRemote("git@github.com:ch-leon/space-tracker.git", expected), true);
  assert.equal(sameRepositoryRemote("https://github.com/other/space-tracker", expected), false);
  assert.equal(canonicalRepositoryRemote("https://user:pass@github.com/ch-leon/space-tracker.git"), expected);
});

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

test("retry workspace assertions cannot point to an unrelated real repository", () => {
  const foreign = history();
  const f = retryHistory({ authorizationMutation(authorization) { authorization.priorWorkspaceId = foreign.cwd; }, contextWrite(state, retry) { retry.priorExpected.workspaceId = foreign.cwd; state.write(artifactPath(state.packet, "retry-context.json"), retry); } });
  try {
    assert.ok(validateCommittedVerification(f.options).errors.some((e) => e.code === "workspace_mismatch"));
  } finally { f.cleanup(); foreign.cleanup(); }
});

test("retry context is committed canonically only at the exact evidence-stage sibling", () => {
  const f = retryHistory();
  try {
    const path = artifactPath(f.current.packet, "retry-context.json");
    assert.equal(f.current.git("show", `${f.current.headSha}:${path}`), canonicalJson(f.options.retry));
    assert.equal(f.current.git("ls-tree", f.current.implementationCommit, "--", path), "");
    assert.equal(f.current.git("show", `${f.current.evidenceCommit}:${path}`), canonicalJson(f.options.retry));
    assert.deepEqual(validateCommittedVerification(f.options).errors, []);
  } finally { f.cleanup(); }
});

for (const kind of ["missing", "wrong-path", "noncanonical", "mismatched", "early", "rewritten"]) test(`retry context rejects ${kind} evidence topology`, () => {
  const f = retryHistory({
    contextWrite(state, retry) {
      const path = artifactPath(state.packet, "retry-context.json");
      if (kind === "missing") return;
      if (kind === "wrong-path") { state.write(".agent-loop/runs/retry-context.json", retry); return; }
      state.write(path, kind === "noncanonical" ? JSON.stringify(retry, null, 2) : kind === "mismatched" ? { ...retry, ledgerSha256: "0".repeat(64) } : retry);
    },
    stageMutation(stage, state) {
      if (kind === "early" && stage === "implementation") state.write(artifactPath(state.packet, "retry-context.json"), {});
      if (kind === "rewritten" && stage === "verifier") state.write(artifactPath(state.packet, "retry-context.json"), {});
    },
  });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
});

test("retry context cannot point to unavailable prior Git objects", () => {
  const f = retryHistory({ contextWrite(state, retry) { retry.ledgerCommit = "0".repeat(40); state.write(artifactPath(state.packet, "retry-context.json"), retry); } });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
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
