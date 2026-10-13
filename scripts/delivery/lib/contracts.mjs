import { createHash } from "node:crypto";
import { types } from "node:util";
import { validateVerification } from "./verification.mjs";
import { validateCriterionEvidence, safeUrl, safeText, checkCommands } from "./evidence.mjs";
import { EXECUTABLE_PROVIDERS, EXECUTION_TARGETS, RECEIPT_PROVIDERS } from "./providers.mjs";

const CONTRACT_VERSION = 1;
const SUPPORTED_CONTRACT_VERSIONS = new Set([1, 2]);
const PILOT_REPOSITORY = "https://github.com/ch-leon/space-tracker";
const PILOT_EXECUTOR = "Cursor";
const RISKS = new Set(["Low", "Medium", "High"]);
const ENVIRONMENTS = new Set(["Local", "Preview", "Production"]);
const ACCEPTANCE_METHODS = new Set(["Automated", "Visual", "Live"]);
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;
const VERSION_PATTERN = /^[0-9a-f]{64}$/;

const SHAPES = {
  packet: ["contractVersion", "dispatchId", "ticket", "project", "delivery", "intent", "sources"],
  ticket: ["id", "notionUrl", "title", "status", "authorizedBy", "authorizedAt", "version"],
  project: ["name", "notionUrl", "repository", "baseBranch", "baseCommit", "killSwitch"],
  delivery: ["executor", "environment", "risk", "attempt", "retryLimit", "rollbackPolicy", "costLimit"],
  deliveryV2: ["environment", "risk", "attempt", "retryLimit", "rollbackPolicy", "costLimit"],
  intent: ["outcome", "context", "inScope", "outOfScope", "acceptanceCriteria"],
  acceptanceCriterion: ["id", "result", "method", "verification", "expectedEvidence"],
  sources: ["productDocuments", "technicalPlan", "workflowCommit"],
  productDocument: ["url", "version"],
  receipt: [
    "contractVersion", "runId", "dispatchId", "attempt", "ticket", "implementer", "verifier",
    "git", "checks", "acceptanceCriteria", "deployment", "smoke", "rollback", "failure",
    "status", "startedAt", "finishedAt", "failureFingerprint",
  ],
  receiptTicket: ["id", "notionUrl", "title", "version"],
  actor: ["id", "provider", "runUrl"],
  receiptGit: ["repository", "branch", "baseCommit", "headCommit", "mergeCommit", "prUrl"],
  check: ["name", "status", "url"],
  receiptAcceptanceCriterion: ["id", "status", "method", "expectedEvidence", "evidenceUrl", "evidence"],
  deployment: ["environment", "status", "url", "commit"],
  smoke: ["environment", "status", "url", "evidence", "commit"],
  rollback: ["status", "failedVersion", "restoredVersion", "undoPath", "evidence"],
  failure: ["class", "summary"],
  run: [
    "runId", "workItemId", "packetVersion", "requestedProvider", "actualProvider", "executionTarget", "model",
    "sessionId", "attempt", "claimedAt", "startedAt", "finishedAt", "workspace", "branch",
    "baseCommit", "headCommit", "changedFiles", "idempotencyKey", "summary",
  ],
};

// Contract v2 reuses every v1 shape except the packet's provider field and the
// receipt's added Delivery Run record.
SHAPES.packetV2 = SHAPES.packet;
SHAPES.receiptV2 = [...SHAPES.receipt, "run"];

const SHAPE_CHILDREN = {
  packet: { ticket: "ticket", project: "project", delivery: "delivery", intent: "intent", sources: "sources" },
  packetV2: { ticket: "ticket", project: "project", delivery: "deliveryV2", intent: "intent", sources: "sources" },
  intent: { acceptanceCriteria: "acceptanceCriterion" },
  sources: { productDocuments: "productDocument" },
  receipt: {
    ticket: "receiptTicket",
    implementer: "actor",
    verifier: "actor",
    git: "receiptGit",
    deployment: "deployment",
    smoke: "smoke",
    rollback: "rollback",
    failure: "failure",
  },
};
SHAPE_CHILDREN.receiptV2 = { ...SHAPE_CHILDREN.receipt, run: "run" };

const SHAPE_ITEMS = {
  intent: { acceptanceCriteria: "acceptanceCriterion" },
  sources: { productDocuments: "productDocument" },
  receipt: {
    checks: "check",
    acceptanceCriteria: "receiptAcceptanceCriterion",
  },
};
SHAPE_ITEMS.receiptV2 = SHAPE_ITEMS.receipt;

const RECEIPT_STATUSES = new Set(["Passed", "Rolled back", "Failed", "Blocked"]);
const RESULT_STATUSES = new Set(["PASS", "FAIL", "BLOCKED", "NOT_RUN"]);
const REQUIRED_CHECKS = new Set(["delivery:check", "typecheck", "lint", "test", "build"]);

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isPlainDataObject = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  if (types.isProxy(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const isOrdinaryArray = (value) =>
  Array.isArray(value) && !types.isProxy(value) && Object.getPrototypeOf(value) === Array.prototype;
const isNonBlankString = (value) => typeof value === "string" && value.trim().length > 0;

// Reads the declared contract version without executing accessors, so shape
// selection is safe before the value has been fully inspected.
function peekContractVersion(value) {
  // Guard proxies before any trap-triggering check so revoked proxies still
  // reach the shared inspector and report `proxy_value`.
  if (value === null || typeof value !== "object" || types.isProxy(value)) return CONTRACT_VERSION;
  if (!isPlainDataObject(value)) return CONTRACT_VERSION;
  const descriptor = Object.getOwnPropertyDescriptor(value, "contractVersion");
  if (!descriptor || !hasOwn(descriptor, "value")) return CONTRACT_VERSION;
  return descriptor.value === 2 ? 2 : CONTRACT_VERSION;
}

function arrayIndexFromKey(key) {
  if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)) return null;
  const index = Number(key);
  return Number.isSafeInteger(index) && index < 2 ** 32 - 1 ? index : null;
}

function canonicalValue(value, path, ancestors) {
  if (value === null) return "null";

  switch (typeof value) {
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "number":
      if (!Number.isFinite(value)) {
        throw new TypeError(`Unsupported JSON value at ${path}: number must be finite.`);
      }
      return JSON.stringify(value);
    case "undefined":
    case "bigint":
    case "function":
    case "symbol":
      throw new TypeError(`Unsupported JSON value at ${path}: ${typeof value}.`);
    default:
      break;
  }

  if (ancestors.has(value)) {
    throw new TypeError(`Cyclic JSON value at ${path}.`);
  }
  ancestors.add(value);

  try {
    if (Array.isArray(value)) {
      if (!isOrdinaryArray(value)) {
        throw new TypeError(`Unsupported JSON value at ${path}: expected an ordinary array.`);
      }
      const descriptors = Object.getOwnPropertyDescriptors(value);
      const indexes = [];
      for (const key of Reflect.ownKeys(value)) {
        if (typeof key === "symbol") {
          throw new TypeError(`Unsupported JSON value at ${path}: symbol property.`);
        }
        if (key === "length") continue;
        const index = arrayIndexFromKey(key);
        if (index === null || index >= value.length) {
          throw new TypeError(`Unsupported JSON value at ${path}.${key}: unexpected array property.`);
        }
        const descriptor = descriptors[key];
        if (!hasOwn(descriptor, "value")) {
          throw new TypeError(`Unsupported JSON value at ${path}[${index}]: accessor property.`);
        }
        if (!descriptor.enumerable) {
          throw new TypeError(`Unsupported JSON value at ${path}[${index}]: non-enumerable entry.`);
        }
        indexes.push(index);
      }
      indexes.sort((left, right) => left - right);
      const missingIndex = indexes.findIndex((index, expected) => index !== expected);
      if (missingIndex !== -1 || indexes.length !== value.length) {
        const expected = missingIndex === -1 ? indexes.length : missingIndex;
        throw new TypeError(`Unsupported JSON value at ${path}[${expected}]: sparse array entry.`);
      }
      const entries = [];
      for (const index of indexes) {
        const descriptor = descriptors[index];
        entries.push(canonicalValue(descriptor.value, `${path}[${index}]`, ancestors));
      }
      return `[${entries.join(",")}]`;
    }

    if (!isPlainDataObject(value)) {
      throw new TypeError(`Unsupported JSON value at ${path}: expected a plain object.`);
    }

    const descriptors = Object.getOwnPropertyDescriptors(value);
    const keys = Reflect.ownKeys(value);
    if (keys.some((key) => typeof key === "symbol")) {
      throw new TypeError(`Unsupported JSON value at ${path}: symbol property.`);
    }
    const entries = keys.sort().flatMap((key) => {
      const descriptor = descriptors[key];
      if (!hasOwn(descriptor, "value")) {
        throw new TypeError(`Unsupported JSON value at ${path}.${key}: accessor property.`);
      }
      if (!descriptor.enumerable) {
        throw new TypeError(`Unsupported JSON value at ${path}.${key}: non-enumerable property.`);
      }
      if (descriptor.value === undefined) return [];
      return [`${JSON.stringify(key)}:${canonicalValue(descriptor.value, `${path}.${key}`, ancestors)}`];
    });
    return `{${entries.join(",")}}`;
  } finally {
    ancestors.delete(value);
  }
}

export function canonicalJson(value) {
  return canonicalValue(value, "$", new Set());
}

function snapshotArray(value, mapper) {
  if (!Array.isArray(value)) return value;
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    result.push(mapper(descriptor?.value));
  }
  return result;
}

export function ticketSnapshot(packet) {
  const snapshot = ticketSnapshotV1(packet);
  if (peekContractVersion(packet) !== 2) return snapshot;
  // Contract v2 identity covers the approved work only. The provider that runs
  // it, its model, session, run and timing are Delivery Run facts.
  const { executor, ...delivery } = snapshot.delivery;
  return { ...snapshot, contractVersion: 2, delivery };
}

function ticketSnapshotV1(packet) {
  return {
    delivery: {
      costLimit: packet?.delivery?.costLimit,
      environment: packet?.delivery?.environment,
      executor: packet?.delivery?.executor,
      retryLimit: packet?.delivery?.retryLimit,
      risk: packet?.delivery?.risk,
      rollbackPolicy: packet?.delivery?.rollbackPolicy,
    },
    intent: {
      acceptanceCriteria: snapshotArray(
        packet?.intent?.acceptanceCriteria,
        (criterion) => ({
          expectedEvidence: criterion?.expectedEvidence,
          id: criterion?.id,
          method: criterion?.method,
          result: criterion?.result,
          verification: criterion?.verification,
        })
      ),
      context: packet?.intent?.context,
      inScope: snapshotArray(packet?.intent?.inScope, (entry) => entry),
      outcome: packet?.intent?.outcome,
      outOfScope: snapshotArray(packet?.intent?.outOfScope, (entry) => entry),
    },
    project: {
      baseBranch: packet?.project?.baseBranch,
      baseCommit: packet?.project?.baseCommit,
      notionUrl: packet?.project?.notionUrl,
      repository: packet?.project?.repository,
    },
    sources: {
      productDocuments: snapshotArray(
        packet?.sources?.productDocuments,
        (document) => ({
          url: document?.url,
          version: document?.version,
        })
      ),
      technicalPlan: packet?.sources?.technicalPlan,
      workflowCommit: packet?.sources?.workflowCommit,
    },
    ticket: {
      id: packet?.ticket?.id,
      title: packet?.ticket?.title,
    },
  };
}

export function ticketVersion(packet) {
  return createHash("sha256").update(canonicalJson(ticketSnapshot(packet))).digest("hex");
}

export function dispatchIdFor(packet) {
  return `${packet?.ticket?.id}:${packet?.ticket?.version}`;
}

function compareText(left, right) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function error(errors, path, code, message) {
  errors.push({ path, code, message });
}

function sortedErrors(errors) {
  return errors.sort((left, right) =>
    compareText(left.path, right.path) || compareText(left.code, right.code)
  );
}

export function inspectJsonValue(errors, value, path, ancestors = new Set(), shape = null, itemShape = null) {
  if (value === null || ["string", "boolean"].includes(typeof value)) return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      error(errors, path, "unsupported_value", "JSON numbers must be finite.");
    }
    return;
  }
  if (typeof value !== "object") {
    error(errors, path, "unsupported_value", `Unsupported JSON value type: ${typeof value}.`);
    return;
  }
  if (types.isProxy(value)) {
    error(errors, path, "proxy_value", "Proxy values are not supported.");
    return;
  }
  if (ancestors.has(value)) {
    error(errors, path, "cyclic_value", "Cyclic values are not supported.");
    return;
  }

  const isArray = Array.isArray(value);
  if (isArray && !isOrdinaryArray(value)) {
    error(errors, path, "invalid_type", "Expected an ordinary array.");
    return;
  }
  if (!isArray && !isPlainDataObject(value)) {
    error(errors, path, "invalid_type", "Expected a plain data object.");
    return;
  }

  ancestors.add(value);
  if (isArray) {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const indexes = [];
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key === "symbol") {
        error(errors, path, "symbol_property", "Symbol properties are not supported.");
        continue;
      }
      if (key === "length") continue;

      const index = arrayIndexFromKey(key);
      if (index === null || index >= value.length) {
        error(errors, path, "unexpected_property", "Only numeric indexes and length are allowed on arrays.");
        continue;
      }

      const descriptor = descriptors[key];
      indexes.push(index);
      const itemPath = `${path}[${index}]`;
      if (!hasOwn(descriptor, "value")) {
        error(errors, itemPath, "accessor_property", "Accessor properties are not supported.");
      } else if (!descriptor.enumerable) {
        error(errors, itemPath, "non_enumerable_property", "Array entries must be enumerable.");
      } else {
        inspectJsonValue(errors, descriptor.value, itemPath, ancestors, itemShape);
      }
    }

    indexes.sort((left, right) => left - right);
    const firstGap = indexes.findIndex((index, expected) => index !== expected);
    if (firstGap !== -1 || indexes.length !== value.length) {
      const missingIndex = firstGap === -1 ? indexes.length : firstGap;
      error(
        errors,
        `${path}[${missingIndex}]`,
        "sparse_array",
        "Array entries must be present at every index."
      );
    }
  } else {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key === "symbol") {
        error(errors, path, "symbol_property", "Symbol properties are not supported.");
        continue;
      }
      const knownField = shape && SHAPES[shape]?.includes(key);
      const fieldPath = knownField ? (path ? `${path}.${key}` : key) : path;
      const childShape = knownField ? SHAPE_CHILDREN[shape]?.[key] ?? null : null;
      const childItemShape = knownField ? SHAPE_ITEMS[shape]?.[key] ?? null : null;
      const descriptor = descriptors[key];
      if (!hasOwn(descriptor, "value")) {
        error(errors, fieldPath, "accessor_property", "Accessor properties are not supported.");
      } else if (!descriptor.enumerable) {
        error(errors, fieldPath, "non_enumerable_property", "Object fields must be enumerable.");
      } else {
        inspectJsonValue(errors, descriptor.value, fieldPath, ancestors, childShape, childItemShape);
      }
    }
  }
  ancestors.delete(value);
}

function validateOptions(errors, options) {
  if (!isPlainDataObject(options)) {
    error(errors, "options", "invalid_type", "Options must be a plain object.");
    return {};
  }

  const descriptor = Object.getOwnPropertyDescriptor(options, "authorizedUserId");
  if (!descriptor) return {};
  if (!hasOwn(descriptor, "value") || !isNonBlankString(descriptor.value)) {
    error(
      errors,
      "options.authorizedUserId",
      "invalid_option",
      "authorizedUserId must be a nonblank string when supplied."
    );
    return {};
  }
  return { authorizedUserId: descriptor.value };
}

function objectAt(errors, value, path, allowedFields, { version = CONTRACT_VERSION, overrides = {} } = {}) {
  if (!isPlainDataObject(value)) {
    error(errors, path, value === undefined ? "required" : "invalid_type", value === undefined
      ? "Value is required."
      : "Expected a plain data object.");
    return false;
  }

  for (const key of Object.keys(value)) {
    if (allowedFields.includes(key)) continue;
    const override = hasOwn(overrides, key) ? overrides[key] : null;
    if (override) error(errors, path ? `${path}.${key}` : key, override.code, override.message);
    else error(errors, path, "unexpected_field", `Field is not part of contract version ${version}.`);
  }

  return true;
}

function requiredString(errors, object, key, path) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "Value is required.");
    return false;
  }
  if (typeof object[key] !== "string") {
    error(errors, path, "invalid_type", "Expected a string.");
    return false;
  }
  if (!isNonBlankString(object[key])) {
    error(errors, path, "blank", "Value must not be blank.");
    return false;
  }
  return true;
}

function requiredBoolean(errors, object, key, path) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "Value is required.");
    return false;
  }
  if (typeof object[key] !== "boolean") {
    error(errors, path, "invalid_type", "Expected a boolean.");
    return false;
  }
  return true;
}

function requiredInteger(errors, object, key, path, minimum) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "Value is required.");
    return false;
  }
  if (!Number.isSafeInteger(object[key])) {
    error(errors, path, "invalid_integer", "Expected a safe integer.");
    return false;
  }
  if (object[key] < minimum) {
    error(errors, path, "out_of_range", `Value must be at least ${minimum}.`);
    return false;
  }
  return true;
}

function requireHttpsUrl(errors, object, key, path) {
  if (!requiredString(errors, object, key, path)) return false;

  try {
    if (new URL(object[key]).protocol !== "https:") throw new Error("unsupported protocol");
  } catch {
    error(errors, path, "invalid_url", "Expected an absolute HTTPS URL.");
    return false;
  }

  return true;
}

function requirePattern(errors, object, key, path, pattern, code, message) {
  if (!requiredString(errors, object, key, path)) return false;
  if (!pattern.test(object[key])) {
    error(errors, path, code, message);
    return false;
  }
  return true;
}

function requireNonEmptyStringArray(errors, object, key, path) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "At least one entry is required.");
    return false;
  }
  if (!Array.isArray(object[key])) {
    error(errors, path, "invalid_type", "Expected an array.");
    return false;
  }
  if (object[key].length === 0) {
    error(errors, path, "required", "At least one entry is required.");
    return false;
  }

  for (let index = 0; index < object[key].length; index += 1) {
    const entryPath = `${path}[${index}]`;
    if (!hasOwn(object[key], index)) {
      error(errors, entryPath, "sparse_array", "Array entries must be present at every index.");
      continue;
    }
    const entry = object[key][index];
    if (typeof entry !== "string") {
      error(errors, entryPath, "invalid_type", "Expected a string.");
    } else if (!isNonBlankString(entry)) {
      error(errors, entryPath, "blank", "Value must not be blank.");
    }
  }
  return true;
}

function validateTicket(errors, ticket, options) {
  if (!objectAt(errors, ticket, "ticket", SHAPES.ticket)) return;

  requiredString(errors, ticket, "id", "ticket.id");
  requireHttpsUrl(errors, ticket, "notionUrl", "ticket.notionUrl");
  requiredString(errors, ticket, "title", "ticket.title");
  if (requiredString(errors, ticket, "status", "ticket.status") && ticket.status !== "Ready") {
    error(errors, "ticket.status", "not_ready", "Ticket status must be Ready.");
  }
  if (requiredString(errors, ticket, "authorizedBy", "ticket.authorizedBy")
      && isNonBlankString(options.authorizedUserId)
      && ticket.authorizedBy !== options.authorizedUserId) {
    error(errors, "ticket.authorizedBy", "authorized_user_mismatch", "Ticket was not authorized by the expected user.");
  }
  if (requiredString(errors, ticket, "authorizedAt", "ticket.authorizedAt")) {
    const authorizedAt = ticket.authorizedAt;
    const isTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(authorizedAt)
      && !Number.isNaN(Date.parse(authorizedAt))
      && new Date(authorizedAt).toISOString() === authorizedAt;
    if (!isTimestamp) {
      error(errors, "ticket.authorizedAt", "invalid_timestamp", "Expected an ISO 8601 UTC timestamp.");
    }
  }
  requirePattern(
    errors,
    ticket,
    "version",
    "ticket.version",
    VERSION_PATTERN,
    "invalid_version",
    "Expected a 64-character lowercase SHA-256 value."
  );
}

function validateProject(errors, project) {
  if (!objectAt(errors, project, "project", SHAPES.project)) return;

  requiredString(errors, project, "name", "project.name");
  requireHttpsUrl(errors, project, "notionUrl", "project.notionUrl");
  if (requiredString(errors, project, "repository", "project.repository")
      && project.repository !== PILOT_REPOSITORY) {
    error(errors, "project.repository", "repository_not_allowed", `Repository must be ${PILOT_REPOSITORY}.`);
  }
  requiredString(errors, project, "baseBranch", "project.baseBranch");
  requirePattern(
    errors,
    project,
    "baseCommit",
    "project.baseCommit",
    COMMIT_PATTERN,
    "invalid_commit",
    "Expected a 40-character lowercase Git commit."
  );
  if (requiredBoolean(errors, project, "killSwitch", "project.killSwitch") && project.killSwitch) {
    error(errors, "project.killSwitch", "kill_switch_on", "Project kill switch must be off.");
  }
}

function validateDelivery(errors, delivery, version) {
  const isV2 = version === 2;
  const options = isV2
    ? {
      version,
      overrides: {
        executor: {
          code: "provider_in_packet",
          message: "Provider choice is Delivery Run routing metadata, not part of the immutable packet.",
        },
      },
    }
    : { version };
  if (!objectAt(errors, delivery, "delivery", isV2 ? SHAPES.deliveryV2 : SHAPES.delivery, options)) return;

  if (!isV2 && requiredString(errors, delivery, "executor", "delivery.executor")
      && delivery.executor !== PILOT_EXECUTOR) {
    error(errors, "delivery.executor", "executor_not_allowed", `Executor must be ${PILOT_EXECUTOR} for contract version 1.`);
  }
  if (requiredString(errors, delivery, "environment", "delivery.environment")
      && !ENVIRONMENTS.has(delivery.environment)) {
    error(errors, "delivery.environment", "invalid_environment", "Environment must be Local, Preview, or Production.");
  }
  if (requiredString(errors, delivery, "risk", "delivery.risk") && !RISKS.has(delivery.risk)) {
    error(errors, "delivery.risk", "invalid_risk", "Risk must be Low, Medium, or High.");
  }

  const validAttempt = requiredInteger(errors, delivery, "attempt", "delivery.attempt", 1);
  const validRetryLimit = requiredInteger(errors, delivery, "retryLimit", "delivery.retryLimit", 1);
  if (validAttempt && validRetryLimit && delivery.attempt > delivery.retryLimit) {
    error(errors, "delivery.attempt", "retry_limit_exceeded", "Attempt must not exceed the retry limit.");
  }

  requiredString(errors, delivery, "rollbackPolicy", "delivery.rollbackPolicy");
  if (!hasOwn(delivery, "costLimit") || delivery.costLimit === undefined) {
    error(errors, "delivery.costLimit", "required", "Value is required; use null when no cost limit applies.");
  } else if (delivery.costLimit !== null
      && (typeof delivery.costLimit !== "number" || !Number.isFinite(delivery.costLimit))) {
    error(errors, "delivery.costLimit", "invalid_type", "Expected null or a finite number.");
  } else if (typeof delivery.costLimit === "number" && delivery.costLimit < 0) {
    error(errors, "delivery.costLimit", "out_of_range", "Cost limit must not be negative.");
  }
}

function validateAcceptanceCriteria(errors, acceptanceCriteria) {
  const path = "intent.acceptanceCriteria";
  if (acceptanceCriteria === undefined) {
    error(errors, path, "required", "At least one acceptance criterion is required.");
    return;
  }
  if (!Array.isArray(acceptanceCriteria)) {
    error(errors, path, "invalid_type", "Expected an array.");
    return;
  }
  if (acceptanceCriteria.length === 0) {
    error(errors, path, "required", "At least one acceptance criterion is required.");
    return;
  }

  const seenIds = new Set();
  for (let index = 0; index < acceptanceCriteria.length; index += 1) {
    const criterionPath = `${path}[${index}]`;
    if (!hasOwn(acceptanceCriteria, index)) {
      error(errors, criterionPath, "sparse_array", "Array entries must be present at every index.");
      continue;
    }
    const criterion = acceptanceCriteria[index];
    if (!objectAt(errors, criterion, criterionPath, SHAPES.acceptanceCriterion)) continue;

    const hasId = requiredString(errors, criterion, "id", `${criterionPath}.id`);
    if (hasId) {
      if (seenIds.has(criterion.id)) {
        error(errors, `${criterionPath}.id`, "duplicate", "Acceptance-criterion IDs must be unique.");
      }
      seenIds.add(criterion.id);
      if (criterion.id !== `AC-${index + 1}`) {
        error(errors, `${criterionPath}.id`, "invalid_sequence", `Expected AC-${index + 1}.`);
      }
    }

    requiredString(errors, criterion, "result", `${criterionPath}.result`);
    if (requiredString(errors, criterion, "method", `${criterionPath}.method`)
        && !ACCEPTANCE_METHODS.has(criterion.method)) {
      error(errors, `${criterionPath}.method`, "invalid_method", "Method must be Automated, Visual, or Live.");
    }
    requiredString(errors, criterion, "verification", `${criterionPath}.verification`);
    requiredString(errors, criterion, "expectedEvidence", `${criterionPath}.expectedEvidence`);
  }
}

function validateIntent(errors, intent) {
  if (!objectAt(errors, intent, "intent", SHAPES.intent)) return;

  requiredString(errors, intent, "outcome", "intent.outcome");
  requiredString(errors, intent, "context", "intent.context");
  requireNonEmptyStringArray(errors, intent, "inScope", "intent.inScope");
  requireNonEmptyStringArray(errors, intent, "outOfScope", "intent.outOfScope");
  validateAcceptanceCriteria(errors, intent.acceptanceCriteria);
}

function validateSources(errors, sources) {
  if (!objectAt(errors, sources, "sources", SHAPES.sources)) return;

  const documentsPath = "sources.productDocuments";
  if (!hasOwn(sources, "productDocuments") || sources.productDocuments === undefined) {
    error(errors, documentsPath, "required", "At least one product document is required.");
  } else if (!Array.isArray(sources.productDocuments)) {
    error(errors, documentsPath, "invalid_type", "Expected an array.");
  } else if (sources.productDocuments.length === 0) {
    error(errors, documentsPath, "required", "At least one product document is required.");
  } else {
    for (let index = 0; index < sources.productDocuments.length; index += 1) {
      const documentPath = `${documentsPath}[${index}]`;
      if (!hasOwn(sources.productDocuments, index)) {
        error(errors, documentPath, "sparse_array", "Array entries must be present at every index.");
        continue;
      }
      const document = sources.productDocuments[index];
      if (!objectAt(errors, document, documentPath, SHAPES.productDocument)) continue;
      requireHttpsUrl(errors, document, "url", `${documentPath}.url`);
      requiredString(errors, document, "version", `${documentPath}.version`);
    }
  }

  requireHttpsUrl(errors, sources, "technicalPlan", "sources.technicalPlan");
  requirePattern(
    errors,
    sources,
    "workflowCommit",
    "sources.workflowCommit",
    COMMIT_PATTERN,
    "invalid_commit",
    "Expected a 40-character lowercase Git commit."
  );
}

function validateWorkPacketValue(packet, options) {
  const errors = [];
  const validatedOptions = validateOptions(errors, options);
  const optionErrorCount = errors.length;

  const version = peekContractVersion(packet);
  inspectJsonValue(errors, packet, "", new Set(), version === 2 ? "packetV2" : "packet");
  if (errors.length > optionErrorCount) {
    return sortedErrors(errors);
  }

  if (!objectAt(errors, packet, "", version === 2 ? SHAPES.packetV2 : SHAPES.packet, { version })) {
    return sortedErrors(errors);
  }

  if (!hasOwn(packet, "contractVersion") || packet.contractVersion === undefined) {
    error(errors, "contractVersion", "required", "Value is required.");
  } else if (!SUPPORTED_CONTRACT_VERSIONS.has(packet.contractVersion)) {
    error(errors, "contractVersion", "unsupported_contract_version", "Only contract versions 1 and 2 are supported.");
  }

  requiredString(errors, packet, "dispatchId", "dispatchId");
  validateTicket(errors, packet.ticket, validatedOptions);
  validateProject(errors, packet.project);
  validateDelivery(errors, packet.delivery, version);
  validateIntent(errors, packet.intent);
  validateSources(errors, packet.sources);

  if (errors.length === optionErrorCount) {
    if (packet.ticket.version !== ticketVersion(packet)) {
      error(errors, "ticket.version", "version_mismatch", "Ticket version does not match the approved packet snapshot.");
    }
    if (packet.dispatchId !== dispatchIdFor(packet)) {
      error(errors, "dispatchId", "dispatch_id_mismatch", "Dispatch ID must match the ticket ID and ticket version.");
    }
  }

  return sortedErrors(errors);
}

export function validateWorkPacket(packet, options = {}) {
  try {
    return validateWorkPacketValue(packet, options);
  } catch {
    return [{
      path: "",
      code: "invalid_structure",
      message: "Packet could not be safely inspected.",
    }];
  }
}

function requireHttpUrl(errors, object, key, path) {
  if (!requiredString(errors, object, key, path)) return false;
  try {
    const protocol = new URL(object[key]).protocol;
    if (protocol !== "http:" && protocol !== "https:") throw new Error("unsupported protocol");
  } catch {
    error(errors, path, "invalid_url", "Expected an absolute HTTP(S) URL.");
    return false;
  }
  return true;
}

function requiredNull(errors, object, key, path) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "Value is required; use null when no value applies.");
    return false;
  }
  if (object[key] !== null) {
    error(errors, path, "must_be_null", "Value must be null when not required.");
    return false;
  }
  return true;
}

function optionalNullableString(errors, object, key, path, format = null) {
  if (!hasOwn(object, key) || object[key] === undefined || object[key] === null) return false;
  if (typeof object[key] !== "string") {
    error(errors, path, "invalid_type", "Expected null or a string.");
    return false;
  }
  if (!isNonBlankString(object[key])) {
    error(errors, path, format === "url" ? "invalid_url" : "blank", format === "url"
      ? "Expected an absolute HTTP(S) URL."
      : "Value must not be blank.");
    return false;
  }
  if (format === "url") {
    try {
      const protocol = new URL(object[key]).protocol;
      if (protocol !== "http:" && protocol !== "https:") throw new Error("unsupported protocol");
    } catch {
      error(errors, path, "invalid_url", "Expected an absolute HTTP(S) URL.");
      return false;
    }
  }
  if (format === "commit" && !COMMIT_PATTERN.test(object[key])) {
    error(errors, path, "invalid_commit", "Expected a 40-character lowercase Git commit.");
    return false;
  }
  return true;
}

function validateNestedStatus(errors, object, key, path, label) {
  if (!requiredString(errors, object, key, path)) return null;
  if (object[key] !== "PASS" && object[key] !== "FAIL" && object[key] !== "not-required") {
    error(errors, path, "invalid_status", `${label} status must be PASS, FAIL, or not-required.`);
    return null;
  }
  return object[key];
}

function timestampAt(errors, object, key, path) {
  if (!requiredString(errors, object, key, path)) return null;
  const value = object[key];
  const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString() === value;
  if (!valid) {
    error(errors, path, "invalid_timestamp", "Expected an ISO 8601 UTC timestamp.");
    return null;
  }
  return Date.parse(value);
}

function validateReceiptTimestamp(errors, receipt, key) {
  return timestampAt(errors, receipt, key, key);
}

function stringArrayAt(errors, object, key, path) {
  if (!hasOwn(object, key) || object[key] === undefined) {
    error(errors, path, "required", "Value is required; use an empty array when nothing changed.");
    return;
  }
  if (!Array.isArray(object[key])) {
    error(errors, path, "invalid_type", "Expected an array.");
    return;
  }
  for (let index = 0; index < object[key].length; index += 1) {
    const entryPath = `${path}[${index}]`;
    if (!hasOwn(object[key], index)) {
      error(errors, entryPath, "sparse_array", "Array entries must be present at every index.");
      continue;
    }
    const entry = object[key][index];
    if (typeof entry !== "string") error(errors, entryPath, "invalid_type", "Expected a string.");
    else if (!isNonBlankString(entry)) error(errors, entryPath, "blank", "Value must not be blank.");
  }
}

function validateReceiptTicket(errors, ticket, packet) {
  if (!objectAt(errors, ticket, "ticket", SHAPES.receiptTicket)) return;
  const fields = ["id", "notionUrl", "title", "version"];
  for (const field of fields) {
    const valid = field === "notionUrl"
      ? requireHttpsUrl(errors, ticket, field, `ticket.${field}`)
      : requiredString(errors, ticket, field, `ticket.${field}`);
    if (valid && ticket[field] !== packet.ticket[field]) {
      error(errors, `ticket.${field}`, "packet_mismatch", "Value must match the approved work packet.");
    }
  }
}

function normalizeRunUrl(value) {
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

function validateActor(errors, actor, path, expectedProvider, allowNull, version = CONTRACT_VERSION) {
  if (allowNull && actor === null) return false;
  if (!objectAt(errors, actor, path, SHAPES.actor, { version })) return false;
  const idValid = requiredString(errors, actor, "id", `${path}.id`);
  const providerValid = requiredString(errors, actor, "provider", `${path}.provider`);
  const urlValid = requireHttpUrl(errors, actor, "runUrl", `${path}.runUrl`);
  if (idValid && actor.id !== actor.id.trim()) {
    error(errors, `${path}.id`, "not_trimmed", "Actor ID must not include leading or trailing whitespace.");
  }
  const allowed = Array.isArray(expectedProvider) ? expectedProvider : [expectedProvider];
  if (providerValid && !allowed.includes(actor.provider)) {
    error(errors, `${path}.provider`, "provider_mismatch", `Provider must be ${allowed.join(", ")}.`);
  }
  // Contract v2 records provider run identity as shareable evidence, so the run
  // URL must survive the same redaction rules as every other evidence link.
  if (version === 2 && urlValid && !safeUrl(actor.runUrl)) {
    error(errors, `${path}.runUrl`, "invalid_url", "Expected a stable safe HTTPS evidence URL.");
  }
  return idValid && providerValid && urlValid;
}

// Contract v2 Delivery Run: who ran the approved packet, with which model and
// session, in which workspace, and what changed. None of this is hashed.
function validateRun(errors, receipt, packet, allowNullArtifacts) {
  const run = receipt.run;
  if (!objectAt(errors, run, "run", SHAPES.run, { version: 2 })) return;

  if (requiredString(errors, run, "runId", "run.runId")
      && typeof receipt.runId === "string" && run.runId !== receipt.runId) {
    error(errors, "run.runId", "run_id_mismatch", "Run ID must match the receipt run ID.");
  }
  if (requiredString(errors, run, "workItemId", "run.workItemId") && run.workItemId !== packet.ticket.id) {
    error(errors, "run.workItemId", "packet_mismatch", "Work item must match the approved work packet.");
  }
  if (requirePattern(errors, run, "packetVersion", "run.packetVersion", VERSION_PATTERN, "invalid_version", "Expected a 64-character lowercase SHA-256 value.")
      && run.packetVersion !== packet.ticket.version) {
    error(errors, "run.packetVersion", "packet_mismatch", "Packet version must match the approved work packet.");
  }
  for (const key of ["requestedProvider", "actualProvider"]) {
    if (requiredString(errors, run, key, `run.${key}`) && !RECEIPT_PROVIDERS.includes(run[key])) {
      error(errors, `run.${key}`, "provider_not_allowed", `Provider must be one of ${RECEIPT_PROVIDERS.join(", ")}.`);
    }
  }
  if (requiredString(errors, run, "executionTarget", "run.executionTarget")
      && !EXECUTION_TARGETS.includes(run.executionTarget)) {
    error(errors, "run.executionTarget", "execution_target_not_allowed", `Execution target must be one of ${EXECUTION_TARGETS.join(", ")}.`);
  }
  for (const key of ["model", "sessionId", "workspace", "idempotencyKey"]) {
    requiredString(errors, run, key, `run.${key}`);
  }
  if (requiredInteger(errors, run, "attempt", "run.attempt", 1) && run.attempt !== packet.delivery.attempt) {
    error(errors, "run.attempt", "packet_mismatch", "Attempt must match the approved work packet.");
  }
  nullableArtifactString(errors, run, "branch", "run.branch", allowNullArtifacts);
  if (requirePattern(errors, run, "baseCommit", "run.baseCommit", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.")
      && run.baseCommit !== packet.project.baseCommit) {
    error(errors, "run.baseCommit", "packet_mismatch", "Base commit must match the approved work packet.");
  }
  nullableArtifactPattern(errors, run, "headCommit", "run.headCommit", allowNullArtifacts);
  stringArrayAt(errors, run, "changedFiles", "run.changedFiles");
  const claimedAt = timestampAt(errors, run, "claimedAt", "run.claimedAt");
  const startedAt = timestampAt(errors, run, "startedAt", "run.startedAt");
  const finishedAt = timestampAt(errors, run, "finishedAt", "run.finishedAt");
  if (claimedAt !== null && startedAt !== null && startedAt < claimedAt) {
    error(errors, "run.startedAt", "before_claimed_at", "Started time must not be before claimed time.");
  }
  if (startedAt !== null && finishedAt !== null && finishedAt < startedAt) {
    error(errors, "run.finishedAt", "before_started_at", "Finished time must not be before started time.");
  }
  if (!hasOwn(run, "summary") || run.summary === undefined) {
    error(errors, "run.summary", "required", "Value is required.");
  } else if (!safeText(run.summary)) {
    error(errors, "run.summary", "unsafe_text", "Expected a redacted plain-language run summary.");
  }
}

// Delivery Runs are append-only. A prior failed, cancelled or blocked run stays
// valid history; this only refuses reusing an identity for different facts.
export function validateRunAppendOnly(run, priorRuns = []) {
  const errors = [];
  try {
    inspectJsonValue(errors, run, "run");
    inspectJsonValue(errors, priorRuns, "priorRuns");
    if (errors.length) return sortedErrors(errors);
    if (!isPlainDataObject(run)) {
      error(errors, "run", "invalid_type", "Expected a plain data object.");
      return sortedErrors(errors);
    }
    if (!isOrdinaryArray(priorRuns)) {
      error(errors, "priorRuns", "invalid_type", "Expected an array.");
      return sortedErrors(errors);
    }
    const serialized = canonicalJson(run);
    for (let index = 0; index < priorRuns.length; index += 1) {
      const prior = priorRuns[index];
      if (!isPlainDataObject(prior)) {
        error(errors, `priorRuns[${index}]`, "invalid_type", "Expected a plain data object.");
        continue;
      }
      const identical = canonicalJson(prior) === serialized;
      if (prior.runId === run.runId && !identical) {
        error(errors, "run.runId", "run_id_reuse", "An existing run ID must not be reused for different run facts.");
      }
      if (prior.idempotencyKey === run.idempotencyKey && prior.runId !== run.runId) {
        error(errors, "run.idempotencyKey", "idempotency_conflict", "An existing idempotency key must not be reused for a different run.");
      }
    }
    return sortedErrors(errors);
  } catch {
    return [{ path: "run", code: "invalid_structure", message: "Run record could not be safely inspected." }];
  }
}

function nullableArtifactString(errors, object, key, path, allowNull) {
  if (allowNull && hasOwn(object, key) && object[key] === null) return false;
  return requiredString(errors, object, key, path);
}

function nullableArtifactPattern(errors, object, key, path, allowNull) {
  if (allowNull && hasOwn(object, key) && object[key] === null) return false;
  return requirePattern(errors, object, key, path, COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.");
}

function nullableArtifactUrl(errors, object, key, path, allowNull) {
  if (allowNull && hasOwn(object, key) && object[key] === null) return false;
  return requireHttpUrl(errors, object, key, path);
}

function validateReceiptGit(errors, git, packet, allowNullArtifacts) {
  if (!objectAt(errors, git, "git", SHAPES.receiptGit)) return;
  if (requiredString(errors, git, "repository", "git.repository")
      && git.repository !== packet.project.repository) {
    error(errors, "git.repository", "packet_mismatch", "Repository must match the approved work packet.");
  }
  nullableArtifactString(errors, git, "branch", "git.branch", allowNullArtifacts);
  if (requirePattern(errors, git, "baseCommit", "git.baseCommit", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.")
      && git.baseCommit !== packet.project.baseCommit) {
    error(errors, "git.baseCommit", "packet_mismatch", "Base commit must match the approved work packet.");
  }
  nullableArtifactPattern(errors, git, "headCommit", "git.headCommit", allowNullArtifacts);
  nullableArtifactPattern(errors, git, "mergeCommit", "git.mergeCommit", allowNullArtifacts);
  nullableArtifactUrl(errors, git, "prUrl", "git.prUrl", allowNullArtifacts);
}

function validateChecks(errors, checks, requirePassing, requireComplete, requiredChecks = REQUIRED_CHECKS) {
  if (!Array.isArray(checks)) {
    error(errors, "checks", "invalid_type", "Expected an array.");
    return;
  }
  const names = new Set();
  for (let index = 0; index < checks.length; index += 1) {
    const path = `checks[${index}]`;
    if (!hasOwn(checks, index)) {
      error(errors, path, "sparse_array", "Array entries must be present at every index.");
      continue;
    }
    const check = checks[index];
    if (!objectAt(errors, check, path, SHAPES.check)) continue;
    const hasName = requiredString(errors, check, "name", `${path}.name`);
    if (hasName) {
      if (names.has(check.name)) {
        error(errors, `${path}.name`, "duplicate", "Check names must be unique.");
      }
      names.add(check.name);
      if (!requiredChecks.has(check.name)) {
        error(errors, `${path}.name`, "unsupported_check", "Check is not part of the required delivery checks.");
      }
    }
    const hasStatus = requiredString(errors, check, "status", `${path}.status`);
    if (hasStatus && !RESULT_STATUSES.has(check.status)) {
      error(errors, `${path}.status`, "invalid_status", "Check status must be PASS, FAIL, BLOCKED, or NOT_RUN.");
    } else if (requirePassing && hasStatus && check.status !== "PASS") {
      error(errors, `${path}.status`, "must_pass", "Passed receipts require every check to PASS.");
    }
    requireHttpUrl(errors, check, "url", `${path}.url`);
    if (requirePassing && !safeUrl(check.url)) error(errors, `${path}.url`, "invalid_url", "Expected a stable safe HTTPS evidence URL.");
  }
  if (requireComplete) {
    for (const name of requiredChecks) {
      if (!names.has(name)) {
        error(errors, "checks", "missing_required_check", `Passed receipts require the ${name} check.`);
      }
    }
  }
}

function validateReceiptAcceptanceCriteria(errors, acceptanceCriteria, packet, requirePassing, requireComplete, receipt) {
  if (!Array.isArray(acceptanceCriteria)) {
    error(errors, "acceptanceCriteria", "invalid_type", "Expected an array.");
    return;
  }
  const approvedIds = new Set(packet.intent.acceptanceCriteria.map((criterion) => criterion.id));
  const seenIds = new Set();
  for (let index = 0; index < acceptanceCriteria.length; index += 1) {
    const path = `acceptanceCriteria[${index}]`;
    if (!hasOwn(acceptanceCriteria, index)) {
      error(errors, path, "sparse_array", "Array entries must be present at every index.");
      continue;
    }
    const criterion = acceptanceCriteria[index];
    if (!objectAt(errors, criterion, path, SHAPES.receiptAcceptanceCriterion)) continue;
    const hasId = requiredString(errors, criterion, "id", `${path}.id`);
    if (hasId) {
      if (seenIds.has(criterion.id)) {
        error(errors, `${path}.id`, "duplicate", "Acceptance-criterion IDs must be unique.");
      }
      seenIds.add(criterion.id);
      if (!approvedIds.has(criterion.id)) {
        error(errors, `${path}.id`, "unexpected_acceptance_criterion", "Acceptance criterion is not in the approved work packet.");
        error(errors, `${path}.id`, "packet_mismatch", "Value must match the approved work packet.");
      }
    }
    const hasStatus = requiredString(errors, criterion, "status", `${path}.status`);
    if (hasStatus && !["PASS", "FAIL"].includes(criterion.status)) {
      error(errors, `${path}.status`, "invalid_status", "Acceptance-criterion status must be PASS or FAIL.");
    } else if (requirePassing && hasStatus && criterion.status !== "PASS") {
      error(errors, `${path}.status`, "must_pass", "Passed receipts require every acceptance criterion to PASS.");
    }
    const approved = packet.intent.acceptanceCriteria.find((ac) => ac.id === criterion.id);
    for (const key of ["method", "expectedEvidence"]) {
      requiredString(errors, criterion, key, `${path}.${key}`);
      if (approved && criterion[key] !== approved[key]) error(errors, `${path}.${key}`, "packet_mismatch", "Value must match the approved work packet.");
    }
    validateCriterionEvidence(errors, criterion, packet, path, { receipt: true, deployedCommit: receipt.git?.mergeCommit });
  }
  if (requireComplete) {
    for (const id of approvedIds) {
      if (!seenIds.has(id)) {
        error(errors, "acceptanceCriteria", "missing_acceptance_criterion", `Passed receipts require acceptance criterion ${id}.`);
      }
    }
  }
}

function validateDeployment(errors, deployment, packet) {
  if (!objectAt(errors, deployment, "deployment", SHAPES.deployment)) return false;
  const environmentValid = requiredString(errors, deployment, "environment", "deployment.environment");
  if (environmentValid && deployment.environment !== packet.delivery.environment) {
    error(errors, "deployment.environment", "packet_mismatch", "Environment must match the approved work packet.");
  }
  const status = validateNestedStatus(errors, deployment, "status", "deployment.status", "Deployment");
  if (status === "PASS") {
    requireHttpUrl(errors, deployment, "url", "deployment.url");
    requirePattern(errors, deployment, "commit", "deployment.commit", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.");
  } else {
    optionalNullableString(errors, deployment, "url", "deployment.url", "url");
    optionalNullableString(errors, deployment, "commit", "deployment.commit", "commit");
  }
  return environmentValid && status !== null;
}

function validateSmoke(errors, smoke, packet) {
  if (!objectAt(errors, smoke, "smoke", SHAPES.smoke)) return false;
  const environmentValid = requiredString(errors, smoke, "environment", "smoke.environment");
  if (environmentValid && smoke.environment !== packet.delivery.environment) {
    error(errors, "smoke.environment", "packet_mismatch", "Environment must match the approved work packet.");
  }
  const status = validateNestedStatus(errors, smoke, "status", "smoke.status", "Smoke");
  if (status === "PASS") {
    requireHttpUrl(errors, smoke, "url", "smoke.url");
    requiredString(errors, smoke, "evidence", "smoke.evidence");
    requirePattern(errors, smoke, "commit", "smoke.commit", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.");
  } else {
    optionalNullableString(errors, smoke, "url", "smoke.url", "url");
    optionalNullableString(errors, smoke, "evidence", "smoke.evidence");
    optionalNullableString(errors, smoke, "commit", "smoke.commit", "commit");
  }
  return environmentValid && status !== null;
}

function validateRollbackEntry(errors, rollback) {
  if (!objectAt(errors, rollback, "rollback", SHAPES.rollback)) return null;
  const status = validateNestedStatus(errors, rollback, "status", "rollback.status", "Rollback");
  if (status === "PASS") {
    requirePattern(errors, rollback, "failedVersion", "rollback.failedVersion", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.");
    requirePattern(errors, rollback, "restoredVersion", "rollback.restoredVersion", COMMIT_PATTERN, "invalid_commit", "Expected a 40-character lowercase Git commit.");
    requiredString(errors, rollback, "undoPath", "rollback.undoPath");
    requiredString(errors, rollback, "evidence", "rollback.evidence");
  } else {
    optionalNullableString(errors, rollback, "failedVersion", "rollback.failedVersion", "commit");
    optionalNullableString(errors, rollback, "restoredVersion", "rollback.restoredVersion", "commit");
    optionalNullableString(errors, rollback, "undoPath", "rollback.undoPath");
    optionalNullableString(errors, rollback, "evidence", "rollback.evidence");
  }
  return status;
}

function validateLocalPassed(errors, receipt) {
  if (isPlainDataObject(receipt.deployment)) {
    if (receipt.deployment.status !== "not-required") {
      error(errors, "deployment.status", "must_be_not_required", "Local Passed receipts must not claim a deployment.");
    }
    requiredNull(errors, receipt.deployment, "url", "deployment.url");
    requiredNull(errors, receipt.deployment, "commit", "deployment.commit");
  }
  if (isPlainDataObject(receipt.smoke)) {
    if (receipt.smoke.status !== "not-required") {
      error(errors, "smoke.status", "must_be_not_required", "Local Passed receipts must not claim a smoke check.");
    }
    requiredNull(errors, receipt.smoke, "url", "smoke.url");
    requiredNull(errors, receipt.smoke, "evidence", "smoke.evidence");
    if (hasOwn(receipt.smoke, "commit") && receipt.smoke.commit !== null) {
      error(errors, "smoke.commit", "must_be_null", "Local smoke commit must be null when supplied.");
    }
  }
}

function validatePassedEnvironment(errors, receipt, packet) {
  const environment = packet.delivery.environment;
  if (isPlainDataObject(receipt.rollback) && receipt.rollback.status !== "not-required") {
    error(errors, "rollback.status", "must_be_not_required", "Passed receipts must not claim a rollback.");
  }
  if (environment === "Local") {
    validateLocalPassed(errors, receipt);
    return;
  }
  if (!isPlainDataObject(receipt.deployment) || !isPlainDataObject(receipt.git)) return;
  if (receipt.deployment.status !== "PASS") {
    error(errors, "deployment.status", "must_pass", "Preview and Production Passed receipts require a deployment PASS.");
  }
  if (typeof receipt.deployment.commit === "string" && COMMIT_PATTERN.test(receipt.deployment.commit)
      && receipt.deployment.commit !== receipt.git.mergeCommit) {
    error(errors, "deployment.commit", "merge_commit_mismatch", "Deployment commit must equal the receipt merge commit.");
  }
  if (!isPlainDataObject(receipt.smoke)) return;
  if (receipt.smoke.status !== "PASS") {
    error(errors, "smoke.status", "must_pass", "Preview and Production Passed receipts require a smoke PASS.");
  }
  if (typeof receipt.smoke.commit === "string" && COMMIT_PATTERN.test(receipt.smoke.commit)
      && receipt.smoke.commit !== receipt.deployment.commit) {
    error(errors, "smoke.commit", "deployment_commit_mismatch", "Smoke commit must equal the deployed commit.");
  }
  for (const path of ["deployment", "smoke"]) if (!safeUrl(receipt[path].url)) error(errors, `${path}.url`, "invalid_url", "Expected a stable safe HTTPS evidence URL.");
  if (!safeText(receipt.smoke.evidence)) error(errors, "smoke.evidence", "unsafe_text", "Expected redacted smoke evidence.");
}

function validateRolledBackOutcome(errors, receipt) {
  if (!isPlainDataObject(receipt.rollback)
      || !isPlainDataObject(receipt.deployment)
      || !isPlainDataObject(receipt.smoke)
      || !isPlainDataObject(receipt.git)) return;
  if (receipt.rollback.status !== "PASS") {
    error(errors, "rollback.status", "must_pass", "Rolled back receipts require rollback PASS.");
  }
  const failedValid = typeof receipt.rollback.failedVersion === "string"
    && COMMIT_PATTERN.test(receipt.rollback.failedVersion);
  const restoredValid = typeof receipt.rollback.restoredVersion === "string"
    && COMMIT_PATTERN.test(receipt.rollback.restoredVersion);
  if (failedValid && restoredValid && receipt.rollback.failedVersion === receipt.rollback.restoredVersion) {
    error(errors, "rollback.restoredVersion", "must_differ", "Restored version must differ from failed version.");
  }
  const deploymentValid = typeof receipt.deployment.commit === "string"
    && COMMIT_PATTERN.test(receipt.deployment.commit);
  const mergeValid = typeof receipt.git.mergeCommit === "string"
    && COMMIT_PATTERN.test(receipt.git.mergeCommit);
  if (deploymentValid && mergeValid && receipt.deployment.commit !== receipt.git.mergeCommit) {
    error(errors, "deployment.commit", "merge_commit_mismatch", "Deployment commit must equal the receipt merge commit.");
  }
  if (deploymentValid && failedValid && receipt.deployment.commit !== receipt.rollback.failedVersion) {
    error(errors, "deployment.commit", "failed_version_mismatch", "Deployment commit must identify the failed version.");
  }
  if (receipt.deployment.status !== "PASS") {
    error(errors, "deployment.status", "must_pass", "Rolled back receipts require the failed deployment to be identified.");
  }
  if (receipt.smoke.status !== "PASS") {
    error(errors, "smoke.status", "must_pass", "Rolled back receipts require restoration smoke PASS.");
  }
  if (typeof receipt.smoke.commit === "string" && COMMIT_PATTERN.test(receipt.smoke.commit)
      && restoredValid && receipt.smoke.commit !== receipt.rollback.restoredVersion) {
    error(errors, "smoke.commit", "restored_version_mismatch", "Smoke commit must identify the restored version.");
  }
}

function validateFailure(errors, receipt, required) {
  if (!required) {
    requiredNull(errors, receipt, "failure", "failure");
    return;
  }
  if (!objectAt(errors, receipt.failure, "failure", SHAPES.failure)) return;
  requiredString(errors, receipt.failure, "class", "failure.class");
  requiredString(errors, receipt.failure, "summary", "failure.summary");
}

function validateReceiptValue(receipt, packet, verification) {
  const errors = [];
  // Receipt shape follows the approved packet's contract version, so a v1 packet
  // keeps its exact v1 receipt errors and messages.
  const version = peekContractVersion(packet);
  inspectJsonValue(errors, receipt, "", new Set(), version === 2 ? "receiptV2" : "receipt");
  if (verification !== null) inspectJsonValue(errors, verification, "verification");
  if (errors.length > 0) return sortedErrors(errors);

  const packetErrors = validateWorkPacket(packet);
  if (packetErrors.length > 0) {
    for (const packetError of packetErrors) {
      error(errors, packetError.path ? `packet.${packetError.path}` : "packet", packetError.code, packetError.message);
    }
    return sortedErrors(errors);
  }

  if (!objectAt(errors, receipt, "", version === 2 ? SHAPES.receiptV2 : SHAPES.receipt, { version })) return sortedErrors(errors);
  if (!hasOwn(receipt, "contractVersion") || receipt.contractVersion === undefined) {
    error(errors, "contractVersion", "required", "Value is required.");
  } else if (receipt.contractVersion !== version) {
    error(errors, "contractVersion", "unsupported_contract_version", `Only contract version ${version} is supported.`);
  }
  const statusValid = requiredString(errors, receipt, "status", "status") && RECEIPT_STATUSES.has(receipt.status);
  if (hasOwn(receipt, "status") && typeof receipt.status === "string" && !RECEIPT_STATUSES.has(receipt.status)) {
    error(errors, "status", "unsupported_status", "Status must be Passed, Rolled back, Failed, or Blocked.");
  }
  const allowNullArtifacts = statusValid
    && (receipt.status === "Failed" || receipt.status === "Blocked");
  requiredString(errors, receipt, "runId", "runId");
  if (requiredString(errors, receipt, "dispatchId", "dispatchId") && receipt.dispatchId !== packet.dispatchId) {
    error(errors, "dispatchId", "packet_mismatch", "Dispatch ID must match the approved work packet.");
  }
  if (requiredInteger(errors, receipt, "attempt", "attempt", 1) && receipt.attempt !== packet.delivery.attempt) {
    error(errors, "attempt", "packet_mismatch", "Attempt must match the approved work packet.");
  }
  validateReceiptTicket(errors, receipt.ticket, packet);
  if (version === 2) validateRun(errors, receipt, packet, allowNullArtifacts);
  // v1 pins both actors to the pilot executor. v2 pins the implementer to the
  // provider the run says actually ran, and allows any executable provider to
  // verify independently.
  const implementerProvider = version === 2 ? receipt.run?.actualProvider : packet.delivery.executor;
  const verifierProvider = version === 2 ? EXECUTABLE_PROVIDERS : PILOT_EXECUTOR;
  const implementerValid = validateActor(
    errors,
    receipt.implementer,
    "implementer",
    implementerProvider,
    allowNullArtifacts,
    version
  );
  const verifierValid = validateActor(errors, receipt.verifier, "verifier", verifierProvider, allowNullArtifacts, version);
  if (implementerValid && verifierValid) {
    if (receipt.implementer.id === receipt.verifier.id) {
      error(errors, "verifier.id", "not_independent", "Verifier ID must differ from implementer ID.");
    }
    if (normalizeRunUrl(receipt.implementer.runUrl) === normalizeRunUrl(receipt.verifier.runUrl)) {
      error(errors, "verifier.runUrl", "not_independent", "Verifier run URL must differ from implementer run URL.");
    }
  }
  validateReceiptGit(errors, receipt.git, packet, allowNullArtifacts);
  const startedAt = validateReceiptTimestamp(errors, receipt, "startedAt");
  const finishedAt = validateReceiptTimestamp(errors, receipt, "finishedAt");
  if (startedAt !== null && finishedAt !== null && finishedAt < startedAt) {
    error(errors, "finishedAt", "before_started_at", "Finished time must not be before started time.");
  }

  const isPassed = statusValid && receipt.status === "Passed";
  const requiresCompleteResults = statusValid
    && (receipt.status === "Passed" || receipt.status === "Rolled back");
  // Only derived checks may appear; the committed bridge additionally supplies path-derived RLS.
  const requiredChecks = new Set(Object.keys(checkCommands(packet)));
  if (verification?.requiredChecks?.some((check) => check.name === "rls-test")) requiredChecks.add("rls-test");
  validateChecks(errors, receipt.checks, isPassed, requiresCompleteResults, requiredChecks);
  validateReceiptAcceptanceCriteria(errors, receipt.acceptanceCriteria, packet, isPassed, requiresCompleteResults, receipt);
  validateDeployment(errors, receipt.deployment, packet);
  validateSmoke(errors, receipt.smoke, packet);
  validateRollbackEntry(errors, receipt.rollback);
  if (!statusValid) return sortedErrors(errors);
  if (receipt.status === "Passed") {
    if (receipt.failureFingerprint !== null) error(errors, "failureFingerprint", "must_be_null", "Passed receipts cannot carry a failure fingerprint.");
    if (verification === null) error(errors, "verification", "required", "Passed receipts require an independent verifier artifact.");
    else {
      const verificationErrors = validateVerification(verification, packet);
      for (const entry of verificationErrors) error(errors, `verification.${entry.path}`, entry.code, entry.message);
      if (verification?.verdict !== "PASS") error(errors, "verification.verdict", "must_pass", "Passed receipts require verifier PASS.");
      for (const role of ["implementer", "verifier"]) {
        const actor = receipt[role];
        const source = verification?.[role];
        if (actor?.id !== source?.runId || actor?.provider !== source?.provider || actor?.runUrl !== source?.runUrl) error(errors, role, "verification_mismatch", "Receipt identity must match the verifier artifact.");
      }
      if (receipt.git?.prUrl !== verification?.prUrl) error(errors, "git.prUrl", "verification_mismatch", "PR must match the verifier artifact.");
      for (const [index, ac] of receipt.acceptanceCriteria.entries()) {
        const source = verification?.acceptanceCriteria?.find((entry) => entry.id === ac.id);
        if (!source || ac.method !== source.method || ac.expectedEvidence !== source.expectedEvidence) error(errors, `acceptanceCriteria[${index}]`, "verification_mismatch", "Criterion must match the verifier artifact.");
      }
    }
    validateFailure(errors, receipt, false);
    validatePassedEnvironment(errors, receipt, packet);
  } else if (receipt.status === "Rolled back") {
    validateFailure(errors, receipt, false);
    validateRolledBackOutcome(errors, receipt);
  } else {
    validateFailure(errors, receipt, true);
  }
  return sortedErrors(errors);
}

export function validateReceipt(receipt, packet, verification = null) {
  try {
    return validateReceiptValue(receipt, packet, verification);
  } catch {
    return [{
      path: "",
      code: "invalid_structure",
      message: "Receipt could not be safely inspected.",
    }];
  }
}
