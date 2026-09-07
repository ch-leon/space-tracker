import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import receiptFixture from "../fixtures/valid-receipt.json" with { type: "json" };
import verificationFixture from "../fixtures/valid-verification.json" with { type: "json" };
import {
  canonicalJson,
  dispatchIdFor,
  ticketSnapshot,
  ticketVersion,
  validateReceipt as validateReceiptContract,
  validateWorkPacket,
} from "../lib/contracts.mjs";

// Existing receipt assertions now include the required matching verifier. Dedicated bridge
// tests exercise the missing-verifier failure and committed CLI capability boundary.
function validateReceipt(receipt, packet) {
  const verification = structuredClone(verificationFixture);
  verification.dispatchId = packet.dispatchId;
  verification.ticket = { id: packet.ticket.id, version: packet.ticket.version };
  verification.packetPath = `delivery/runs/${packet.ticket.version}-attempt-${packet.delivery.attempt}/work-packet.json`;
  verification.baseCommit = packet.project.baseCommit;
  if (packet.delivery.environment !== "Local") verification.environmentEvidence = { environment: packet.delivery.environment, deployment: "post-merge-required", smoke: "post-merge-required", receiptGate: "scripts/delivery/validate-receipt.mjs" };
  return validateReceiptContract(receipt, packet, receipt.status === "Passed" ? verification : null);
}

function clone(value) {
  return structuredClone(value);
}

const deliveryDirectory = join(import.meta.dirname, "..");
const workPacketCli = join(deliveryDirectory, "validate-work-packet.mjs");
const receiptCli = join(deliveryDirectory, "validate-receipt.mjs");

function temporaryJsonFiles(files) {
  const directory = mkdtempSync(join(tmpdir(), "space-tracker-delivery-cli-"));
  const paths = Object.fromEntries(Object.entries(files).map(([name, value]) => {
    const path = join(directory, name);
    writeFileSync(path, typeof value === "string" ? value : `${JSON.stringify(value)}\n`);
    return [name, path];
  }));
  return {
    directory,
    paths,
    cleanup: () => rmSync(directory, { recursive: true, force: true }),
  };
}

function runNode(script, args, options = {}) {
  return spawnSync(process.execPath, [script, ...args], { encoding: "utf8", ...options });
}

function parseSingleJsonLine(stdout) {
  const lines = stdout.split("\n").filter(Boolean);
  assert.equal(lines.length, 1, `expected exactly one JSON line, got ${JSON.stringify(stdout)}`);
  return JSON.parse(lines[0]);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertNoLeakage(result, rawInput, sentinels) {
  const combinedOutput = `${result.stdout}${result.stderr}`;
  for (const sentinel of sentinels) {
    assert.doesNotMatch(combinedOutput, new RegExp(escapeRegex(sentinel)));
  }
  assert.doesNotMatch(combinedOutput, new RegExp(escapeRegex(rawInput)));
  assert.doesNotMatch(combinedOutput, /(?:SyntaxError|TypeError|Error:|^\s*at\s)/m);
}

function assertFixedInputError(result, code) {
  assert.equal(result.status, 2);
  assert.equal(result.stderr, "");
  const output = parseSingleJsonLine(result.stdout);
  assert.deepEqual(output, {
    valid: false,
    errors: [{
      path: "$",
      code,
      message: code === "input_too_large"
        ? "Input file exceeds the 1 MiB limit."
        : "Input path must name a regular file.",
    }],
  });
  return output;
}

const fifoSupported = ["linux", "darwin"].includes(process.platform) && (() => {
  try {
    execFileSync("which", ["mkfifo"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const MAX_INPUT_SIZE = 1_048_576;

function packetWithIdentity() {
  const packet = clone(packetFixture);
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
  return packet;
}

function assertRejected(packet, expectedPath, expectedCode) {
  const errors = validateWorkPacket(packet);
  assert.ok(Array.isArray(errors), "validation should return an error array");
  assert.ok(errors.length > 0, "invalid packet should have at least one error");
  assert.ok(
    errors.some(({ path, code }) => path === expectedPath && code === expectedCode),
    `expected ${expectedPath} to have code ${expectedCode}`
  );
  return errors;
}

function refreshIdentity(packet) {
  packet.ticket.version = ticketVersion(packet);
  packet.dispatchId = dispatchIdFor(packet);
}

function validReceipt() {
  return clone(receiptFixture);
}

function packetForEnvironment(environment) {
  const packet = packetWithIdentity();
  packet.delivery.environment = environment;
  refreshIdentity(packet);
  return packet;
}

function receiptForPacket(packet) {
  const receipt = validReceipt();
  receipt.dispatchId = packet.dispatchId;
  receipt.attempt = packet.delivery.attempt;
  receipt.ticket.id = packet.ticket.id;
  receipt.ticket.notionUrl = packet.ticket.notionUrl;
  receipt.ticket.title = packet.ticket.title;
  receipt.ticket.version = packet.ticket.version;
  receipt.git.repository = packet.project.repository;
  receipt.git.baseCommit = packet.project.baseCommit;
  receipt.deployment.environment = packet.delivery.environment;
  receipt.smoke.environment = packet.delivery.environment;
  return receipt;
}

function previewPassedReceipt() {
  const packet = packetForEnvironment("Preview");
  const receipt = receiptForPacket(packet);
  receipt.deployment = {
    environment: "Preview",
    status: "PASS",
    url: "https://preview.example.test/deployments/333",
    commit: receipt.git.mergeCommit,
  };
  receipt.smoke = {
    environment: "Preview",
    status: "PASS",
    url: "https://preview.example.test/smoke",
    evidence: "Approved preview journey passed.",
    commit: receipt.git.mergeCommit,
  };
  return { packet, receipt };
}

function productionPassedReceipt() {
  const packet = packetForEnvironment("Production");
  const receipt = receiptForPacket(packet);
  receipt.deployment = {
    environment: "Production",
    status: "PASS",
    url: "https://production.example.test/deployments/333",
    commit: receipt.git.mergeCommit,
  };
  receipt.smoke = {
    environment: "Production",
    status: "PASS",
    url: "https://production.example.test",
    evidence: "HTTP 200 from the live service",
    commit: receipt.git.mergeCommit,
  };
  return { packet, receipt };
}

function rolledBackReceipt() {
  const { packet, receipt } = productionPassedReceipt();
  receipt.status = "Rolled back";
  receipt.rollback = {
    status: "PASS",
    failedVersion: receipt.git.mergeCommit,
    restoredVersion: "4444444444444444444444444444444444444444",
    undoPath: "git revert 3333333",
    evidence: "https://github.com/ch-leon/space-tracker/actions/runs/rollback",
  };
  receipt.smoke.commit = receipt.rollback.restoredVersion;
  return { packet, receipt };
}

function earlyTerminalReceipt(status) {
  const packet = packetWithIdentity();
  const receipt = receiptForPacket(packet);
  receipt.status = status;
  receipt.failure = { class: "delivery", summary: "Inspect the delivery evidence before retrying." };
  receipt.implementer = null;
  receipt.verifier = null;
  receipt.git.branch = null;
  receipt.git.headCommit = null;
  receipt.git.mergeCommit = null;
  receipt.git.prUrl = null;
  receipt.checks = [];
  receipt.acceptanceCriteria = [];
  return { packet, receipt };
}

function assertReceiptRejected(receipt, expectedPath, expectedCode, packet = packetWithIdentity()) {
  const errors = validateReceipt(receipt, packet);
  assert.ok(Array.isArray(errors), "validation should return an error array");
  assert.ok(
    errors.some(({ path, code }) => path === expectedPath && code === expectedCode),
    `expected ${expectedPath} to have code ${expectedCode}`
  );
  return errors;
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

test("canonical JSON sorts integer-like object keys lexically", () => {
  assert.equal(canonicalJson({ 10: "ten", 2: "two" }), '{"10":"ten","2":"two"}');
});

test("canonical JSON clearly rejects unsupported and cyclic values", () => {
  assert.throws(() => canonicalJson({ value: 1n }), /unsupported JSON value/i);

  const cyclic = {};
  cyclic.self = cyclic;
  assert.throws(() => canonicalJson(cyclic), /cyclic JSON value/i);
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
    "2aa365d361c4f504561d5015376d423f6f45328a61ba7a0c085d7d88f1ae9cc4"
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

test("authorized-user options are omitted or matched explicitly", () => {
  const packet = packetWithIdentity();
  assert.deepEqual(validateWorkPacket(packet), []);
  assert.deepEqual(validateWorkPacket(packet, {
    authorizedUserId: packet.ticket.authorizedBy,
  }), []);

  const mismatch = validateWorkPacket(packet, { authorizedUserId: "another-user" });
  assert.ok(mismatch.some(({ path, code }) =>
    path === "ticket.authorizedBy" && code === "authorized_user_mismatch"
  ));
});

test("present authorized-user options fail closed when blank or the wrong type", () => {
  const packet = packetWithIdentity();
  for (const authorizedUserId of ["", "   ", null, 42, false]) {
    assert.deepEqual(validateWorkPacket(packet, { authorizedUserId }), [{
      path: "options.authorizedUserId",
      code: "invalid_option",
      message: "authorizedUserId must be a nonblank string when supplied.",
    }]);
  }
});

test("invalid options containers return a stable diagnostic without throwing", () => {
  const packet = packetWithIdentity();
  for (const options of [null, [], new Date(), new (class Options {})()]) {
    assert.doesNotThrow(() => validateWorkPacket(packet, options));
    assert.deepEqual(validateWorkPacket(packet, options), [{
      path: "options",
      code: "invalid_type",
      message: "Options must be a plain object.",
    }]);
  }
});

test("option diagnostics remain ordered with packet diagnostics", () => {
  const packet = packetWithIdentity();
  packet.ticket.status = "Draft";
  refreshIdentity(packet);
  const errors = validateWorkPacket(packet, { authorizedUserId: " " });
  assert.deepEqual(errors.map(({ path, code }) => [path, code]), [
    ["options.authorizedUserId", "invalid_option"],
    ["ticket.status", "not_ready"],
  ]);
});

test("validation errors have exactly stable fields and are ordered by path then code", () => {
  const packet = packetWithIdentity();
  packet.ticket.status = "Draft";
  packet.project.killSwitch = true;
  packet.delivery.executor = "Claude";
  packet.delivery.attempt = packet.delivery.retryLimit + 1;
  refreshIdentity(packet);

  const errors = validateWorkPacket(packet);
  assert.ok(errors.length >= 4, "multi-error packet should expose each violation");
  for (const error of errors) {
    assert.deepEqual(Object.keys(error).sort(), ["code", "message", "path"]);
    assert.equal(typeof error.path, "string");
    assert.equal(typeof error.code, "string");
    assert.equal(typeof error.message, "string");
  }
  const sortedErrors = [...errors].sort((left, right) =>
    left.path.localeCompare(right.path) || left.code.localeCompare(right.code)
  );
  assert.deepEqual(errors, sortedErrors);
});

test("non-Ready status is rejected", () => {
  const packet = packetWithIdentity();
  packet.ticket.status = "Draft";
  refreshIdentity(packet);
  assertRejected(packet, "ticket.status", "not_ready");
});

test("kill switch on is rejected", () => {
  const packet = packetWithIdentity();
  packet.project.killSwitch = true;
  refreshIdentity(packet);
  assertRejected(packet, "project.killSwitch", "kill_switch_on");
});

test("wrong repository or missing base commit is rejected", () => {
  const wrongRepository = packetWithIdentity();
  wrongRepository.project.repository = "https://github.com/example/other-project";
  refreshIdentity(wrongRepository);
  assertRejected(wrongRepository, "project.repository", "repository_not_allowed");

  const missingBaseCommit = packetWithIdentity();
  delete missingBaseCommit.project.baseCommit;
  refreshIdentity(missingBaseCommit);
  assertRejected(missingBaseCommit, "project.baseCommit", "required");
});

test("executor other than Cursor is rejected for v1 pilot", () => {
  const packet = packetWithIdentity();
  packet.delivery.executor = "Claude";
  refreshIdentity(packet);
  assertRejected(packet, "delivery.executor", "executor_not_allowed");
});

test("attempt greater than retry limit is rejected", () => {
  const packet = packetWithIdentity();
  packet.delivery.attempt = packet.delivery.retryLimit + 1;
  refreshIdentity(packet);
  assertRejected(packet, "delivery.attempt", "retry_limit_exceeded");
});

test("attempt and retry limit must be safe integers", () => {
  const packet = packetWithIdentity();
  packet.delivery.attempt = Number.MAX_SAFE_INTEGER + 1;
  packet.delivery.retryLimit = Number.MAX_SAFE_INTEGER + 1;
  const errors = validateWorkPacket(packet);
  assert.ok(errors.some(({ path, code }) =>
    path === "delivery.attempt" && code === "invalid_integer"
  ));
  assert.ok(errors.some(({ path, code }) =>
    path === "delivery.retryLimit" && code === "invalid_integer"
  ));
});

test("the maximum safe attempt and retry limit are accepted", () => {
  const packet = packetWithIdentity();
  packet.delivery.attempt = Number.MAX_SAFE_INTEGER;
  packet.delivery.retryLimit = Number.MAX_SAFE_INTEGER;
  refreshIdentity(packet);
  assert.deepEqual(validateWorkPacket(packet), []);
});

test("missing in-scope or out-of-scope entry is rejected", () => {
  const missingInScope = packetWithIdentity();
  missingInScope.intent.inScope = [];
  refreshIdentity(missingInScope);
  assertRejected(missingInScope, "intent.inScope", "required");

  const missingOutOfScope = packetWithIdentity();
  missingOutOfScope.intent.outOfScope = [];
  refreshIdentity(missingOutOfScope);
  assertRejected(missingOutOfScope, "intent.outOfScope", "required");
});

test("sparse required arrays are rejected at their missing indexes", () => {
  const cases = [
    ["in scope", (packet) => { packet.intent.inScope = new Array(1); }, "intent.inScope[0]"],
    ["out of scope", (packet) => { packet.intent.outOfScope = new Array(1); }, "intent.outOfScope[0]"],
    ["acceptance criteria", (packet) => { packet.intent.acceptanceCriteria = new Array(1); }, "intent.acceptanceCriteria[0]"],
    ["product documents", (packet) => { packet.sources.productDocuments = new Array(1); }, "sources.productDocuments[0]"],
  ];

  for (const [name, change, expectedPath] of cases) {
    const packet = packetWithIdentity();
    change(packet);
    const errors = validateWorkPacket(packet);
    assert.ok(errors.some(({ path, code }) => path === expectedPath && code === "sparse_array"), name);
  }
});

test("required sections and records must be plain own-property data objects", () => {
  const inherited = packetWithIdentity();
  inherited.ticket = Object.create(inherited.ticket);
  assertRejected(inherited, "ticket", "invalid_type");

  const dated = packetWithIdentity();
  dated.project = Object.assign(new Date(0), dated.project);
  assertRejected(dated, "project", "invalid_type");

  const classRecord = packetWithIdentity();
  class AcceptanceCriterion {
    constructor(fields) {
      Object.assign(this, fields);
    }
  }
  classRecord.intent.acceptanceCriteria[0] = new AcceptanceCriterion(
    classRecord.intent.acceptanceCriteria[0]
  );
  assertRejected(classRecord, "intent.acceptanceCriteria[0]", "invalid_type");
});

test("malformed packets return diagnostics instead of throwing during identity checks", () => {
  const invalidId = packetWithIdentity();
  invalidId.ticket.id = { toString: 5 };
  assert.doesNotThrow(() => validateWorkPacket(invalidId));
  assertRejected(invalidId, "ticket.id", "invalid_type");

  const bigint = packetWithIdentity();
  bigint.intent.outcome = 1n;
  assert.doesNotThrow(() => validateWorkPacket(bigint));
  assertRejected(bigint, "intent.outcome", "unsupported_value");

  const cyclic = packetWithIdentity();
  const cyclicContext = {};
  cyclicContext.self = cyclicContext;
  cyclic.intent.context = cyclicContext;
  assert.doesNotThrow(() => validateWorkPacket(cyclic));
  assertRejected(cyclic, "intent.context", "cyclic_value");
});

test("uninspectable packet objects fail closed without throwing", () => {
  const { proxy, revoke } = Proxy.revocable({}, {});
  revoke();
  assert.doesNotThrow(() => validateWorkPacket(proxy));
  assert.deepEqual(validateWorkPacket(proxy), [{
    path: "",
    code: "proxy_value",
    message: "Proxy values are not supported.",
  }]);
});

test("extra array methods are rejected without executing input-owned callbacks", () => {
  const packet = packetWithIdentity();
  let callbackExecuted = false;
  Object.defineProperty(packet.intent.inScope, "map", {
    configurable: true,
    enumerable: true,
    value(mapper) {
      callbackExecuted = true;
      packet.delivery.executor = "Claude";
      return Array.prototype.map.call(this, mapper);
    },
    writable: true,
  });
  const before = JSON.stringify(packet);

  const errors = validateWorkPacket(packet);

  assert.equal(callbackExecuted, false);
  assert.equal(packet.delivery.executor, "Cursor");
  assert.equal(JSON.stringify(packet), before);
  assert.ok(errors.some(({ path, code }) =>
    path === "intent.inScope" && code === "unexpected_property"
  ));
});

test("packet diagnostics do not reflect unknown key names, symbols, or control characters", () => {
  const secret = "PACKET_DIAGNOSTIC_SECRET_5d90c1";
  const body = "PACKET_DIAGNOSTIC_NOTION_BODY_4f8ab2";
  const control = "\u0003";
  const packet = packetWithIdentity();
  packet[`unknown-${secret}-${control}`] = body;
  packet.ticket[`nested-${secret}`] = { body };
  const symbol = Symbol(`symbol-${secret}`);
  packet[symbol] = body;

  const symbolErrors = validateWorkPacket(packet);
  assert.ok(symbolErrors.some(({ path, code }) => path === "" && code === "symbol_property"));
  delete packet[symbol];
  const errors = validateWorkPacket(packet);
  const serialized = JSON.stringify(errors);
  assert.doesNotMatch(serialized, new RegExp(escapeRegex(secret)));
  assert.doesNotMatch(serialized, new RegExp(escapeRegex(body)));
  assert.doesNotMatch(serialized, /\u0003/);
  assert.ok(errors.some(({ path, code }) => path === "" && code === "unexpected_field"));
  assert.ok(errors.some(({ path, code }) => path === "ticket" && code === "unexpected_field"));
});

test("non-enumerable accessors are rejected without executing getters", () => {
  const packet = packetWithIdentity();
  let getterExecutions = 0;
  Object.defineProperty(packet.ticket, "authorizedBy", {
    configurable: true,
    enumerable: false,
    get() {
      getterExecutions += 1;
      packet.delivery.executor = "Claude";
      return "leon-notion-user-fixture";
    },
  });
  const descriptorBefore = Object.getOwnPropertyDescriptor(packet.ticket, "authorizedBy");

  const errors = validateWorkPacket(packet);

  assert.equal(getterExecutions, 0);
  assert.equal(packet.delivery.executor, "Cursor");
  assert.deepEqual(
    Object.getOwnPropertyDescriptor(packet.ticket, "authorizedBy"),
    descriptorBefore
  );
  assert.ok(errors.some(({ path, code }) =>
    path === "ticket.authorizedBy" && code === "accessor_property"
  ));
});

test("symbol properties and custom array prototypes are rejected", () => {
  const symbolPacket = packetWithIdentity();
  symbolPacket.project[Symbol("hidden")] = "unexpected";
  assertRejected(symbolPacket, "project", "symbol_property");

  const customArrayPacket = packetWithIdentity();
  const customPrototype = Object.create(Array.prototype);
  customPrototype.map = () => {
    throw new Error("custom array method must not execute");
  };
  Object.setPrototypeOf(customArrayPacket.intent.outOfScope, customPrototype);
  assert.doesNotThrow(() => validateWorkPacket(customArrayPacket));
  assertRejected(customArrayPacket, "intent.outOfScope", "invalid_type");
});

test("null-prototype records and shared noncyclic references remain valid", () => {
  const packet = packetWithIdentity();
  packet.project = Object.assign(Object.create(null), packet.project);
  packet.intent.acceptanceCriteria[0] = Object.assign(
    Object.create(null),
    packet.intent.acceptanceCriteria[0]
  );
  packet.sources.productDocuments[0] = Object.assign(
    Object.create(null),
    packet.sources.productDocuments[0]
  );
  const sharedScope = ["One explicit shared boundary"];
  packet.intent.inScope = sharedScope;
  packet.intent.outOfScope = sharedScope;
  refreshIdentity(packet);
  const nullRootPacket = Object.assign(Object.create(null), packet);

  assert.deepEqual(validateWorkPacket(nullRootPacket), []);
});

test("missing, duplicate, or non-sequential AC IDs are rejected", () => {
  const missingId = packetWithIdentity();
  delete missingId.intent.acceptanceCriteria[0].id;
  refreshIdentity(missingId);
  assertRejected(missingId, "intent.acceptanceCriteria[0].id", "required");

  const duplicateIds = packetWithIdentity();
  duplicateIds.intent.acceptanceCriteria.push(clone(duplicateIds.intent.acceptanceCriteria[0]));
  refreshIdentity(duplicateIds);
  assertRejected(duplicateIds, "intent.acceptanceCriteria[1].id", "duplicate");

  const nonSequentialId = packetWithIdentity();
  nonSequentialId.intent.acceptanceCriteria[0].id = "AC-2";
  refreshIdentity(nonSequentialId);
  assertRejected(nonSequentialId, "intent.acceptanceCriteria[0].id", "invalid_sequence");
});

test("invalid AC method or blank expected evidence is rejected", () => {
  const invalidMethod = packetWithIdentity();
  invalidMethod.intent.acceptanceCriteria[0].method = "Unrecognized";
  refreshIdentity(invalidMethod);
  assertRejected(invalidMethod, "intent.acceptanceCriteria[0].method", "invalid_method");

  const blankEvidence = packetWithIdentity();
  blankEvidence.intent.acceptanceCriteria[0].expectedEvidence = "   ";
  refreshIdentity(blankEvidence);
  assertRejected(blankEvidence, "intent.acceptanceCriteria[0].expectedEvidence", "blank");
});

test("mismatched ticket hash is rejected", () => {
  const packet = packetWithIdentity();
  packet.ticket.version = "0000000000000000000000000000000000000000000000000000000000000000";
  packet.dispatchId = dispatchIdFor(packet);
  assertRejected(packet, "ticket.version", "version_mismatch");
});

test("mismatched dispatch ID is rejected", () => {
  const packet = packetWithIdentity();
  packet.dispatchId = "PP-1:wrong-ticket-version";
  assertRejected(packet, "dispatchId", "dispatch_id_mismatch");
});

test("a valid Local receipt returns no errors and does not mutate either input", () => {
  const receipt = validReceipt();
  const packet = packetWithIdentity();
  const receiptBefore = clone(receipt);
  const packetBefore = clone(packet);

  assert.deepEqual(validateReceipt(receipt, packet), []);
  assert.deepEqual(receipt, receiptBefore);
  assert.deepEqual(packet, packetBefore);
});

test("receipt implementer and verifier must be independent fresh runs", () => {
  const sameId = validReceipt();
  sameId.verifier.id = sameId.implementer.id;
  assertReceiptRejected(sameId, "verifier.id", "not_independent");

  const sameUrl = validReceipt();
  sameUrl.verifier.runUrl = sameUrl.implementer.runUrl;
  assertReceiptRejected(sameUrl, "verifier.runUrl", "not_independent");
});

test("Passed receipt requires each required check exactly once and passing", () => {
  const missing = validReceipt();
  missing.checks.pop();
  assertReceiptRejected(missing, "checks", "missing_required_check");

  const duplicate = validReceipt();
  duplicate.checks.push(clone(duplicate.checks[0]));
  assertReceiptRejected(duplicate, "checks[5].name", "duplicate");

  const failed = validReceipt();
  failed.checks[0].status = "FAIL";
  assertReceiptRejected(failed, "checks[0].status", "must_pass");
});

test("Passed receipt requires every packet acceptance criterion exactly once with evidence", () => {
  const missing = validReceipt();
  missing.acceptanceCriteria = [];
  assertReceiptRejected(missing, "acceptanceCriteria", "missing_acceptance_criterion");

  const extra = validReceipt();
  extra.acceptanceCriteria.push({
    id: "AC-extra",
    status: "PASS",
    evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/extra",
    evidence: "Extra evidence",
  });
  assertReceiptRejected(extra, "acceptanceCriteria[1].id", "unexpected_acceptance_criterion");

  const duplicate = validReceipt();
  duplicate.acceptanceCriteria.push(clone(duplicate.acceptanceCriteria[0]));
  assertReceiptRejected(duplicate, "acceptanceCriteria[1].id", "duplicate");

  const failed = validReceipt();
  failed.acceptanceCriteria[0].status = "FAIL";
  assertReceiptRejected(failed, "acceptanceCriteria[0].status", "must_pass");
});

test("Preview Passed receipt requires a deployment URL and exact merge commit", () => {
  const packet = packetWithIdentity();
  packet.delivery.environment = "Preview";
  refreshIdentity(packet);
  const receipt = validReceipt();
  receipt.deployment = {
    environment: "Preview",
    status: "PASS",
    url: "ftp://preview.example.test",
    commit: "4444444444444444444444444444444444444444",
  };
  receipt.smoke = {
    environment: "Preview",
    status: "not-required",
    url: null,
    evidence: null,
  };
  assertReceiptRejected(receipt, "deployment.url", "invalid_url", packet);
  assertReceiptRejected(receipt, "deployment.commit", "merge_commit_mismatch", packet);
});

test("Production Passed receipt requires live smoke evidence for the deployed commit", () => {
  const packet = packetWithIdentity();
  packet.delivery.environment = "Production";
  refreshIdentity(packet);
  const receipt = validReceipt();
  receipt.deployment = {
    environment: "Production",
    status: "PASS",
    url: "https://production.example.test/deployments/333",
    commit: receipt.git.mergeCommit,
  };
  receipt.smoke = {
    environment: "Production",
    status: "PASS",
    url: "https://production.example.test",
    evidence: " ",
    commit: "4444444444444444444444444444444444444444",
  };
  assertReceiptRejected(receipt, "smoke.evidence", "blank", packet);
  assertReceiptRejected(receipt, "smoke.commit", "deployment_commit_mismatch", packet);
});

test("Rolled back receipt requires distinct versions, evidence, and passing restoration smoke", () => {
  const packet = packetWithIdentity();
  packet.delivery.environment = "Production";
  refreshIdentity(packet);
  const receipt = validReceipt();
  receipt.status = "Rolled back";
  receipt.deployment = {
    environment: "Production",
    status: "PASS",
    url: "https://production.example.test/deployments/333",
    commit: receipt.git.mergeCommit,
  };
  receipt.rollback = {
    status: "PASS",
    failedVersion: receipt.git.mergeCommit,
    restoredVersion: receipt.git.mergeCommit,
    undoPath: "git revert 3333333",
    evidence: "https://github.com/ch-leon/space-tracker/actions/runs/rollback",
  };
  receipt.smoke = {
    environment: "Production",
    status: "FAIL",
    url: "https://production.example.test",
    evidence: "Smoke failed",
    commit: receipt.git.mergeCommit,
  };
  assertReceiptRejected(receipt, "rollback.restoredVersion", "must_differ");
  assertReceiptRejected(receipt, "smoke.status", "must_pass");
  receipt.rollback.failedVersion = " ";
  assertReceiptRejected(receipt, "rollback.failedVersion", "blank", packet);
});

test("Failed and Blocked receipts require a classified actionable failure", () => {
  for (const status of ["Failed", "Blocked"]) {
    const receipt = validReceipt();
    receipt.status = status;
    receipt.failure = { class: "", summary: " " };
    assertReceiptRejected(receipt, "failure.class", "blank");
    assertReceiptRejected(receipt, "failure.summary", "blank");
  }
});

test("Failed and Blocked receipts reject malformed supplied deployment, smoke, and rollback results", () => {
  for (const status of ["Failed", "Blocked"]) {
    const receipt = validReceipt();
    receipt.status = status;
    receipt.failure = { class: "verification", summary: "Inspect the failed delivery evidence." };
    receipt.deployment = {
      environment: "Local",
      status: "FAIL",
      url: 42,
      commit: {},
    };
    receipt.smoke = {
      environment: "Local",
      status: "FAIL",
      url: {},
      evidence: 42,
      commit: [],
    };
    receipt.rollback = {
      status: "anything",
      failedVersion: {},
      restoredVersion: 42,
      undoPath: " ",
      evidence: [],
    };
    const errors = validateReceipt(receipt, packetWithIdentity());
    for (const [path, code] of [
      ["deployment.url", "invalid_type"],
      ["deployment.commit", "invalid_type"],
      ["smoke.url", "invalid_type"],
      ["smoke.evidence", "invalid_type"],
      ["smoke.commit", "invalid_type"],
      ["rollback.status", "invalid_status"],
      ["rollback.failedVersion", "invalid_type"],
      ["rollback.restoredVersion", "invalid_type"],
      ["rollback.undoPath", "blank"],
      ["rollback.evidence", "invalid_type"],
    ]) {
      assert.ok(errors.some((error) => error.path === path && error.code === code), `${status}: ${path}`);
    }
  }
});

test("receipt identity must match its approved work packet", () => {
  const changes = [
    ["ticket version", (receipt) => { receipt.ticket.version = "0".repeat(64); }, "ticket.version"],
    ["dispatch ID", (receipt) => { receipt.dispatchId = "PP-1:other"; }, "dispatchId"],
    ["attempt", (receipt) => { receipt.attempt = 2; }, "attempt"],
    ["repository", (receipt) => { receipt.git.repository = "https://github.com/example/other"; }, "git.repository"],
    ["base commit", (receipt) => { receipt.git.baseCommit = "0".repeat(40); }, "git.baseCommit"],
    ["ticket identity", (receipt) => { receipt.ticket.title = "Other ticket"; }, "ticket.title"],
  ];
  for (const [name, change, path] of changes) {
    const receipt = validReceipt();
    change(receipt);
    assertReceiptRejected(receipt, path, "packet_mismatch", undefined, name);
  }
});

test("receipt rejects malformed statuses and unknown contract versions", () => {
  const receipt = validReceipt();
  receipt.status = "Complete";
  receipt.contractVersion = 2;
  assertReceiptRejected(receipt, "contractVersion", "unsupported_contract_version");
  assertReceiptRejected(receipt, "status", "unsupported_status");
});

test("receipt timestamps must be strict ISO dates in chronological order", () => {
  const malformed = validReceipt();
  malformed.startedAt = "2026-09-05";
  assertReceiptRejected(malformed, "startedAt", "invalid_timestamp");

  const reversed = validReceipt();
  reversed.finishedAt = "2026-09-05T00:30:00.000Z";
  assertReceiptRejected(reversed, "finishedAt", "before_started_at");
});

test("malformed direct JavaScript receipt inputs fail closed without executing accessors", () => {
  const receipt = validReceipt();
  let getterExecutions = 0;
  Object.defineProperty(receipt.implementer, "id", {
    configurable: true,
    enumerable: true,
    get() {
      getterExecutions += 1;
      throw new Error("receipt accessor must not run");
    },
  });
  assert.doesNotThrow(() => validateReceipt(receipt, packetWithIdentity()));
  assert.equal(getterExecutions, 0);
  assertReceiptRejected(receipt, "implementer.id", "accessor_property");
});

test("receipt diagnostics do not reflect unknown key names, symbols, or control characters", () => {
  const secret = "RECEIPT_DIAGNOSTIC_SECRET_8a21ef";
  const body = "RECEIPT_DIAGNOSTIC_NOTION_BODY_7bc4d0";
  const control = "\u0004";
  const receipt = validReceipt();
  receipt[`unknown-${secret}-${control}`] = body;
  receipt.ticket[`nested-${secret}`] = { body };
  const symbol = Symbol(`symbol-${secret}`);
  receipt[symbol] = body;

  const symbolErrors = validateReceipt(receipt, packetWithIdentity());
  assert.ok(symbolErrors.some(({ path, code }) => path === "" && code === "symbol_property"));
  delete receipt[symbol];
  const errors = validateReceipt(receipt, packetWithIdentity());
  const serialized = JSON.stringify(errors);
  assert.doesNotMatch(serialized, new RegExp(escapeRegex(secret)));
  assert.doesNotMatch(serialized, new RegExp(escapeRegex(body)));
  assert.doesNotMatch(serialized, /\u0004/);
  assert.ok(errors.some(({ path, code }) => path === "" && code === "unexpected_field"));
  assert.ok(errors.some(({ path, code }) => path === "ticket" && code === "unexpected_field"));
});

test("receipt multi-error diagnostics are exact stable records ordered by path then code", () => {
  const receipt = validReceipt();
  receipt.contractVersion = 2;
  receipt.status = "Complete";
  assert.deepEqual(validateReceipt(receipt, packetWithIdentity()), [
    {
      path: "contractVersion",
      code: "unsupported_contract_version",
      message: "Only contract version 1 is supported.",
    },
    {
      path: "status",
      code: "unsupported_status",
      message: "Status must be Passed, Rolled back, Failed, or Blocked.",
    },
  ]);
});

test("Passed receipts cannot claim a rollback and Preview smoke claims must be verified", () => {
  const localPacket = packetWithIdentity();
  const local = receiptForPacket(localPacket);
  assert.deepEqual(validateReceipt(local, localPacket), []);
  local.rollback.status = "FAIL";
  assertReceiptRejected(local, "rollback.status", "must_be_not_required", localPacket);

  const completedRollback = receiptForPacket(localPacket);
  completedRollback.rollback.status = "PASS";
  completedRollback.rollback.failedVersion = completedRollback.git.mergeCommit;
  completedRollback.rollback.restoredVersion = "4444444444444444444444444444444444444444";
  completedRollback.rollback.evidence = "rollback evidence";
  assertReceiptRejected(completedRollback, "rollback.status", "must_be_not_required", localPacket);

  const failedPreview = previewPassedReceipt();
  assert.deepEqual(validateReceipt(failedPreview.receipt, failedPreview.packet), []);
  failedPreview.receipt.smoke = {
    environment: "Preview",
    status: "FAIL",
    url: "https://preview.example.test",
    evidence: "Smoke failed",
    commit: failedPreview.receipt.deployment.commit,
  };
  assertReceiptRejected(failedPreview.receipt, "smoke.status", "must_pass", failedPreview.packet);

  const mismatchedPreview = previewPassedReceipt();
  mismatchedPreview.receipt.smoke = {
    environment: "Preview",
    status: "PASS",
    url: "https://preview.example.test",
    evidence: "HTTP 200 from preview",
    commit: "4444444444444444444444444444444444444444",
  };
  assertReceiptRejected(mismatchedPreview.receipt, "smoke.commit", "deployment_commit_mismatch", mismatchedPreview.packet);
});

test("Rolled back receipts correlate deployment and failed versions to the merged commit", () => {
  const baseline = rolledBackReceipt();
  assert.deepEqual(validateReceipt(baseline.receipt, baseline.packet), []);
  baseline.receipt.git.mergeCommit = "5555555555555555555555555555555555555555";
  assertReceiptRejected(baseline.receipt, "deployment.commit", "merge_commit_mismatch", baseline.packet);

  const missingChecks = rolledBackReceipt();
  missingChecks.receipt.checks = [];
  assertReceiptRejected(missingChecks.receipt, "checks", "missing_required_check", missingChecks.packet);
});

test("actor IDs and normalized run URLs preserve independent verification", () => {
  const padded = receiptForPacket(packetWithIdentity());
  padded.implementer.id = " cursor-implementer-fixture ";
  assertReceiptRejected(padded, "implementer.id", "not_trimmed");

  const equivalentUrl = receiptForPacket(packetWithIdentity());
  equivalentUrl.verifier.runUrl = "HTTPS://CURSOR.COM:443/runs/cursor-implementer-fixture#ignored";
  assertReceiptRejected(equivalentUrl, "verifier.runUrl", "not_independent");
});

test("receipt actors use the packet executor and v1 verifier provider", () => {
  const implementerMismatch = receiptForPacket(packetWithIdentity());
  implementerMismatch.implementer.provider = "Claude";
  assertReceiptRejected(implementerMismatch, "implementer.provider", "provider_mismatch");

  const verifierMismatch = receiptForPacket(packetWithIdentity());
  verifierMismatch.verifier.provider = "Claude";
  assertReceiptRejected(verifierMismatch, "verifier.provider", "provider_mismatch");
});

test("receipt validation rejects proxies without invoking proxy traps", () => {
  const receipt = receiptForPacket(packetWithIdentity());
  let traps = 0;
  receipt.deployment = new Proxy(receipt.deployment, {
    get() { traps += 1; throw new Error("get trap must not run"); },
    getOwnPropertyDescriptor() { traps += 1; throw new Error("descriptor trap must not run"); },
    ownKeys() { traps += 1; throw new Error("ownKeys trap must not run"); },
  });
  const errors = validateReceipt(receipt, packetWithIdentity());
  assert.equal(traps, 0);
  assert.ok(errors.some(({ path, code }) => path === "deployment" && code === "proxy_value"));
});

test("early Failed and Blocked receipts retain packet identity but allow absent artifacts", () => {
  for (const status of ["Failed", "Blocked"]) {
    const baseline = earlyTerminalReceipt(status);
    assert.deepEqual(validateReceipt(baseline.receipt, baseline.packet), [], status);
    baseline.receipt.dispatchId = "PP-1:unapproved";
    assertReceiptRejected(baseline.receipt, "dispatchId", "packet_mismatch", baseline.packet);
  }
});

test("date-normalized but impossible timestamps are rejected", () => {
  const receipt = receiptForPacket(packetWithIdentity());
  receipt.startedAt = "2026-02-30T01:00:00.000Z";
  assertReceiptRejected(receipt, "startedAt", "invalid_timestamp");
});

test("Local, Preview, Production, Rolled back, Failed, and Blocked receipt baselines validate", () => {
  const localPacket = packetWithIdentity();
  assert.deepEqual(validateReceipt(receiptForPacket(localPacket), localPacket), []);

  const preview = previewPassedReceipt();
  assert.deepEqual(validateReceipt(preview.receipt, preview.packet), []);

  const production = productionPassedReceipt();
  assert.deepEqual(validateReceipt(production.receipt, production.packet), []);

  const rolledBack = rolledBackReceipt();
  assert.deepEqual(validateReceipt(rolledBack.receipt, rolledBack.packet), []);

  for (const status of ["Failed", "Blocked"]) {
    const terminal = earlyTerminalReceipt(status);
    assert.deepEqual(validateReceipt(terminal.receipt, terminal.packet), [], status);
  }
});

test("work-packet CLI emits one compact valid JSON line without mutating input", () => {
  const files = temporaryJsonFiles({ "packet.json": packetFixture });
  try {
    const before = readFileSync(files.paths["packet.json"], "utf8");
    const result = runNode(workPacketCli, [files.paths["packet.json"]]);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.deepEqual(parseSingleJsonLine(result.stdout), { valid: true });
    assert.equal(readFileSync(files.paths["packet.json"], "utf8"), before);
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI returns stable contract errors with exit 1", () => {
  const packet = clone(packetFixture);
  packet.ticket.status = "Draft";
  const files = temporaryJsonFiles({ "packet.json": packet });
  try {
    const result = runNode(workPacketCli, [files.paths["packet.json"]]);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "");
    const output = parseSingleJsonLine(result.stdout);
    assert.equal(output.valid, false);
    assert.deepEqual(output.errors, [{
      path: "ticket.status",
      code: "not_ready",
      message: "Ticket status must be Ready.",
    }]);
    assert.equal(result.stdout, `${JSON.stringify(output)}\n`);
    assert.doesNotMatch(result.stdout, /Observable outcome/);
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI reports malformed and unreadable inputs as compact exit-2 errors", () => {
  const malformedSentinel = "PACKET_MALFORMED_JSON_SECRET_2f85c2";
  const malformedInput = `{\"secret\":\"${malformedSentinel}`;
  const malformed = temporaryJsonFiles({ "malformed.json": malformedInput });
  const missingPath = join(malformed.directory, "missing.json");
  try {
    const malformedResult = runNode(workPacketCli, [malformed.paths["malformed.json"]]);
    assert.equal(malformedResult.status, 2);
    assert.equal(malformedResult.stderr, "");
    const malformedOutput = parseSingleJsonLine(malformedResult.stdout);
    assert.equal(malformedOutput.valid, false);
    assert.equal(malformedOutput.errors[0].code, "invalid_json");
    assertNoLeakage(malformedResult, malformedInput, [malformedSentinel]);

    const missingResult = runNode(workPacketCli, [missingPath]);
    assert.equal(missingResult.status, 2);
    assert.equal(missingResult.stderr, "");
    const missingOutput = parseSingleJsonLine(missingResult.stdout);
    assert.equal(missingOutput.valid, false);
    assert.equal(missingOutput.errors[0].code, "input_unreadable");
    assert.doesNotMatch(missingResult.stdout, /ENOENT|at /);
  } finally {
    malformed.cleanup();
  }
});

test("work-packet CLI rejects invalid arguments with concise usage on stderr", () => {
  for (const args of [[], ["--unknown"], ["one.json", "two.json"]]) {
    const result = runNode(workPacketCli, args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "Usage: node scripts/delivery/validate-work-packet.mjs WORK_PACKET_JSON\n");
    assert.doesNotMatch(result.stderr, /prompt|stdin/i);
  }
});

test("work-packet CLI rejects directories and oversized files before reading", () => {
  const files = temporaryJsonFiles({ "packet.json": packetFixture });
  const directoryPath = join(files.directory, "packet-directory");
  const oversizedPath = join(files.directory, "packet-oversized.json");
  try {
    mkdirSync(directoryPath);
    writeFileSync(oversizedPath, Buffer.alloc(MAX_INPUT_SIZE + 1, "x"));

    assertFixedInputError(runNode(workPacketCli, [directoryPath]), "input_not_regular");
    assertFixedInputError(runNode(workPacketCli, [oversizedPath]), "input_too_large");
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI follows symlinks to regular files", () => {
  const files = temporaryJsonFiles({ "packet.json": packetFixture });
  const linkPath = join(files.directory, "packet-link.json");
  try {
    symlinkSync(files.paths["packet.json"], linkPath);
    const result = runNode(workPacketCli, [linkPath]);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.deepEqual(parseSingleJsonLine(result.stdout), { valid: true });
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI accepts a -- terminator before a dash-prefixed path", () => {
  const files = temporaryJsonFiles({ "-packet.json": packetFixture });
  try {
    const withoutTerminator = runNode(workPacketCli, ["-packet.json"], { cwd: files.directory });
    assert.equal(withoutTerminator.status, 2);
    assert.equal(withoutTerminator.stdout, "");

    const withTerminator = runNode(workPacketCli, ["--", "-packet.json"], { cwd: files.directory });
    assert.equal(withTerminator.status, 0);
    assert.equal(withTerminator.stderr, "");
    assert.deepEqual(parseSingleJsonLine(withTerminator.stdout), { valid: true });
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI rejects a FIFO without blocking", { skip: !fifoSupported }, () => {
  const files = temporaryJsonFiles({ "packet.json": packetFixture });
  const fifoPath = join(files.directory, "packet.fifo");
  try {
    execFileSync("mkfifo", [fifoPath]);
    const result = runNode(workPacketCli, [fifoPath], { timeout: 1000 });
    assert.equal(result.error, undefined);
    assertFixedInputError(result, "input_not_regular");
  } finally {
    files.cleanup();
  }
});

test("work-packet CLI contract errors never echo secrets or full Notion page bodies", () => {
  const secret = "PACKET_CONTRACT_SECRET_91e7d3";
  const notionBody = "PACKET_NOTION_BODY_7ab42e_full_page_contents_must_not_echo";
  const control = "\u0001";
  const packet = clone(packetFixture);
  packet.ticket.status = "Draft";
  packet.intent.context = `${packet.intent.context} ${secret}`;
  packet[`leakage-${secret}-${control}`] = { body: notionBody };
  const files = temporaryJsonFiles({ "packet.json": packet });
  try {
    const rawInput = readFileSync(files.paths["packet.json"], "utf8");
    const result = runNode(workPacketCli, [files.paths["packet.json"]]);
    assert.equal(result.status, 1);
    const output = parseSingleJsonLine(result.stdout);
    assert.equal(output.valid, false);
    assert.ok(output.errors.some(({ path, code }) => path === "ticket.status" && code === "not_ready"));
    assert.ok(output.errors.some(({ path, code }) => path === "" && code === "unexpected_field"));
    assert.equal(result.stdout, `${JSON.stringify(output)}\n`);
    assertNoLeakage(result, rawInput, [secret, notionBody]);
  } finally {
    files.cleanup();
  }
});

test("receipt CLI emits one compact valid JSON line without mutating inputs", () => {
  const files = temporaryJsonFiles({
    "receipt.json": earlyTerminalReceipt("Blocked").receipt,
    "packet.json": packetFixture,
  });
  try {
    const receiptBefore = readFileSync(files.paths["receipt.json"], "utf8");
    const packetBefore = readFileSync(files.paths["packet.json"], "utf8");
    const result = runNode(receiptCli, [
      "--receipt", files.paths["receipt.json"],
      "--packet", files.paths["packet.json"],
    ]);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.deepEqual(parseSingleJsonLine(result.stdout), { valid: true });
    assert.equal(readFileSync(files.paths["receipt.json"], "utf8"), receiptBefore);
    assert.equal(readFileSync(files.paths["packet.json"], "utf8"), packetBefore);
  } finally {
    files.cleanup();
  }
});

test("receipt CLI returns stable contract errors with exit 1", () => {
  const receipt = clone(receiptFixture);
  receipt.status = "Complete";
  const files = temporaryJsonFiles({
    "receipt.json": receipt,
    "packet.json": packetFixture,
  });
  try {
    const result = runNode(receiptCli, [
      "--receipt", files.paths["receipt.json"],
      "--packet", files.paths["packet.json"],
    ]);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "");
    const output = parseSingleJsonLine(result.stdout);
    assert.equal(output.valid, false);
    assert.deepEqual(output.errors, [{
      path: "status",
      code: "unsupported_status",
      message: "Status must be Passed, Rolled back, Failed, or Blocked.",
    }]);
    assert.equal(result.stdout, `${JSON.stringify(output)}\n`);
  } finally {
    files.cleanup();
  }
});

test("receipt CLI reports malformed and unreadable inputs as compact exit-2 errors", () => {
  const malformedSentinel = "RECEIPT_MALFORMED_JSON_SECRET_4c71e8";
  const malformedInput = `{\"secret\":\"${malformedSentinel}`;
  const files = temporaryJsonFiles({
    "receipt.json": malformedInput,
    "packet.json": packetFixture,
  });
  try {
    const malformedResult = runNode(receiptCli, [
      "--receipt", files.paths["receipt.json"],
      "--packet", files.paths["packet.json"],
    ]);
    assert.equal(malformedResult.status, 2);
    assert.equal(malformedResult.stderr, "");
    const malformedOutput = parseSingleJsonLine(malformedResult.stdout);
    assert.equal(malformedOutput.valid, false);
    assert.equal(malformedOutput.errors[0].code, "invalid_json");
    assertNoLeakage(malformedResult, malformedInput, [malformedSentinel]);

    const missingResult = runNode(receiptCli, [
      "--receipt", join(files.directory, "missing-receipt.json"),
      "--packet", files.paths["packet.json"],
    ]);
    assert.equal(missingResult.status, 2);
    assert.equal(missingResult.stderr, "");
    const missingOutput = parseSingleJsonLine(missingResult.stdout);
    assert.equal(missingOutput.valid, false);
    assert.equal(missingOutput.errors[0].code, "input_unreadable");
  } finally {
    files.cleanup();
  }
});

test("receipt CLI contract errors never echo secrets or full Notion page bodies", () => {
  const secret = "RECEIPT_CONTRACT_SECRET_63bf1a";
  const notionBody = "RECEIPT_NOTION_BODY_80c9d4_full_page_contents_must_not_echo";
  const control = "\u0002";
  const receipt = clone(receiptFixture);
  receipt.status = "Complete";
  receipt.runId = secret;
  receipt[`leakage-${secret}-${control}`] = { body: notionBody };
  const files = temporaryJsonFiles({
    "receipt.json": receipt,
    "packet.json": packetFixture,
  });
  try {
    const rawInput = readFileSync(files.paths["receipt.json"], "utf8");
    const result = runNode(receiptCli, [
      "--receipt", files.paths["receipt.json"],
      "--packet", files.paths["packet.json"],
    ]);
    assert.equal(result.status, 1);
    const output = parseSingleJsonLine(result.stdout);
    assert.equal(output.valid, false);
    assert.ok(output.errors.some(({ path, code }) => path === "status" && code === "unsupported_status"));
    assert.ok(output.errors.some(({ path, code }) => path === "" && code === "unexpected_field"));
    assert.equal(result.stdout, `${JSON.stringify(output)}\n`);
    assertNoLeakage(result, rawInput, [secret, notionBody]);
  } finally {
    files.cleanup();
  }
});

test("receipt CLI rejects directories and oversized files before reading", () => {
  const files = temporaryJsonFiles({
    "receipt.json": receiptFixture,
    "packet.json": packetFixture,
  });
  const directoryPath = join(files.directory, "receipt-directory");
  const oversizedPath = join(files.directory, "receipt-oversized.json");
  try {
    mkdirSync(directoryPath);
    writeFileSync(oversizedPath, Buffer.alloc(MAX_INPUT_SIZE + 1, "x"));

    assertFixedInputError(runNode(receiptCli, [
      "--receipt", directoryPath,
      "--packet", files.paths["packet.json"],
    ]), "input_not_regular");
    assertFixedInputError(runNode(receiptCli, [
      "--receipt", oversizedPath,
      "--packet", files.paths["packet.json"],
    ]), "input_too_large");
  } finally {
    files.cleanup();
  }
});

test("receipt CLI follows symlinks to regular files", () => {
  const files = temporaryJsonFiles({
    "receipt.json": earlyTerminalReceipt("Blocked").receipt,
    "packet.json": packetFixture,
  });
  const receiptLinkPath = join(files.directory, "receipt-link.json");
  const packetLinkPath = join(files.directory, "packet-link.json");
  try {
    symlinkSync(files.paths["receipt.json"], receiptLinkPath);
    symlinkSync(files.paths["packet.json"], packetLinkPath);
    const result = runNode(receiptCli, [
      "--receipt", receiptLinkPath,
      "--packet", packetLinkPath,
    ]);
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.deepEqual(parseSingleJsonLine(result.stdout), { valid: true });
  } finally {
    files.cleanup();
  }
});

test("receipt CLI consumes dash-prefixed flag values and rejects equals-form flags", () => {
  const files = temporaryJsonFiles({
    "-receipt.json": earlyTerminalReceipt("Blocked").receipt,
    "-packet.json": packetFixture,
  });
  try {
    const result = runNode(receiptCli, [
      "--receipt", "-receipt.json",
      "--packet", "-packet.json",
    ], { cwd: files.directory });
    assert.equal(result.status, 0);
    assert.equal(result.stderr, "");
    assert.deepEqual(parseSingleJsonLine(result.stdout), { valid: true });

    const equalsForm = runNode(receiptCli, [
      `--receipt=${files.paths["-receipt.json"]}`,
      "--packet", files.paths["-packet.json"],
    ]);
    assert.equal(equalsForm.status, 2);
    assert.equal(equalsForm.stdout, "");
    assert.equal(equalsForm.stderr, "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON [--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA --receipt-sha256 RECEIPT_SHA256] [--retry-context RETRY_JSON]\n");
  } finally {
    files.cleanup();
  }
});

test("receipt CLI rejects a FIFO without blocking", { skip: !fifoSupported }, () => {
  const files = temporaryJsonFiles({
    "receipt.json": receiptFixture,
    "packet.json": packetFixture,
  });
  const fifoPath = join(files.directory, "receipt.fifo");
  try {
    execFileSync("mkfifo", [fifoPath]);
    const result = runNode(receiptCli, [
      "--receipt", fifoPath,
      "--packet", files.paths["packet.json"],
    ], { timeout: 1000 });
    assert.equal(result.error, undefined);
    assertFixedInputError(result, "input_not_regular");
  } finally {
    files.cleanup();
  }
});

test("receipt CLI rejects missing, duplicate, unknown, and extra arguments with usage", () => {
  const argsCases = [
    [],
    ["--receipt"],
    ["--receipt", "receipt.json"],
    ["--receipt", "receipt.json", "--packet", "packet.json", "--packet", "other.json"],
    ["--receipt", "receipt.json", "--packet", "packet.json", "--unknown", "value"],
    ["--receipt", "receipt.json", "--packet", "packet.json", "extra.json"],
  ];
  for (const args of argsCases) {
    const result = runNode(receiptCli, args);
    assert.equal(result.status, 2, JSON.stringify(args));
    assert.equal(result.stdout, "", JSON.stringify(args));
    assert.equal(result.stderr, "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON [--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA --receipt-sha256 RECEIPT_SHA256] [--retry-context RETRY_JSON]\n");
  }
});
