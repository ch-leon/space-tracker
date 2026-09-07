import { createHash } from "node:crypto";

const CONTRACT_VERSION = 1;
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
  intent: ["outcome", "context", "inScope", "outOfScope", "acceptanceCriteria"],
  acceptanceCriterion: ["id", "result", "method", "verification", "expectedEvidence"],
  sources: ["productDocuments", "technicalPlan", "workflowCommit"],
  productDocument: ["url", "version"],
};

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const isPlainDataObject = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};
const isOrdinaryArray = (value) =>
  Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype;
const isNonBlankString = (value) => typeof value === "string" && value.trim().length > 0;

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

function inspectJsonValue(errors, value, path, ancestors = new Set()) {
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
        error(errors, `${path}.${key}`, "unexpected_property", "Only numeric indexes and length are allowed on arrays.");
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
        inspectJsonValue(errors, descriptor.value, itemPath, ancestors);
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
      const fieldPath = path ? `${path}.${key}` : key;
      const descriptor = descriptors[key];
      if (!hasOwn(descriptor, "value")) {
        error(errors, fieldPath, "accessor_property", "Accessor properties are not supported.");
      } else if (!descriptor.enumerable) {
        error(errors, fieldPath, "non_enumerable_property", "Object fields must be enumerable.");
      } else {
        inspectJsonValue(errors, descriptor.value, fieldPath, ancestors);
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

function objectAt(errors, value, path, allowedFields) {
  if (!isPlainDataObject(value)) {
    error(errors, path, value === undefined ? "required" : "invalid_type", value === undefined
      ? "Value is required."
      : "Expected a plain data object.");
    return false;
  }

  for (const key of Object.keys(value)) {
    if (!allowedFields.includes(key)) {
      error(errors, path ? `${path}.${key}` : key, "unexpected_field", "Field is not part of contract version 1.");
    }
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

function validateDelivery(errors, delivery) {
  if (!objectAt(errors, delivery, "delivery", SHAPES.delivery)) return;

  if (requiredString(errors, delivery, "executor", "delivery.executor")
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

  inspectJsonValue(errors, packet, "");
  if (errors.length > optionErrorCount) {
    return sortedErrors(errors);
  }

  if (!objectAt(errors, packet, "", SHAPES.packet)) {
    return sortedErrors(errors);
  }

  if (!hasOwn(packet, "contractVersion") || packet.contractVersion === undefined) {
    error(errors, "contractVersion", "required", "Value is required.");
  } else if (packet.contractVersion !== CONTRACT_VERSION) {
    error(errors, "contractVersion", "unsupported_contract_version", `Only contract version ${CONTRACT_VERSION} is supported.`);
  }

  requiredString(errors, packet, "dispatchId", "dispatchId");
  validateTicket(errors, packet.ticket, validatedOptions);
  validateProject(errors, packet.project);
  validateDelivery(errors, packet.delivery);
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

export function validateReceipt(receipt, packet) {
  void receipt;
  void packet;
  throw new Error("Receipt validation is not implemented.");
}
