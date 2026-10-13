import assert from "node:assert/strict";
import test from "node:test";
import packetV2Fixture from "../fixtures/valid-v2-work-packet.json" with { type: "json" };
import ledgerFixture from "../fixtures/claim-ledger.json" with { type: "json" };
import { dispatchIdFor, ticketVersion } from "../lib/contracts.mjs";
import { priorRunSummary, releaseClaim, reviewWarnings, validateClaim } from "../lib/claims.mjs";

const clone = (value) => structuredClone(value);
const NOW = "2026-09-05T02:00:00.000Z";

function packet() {
  return clone(packetV2Fixture);
}

function refreshIdentity(value) {
  value.ticket.version = ticketVersion(value);
  value.dispatchId = dispatchIdFor(value);
  return value;
}

function request(overrides = {}) {
  const approved = overrides.packet ?? packet();
  return {
    workItemId: approved.ticket.id,
    packetVersion: approved.ticket.version,
    providerPreference: "Claude",
    runId: "PP-1-run-2",
    attempt: 2,
    leaseId: "PP-1-lease-2",
    claimedAt: NOW,
    leaseExpiresAt: "2026-09-05T04:00:00.000Z",
    idempotencyKey: "PP-1:attempt-2:claude",
    declaredFiles: ["docs/example.md"],
    costSpent: 0,
    ...overrides.request,
  };
}

function claim(overrides = {}) {
  const approved = overrides.packet ?? packet();
  return validateClaim(request({ packet: approved, request: overrides.request }), {
    packet: approved,
    ledger: overrides.ledger ?? clone(ledgerFixture),
    now: overrides.now ?? NOW,
  });
}

function activeLedger(extra = {}) {
  return [
    ...clone(ledgerFixture),
    {
      workItemId: "PP-1",
      packetVersion: packetV2Fixture.ticket.version,
      providerPreference: "Codex",
      runId: null,
      attempt: 2,
      leaseId: "PP-1-lease-active",
      claimedAt: "2026-09-05T01:50:00.000Z",
      leaseExpiresAt: "2026-09-05T03:50:00.000Z",
      terminalStatus: null,
      idempotencyKey: "PP-1:attempt-2:codex",
      ...extra,
    },
  ];
}

function assertHas(errors, path, code) {
  assert.ok(
    errors.some((entry) => entry.path === path && entry.code === code),
    `expected ${path} to have code ${code}, got ${JSON.stringify(errors)}`
  );
  return errors;
}

test("a Ready v2 packet can be claimed once and the claim is appended, never rewritten", () => {
  const ledger = clone(ledgerFixture);
  const result = claim({ ledger });
  assert.deepEqual(result.errors, []);
  assert.equal(result.ledger.length, ledger.length + 1);
  assert.deepEqual(result.ledger.slice(0, ledger.length), ledger);
  const appended = result.ledger.at(-1);
  assert.equal(appended.terminalStatus, null);
  assert.equal(appended.providerPreference, "Claude");
  assert.equal(appended.leaseId, "PP-1-lease-2");
  assert.deepEqual(ledger, clone(ledgerFixture), "the input ledger must not be mutated");
});

test("a second live claim on the same work item is rejected", () => {
  assertHas(claim({ ledger: activeLedger() }).errors, "claim", "active_claim");
});

test("a live run on the same work item blocks a duplicate claim", () => {
  assertHas(claim({ ledger: activeLedger({ runId: "PP-1-run-active" }) }).errors, "claim", "active_run");
});

test("an expired lease no longer blocks a later claim", () => {
  const ledger = activeLedger({ leaseExpiresAt: "2026-09-05T01:55:00.000Z" });
  assert.deepEqual(claim({ ledger }).errors, []);
});

test("a stale packet hash is rejected", () => {
  assertHas(
    claim({ request: { packetVersion: "0".repeat(64) } }).errors,
    "claim.packetVersion",
    "packet_mismatch"
  );
});

test("a changed hashed field requires fresh approval instead of a claim", () => {
  const changed = refreshIdentity(packet());
  changed.intent.outcome = "A different approved outcome";
  refreshIdentity(changed);
  assertHas(claim({ packet: changed }).errors, "claim", "needs_reconciliation");
});

test("a terminal prior run permits a later attempt only within the retry limit", () => {
  assert.deepEqual(claim({ request: { attempt: 2 } }).errors, []);
  assertHas(
    claim({ request: { attempt: 3, runId: "PP-1-run-3", leaseId: "PP-1-lease-3", idempotencyKey: "PP-1:attempt-3" } }).errors,
    "claim.attempt",
    "retry_limit_exceeded"
  );
});

test("the kill switch and a non-Ready work item both stop a claim", () => {
  const off = packet();
  off.project.killSwitch = true;
  assertHas(claim({ packet: off }).errors, "packet.project.killSwitch", "kill_switch_on");

  const draft = packet();
  draft.ticket.status = "Draft";
  assertHas(claim({ packet: draft }).errors, "packet.ticket.status", "not_ready");
});

test("only allowed providers may claim, and Auto cannot dispatch", () => {
  assertHas(claim({ request: { providerPreference: "Grok" } }).errors, "providerPreference", "provider_not_allowed");
  assertHas(claim({ request: { providerPreference: "Auto" } }).errors, "providerPreference", "automatic_routing_not_enabled");
});

test("a reused idempotency key with a different run is rejected", () => {
  assertHas(
    claim({ request: { idempotencyKey: ledgerFixture[0].idempotencyKey } }).errors,
    "claim.idempotencyKey",
    "idempotency_conflict"
  );
});

test("a claim beyond the approved cost limit is rejected", () => {
  const limited = packet();
  limited.delivery.costLimit = 5;
  refreshIdentity(limited);
  assert.deepEqual(claim({ packet: limited, ledger: [], request: { packetVersion: limited.ticket.version, costSpent: 5 } }).errors, []);
  assertHas(
    claim({ packet: limited, ledger: [], request: { packetVersion: limited.ticket.version, costSpent: 5.01 } }).errors,
    "claim.costSpent",
    "cost_limit_exceeded"
  );
});

test("releasing a lease keeps the prior record and frees the work item", () => {
  const ledger = activeLedger();
  const released = releaseClaim(ledger, { leaseId: "PP-1-lease-active", terminalStatus: "Cancelled" });
  assert.equal(released.length, ledger.length);
  assert.equal(released.at(-1).terminalStatus, "Cancelled");
  assert.deepEqual(ledger, activeLedger(), "the input ledger must not be mutated");
  assert.deepEqual(claim({ ledger: released }).errors, []);
});

test("a recovering provider receives the prior run summary, not permission to replan", () => {
  const summary = priorRunSummary(clone(ledgerFixture), "PP-1");
  assert.equal(summary.runId, "PP-1-run-1");
  assert.equal(summary.attempt, 1);
  assert.equal(summary.terminalStatus, "Failed");
  assert.equal(summary.providerPreference, "Cursor");
  assert.equal(priorRunSummary([], "PP-1"), null);
});

test("overlapping files and stale base commits are review warnings, not silent merges", () => {
  const approved = packet();
  assert.deepEqual(
    reviewWarnings({
      declaredFiles: ["docs/other.md"],
      baseCommit: approved.project.baseCommit,
      priorRuns: [{ runId: "PP-1-run-1", baseCommit: approved.project.baseCommit, changedFiles: ["docs/example.md"] }],
    }),
    []
  );

  const overlap = reviewWarnings({
    declaredFiles: ["docs/example.md"],
    baseCommit: approved.project.baseCommit,
    priorRuns: [{ runId: "PP-1-run-1", baseCommit: approved.project.baseCommit, changedFiles: ["docs/example.md"] }],
  });
  assertHas(overlap, "claim.declaredFiles", "file_overlap");

  const stale = reviewWarnings({
    declaredFiles: ["docs/other.md"],
    baseCommit: approved.project.baseCommit,
    priorRuns: [{ runId: "PP-1-run-1", baseCommit: "9".repeat(40), changedFiles: [] }],
  });
  assertHas(stale, "claim.baseCommit", "stale_base_commit");
});
