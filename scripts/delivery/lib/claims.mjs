// Deterministic offline claim ledger for delivery contract v2.
//
// This library is pure. It takes the current ledger as input and returns a
// proposed ledger; it never reads or writes a file, calls Notion or GitHub, or
// contacts a provider. Callers persist the proposal through whatever atomic
// mechanism the canonical store provides.

import { inspectJsonValue, validateWorkPacket } from "./contracts.mjs";
import { validateManualDispatch } from "./providers.mjs";

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const VERSION_PATTERN = /^[0-9a-f]{64}$/;

const issue = (errors, path, code, message) => errors.push({ path, code, message });
const sorted = (errors) => errors.sort((left, right) =>
  left.path < right.path ? -1 : left.path > right.path ? 1
    : left.code < right.code ? -1 : left.code > right.code ? 1 : 0);

const isPlainObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));

const isNonBlankString = (value) => typeof value === "string" && value.trim().length > 0;

function instant(value) {
  if (!isNonBlankString(value) || !TIMESTAMP.test(value)) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value ? parsed : null;
}

function inspected(errors, value, path) {
  try {
    inspectJsonValue(errors, value, path);
    return true;
  } catch {
    issue(errors, path, "invalid_structure", "Value could not be safely inspected.");
    return false;
  }
}

function isLive(entry, nowMs) {
  if (entry.terminalStatus !== null && entry.terminalStatus !== undefined) return false;
  const expiry = instant(entry.leaseExpiresAt);
  return expiry === null || expiry > nowMs;
}

/**
 * Compare-and-set style validation of one claim against the current ledger.
 * Returns `{ errors, ledger }`. The ledger is the unchanged input when the
 * claim is refused, and a new array with the claim appended when it is allowed.
 */
export function validateClaim(request, context = {}) {
  const errors = [];
  try {
    const { packet, ledger = [], now } = isPlainObject(context) ? context : {};
    if (!inspected(errors, request, "claim")) return { errors: sorted(errors), ledger };
    if (!inspected(errors, ledger, "ledger")) return { errors: sorted(errors), ledger };
    if (errors.length) return { errors: sorted(errors), ledger };

    if (!isPlainObject(request)) {
      issue(errors, "claim", "invalid_type", "Expected a plain data object.");
      return { errors: sorted(errors), ledger };
    }
    if (!Array.isArray(ledger)) {
      issue(errors, "ledger", "invalid_type", "Expected an array.");
      return { errors: sorted(errors), ledger };
    }
    const nowMs = instant(now) ?? instant(request.claimedAt);
    if (nowMs === null) {
      issue(errors, "claim.claimedAt", "invalid_timestamp", "Expected an ISO 8601 UTC timestamp.");
      return { errors: sorted(errors), ledger };
    }

    // The approved packet decides everything the claim is allowed to assume.
    // Kill switch and non-Ready status surface here as packet errors.
    const packetErrors = validateWorkPacket(packet);
    if (packetErrors.length) {
      return {
        errors: packetErrors.map((entry) => ({ ...entry, path: entry.path ? `packet.${entry.path}` : "packet" })),
        ledger,
      };
    }

    errors.push(...validateManualDispatch(request.providerPreference));

    for (const [key, path] of [["runId", "claim.runId"], ["leaseId", "claim.leaseId"], ["idempotencyKey", "claim.idempotencyKey"]]) {
      if (!isNonBlankString(request[key])) issue(errors, path, "required", "Value is required.");
    }
    if (instant(request.claimedAt) === null) issue(errors, "claim.claimedAt", "invalid_timestamp", "Expected an ISO 8601 UTC timestamp.");
    if (instant(request.leaseExpiresAt) === null) issue(errors, "claim.leaseExpiresAt", "invalid_timestamp", "Expected an ISO 8601 UTC timestamp.");

    if (request.workItemId !== packet.ticket.id) {
      issue(errors, "claim.workItemId", "packet_mismatch", "Work item must match the approved work packet.");
    }
    if (!isNonBlankString(request.packetVersion) || !VERSION_PATTERN.test(request.packetVersion)) {
      issue(errors, "claim.packetVersion", "invalid_version", "Expected a 64-character lowercase SHA-256 value.");
    } else if (request.packetVersion !== packet.ticket.version) {
      issue(errors, "claim.packetVersion", "packet_mismatch", "Packet version must match the approved work packet.");
    }
    if (!Number.isSafeInteger(request.attempt) || request.attempt < 1) {
      issue(errors, "claim.attempt", "invalid_integer", "Expected a safe integer of at least 1.");
    } else if (request.attempt > packet.delivery.retryLimit) {
      issue(errors, "claim.attempt", "retry_limit_exceeded", "Attempt must not exceed the approved retry limit.");
    }
    if (packet.delivery.costLimit !== null) {
      if (typeof request.costSpent !== "number" || !Number.isFinite(request.costSpent) || request.costSpent < 0) {
        issue(errors, "claim.costSpent", "invalid_type", "Expected a finite non-negative number.");
      } else if (request.costSpent > packet.delivery.costLimit) {
        issue(errors, "claim.costSpent", "cost_limit_exceeded", "Cost spent must not exceed the approved cost limit.");
      }
    }

    let reconciliationNeeded = false;
    let liveClaim = null;
    for (const entry of ledger) {
      if (!isPlainObject(entry) || entry.workItemId !== packet.ticket.id) continue;
      if (entry.packetVersion !== packet.ticket.version) reconciliationNeeded = true;
      if (isLive(entry, nowMs) && liveClaim === null) liveClaim = entry;
      if (entry.idempotencyKey === request.idempotencyKey && entry.runId !== request.runId) {
        issue(errors, "claim.idempotencyKey", "idempotency_conflict", "An existing idempotency key must not be reused for a different run.");
      }
    }
    if (reconciliationNeeded) {
      issue(errors, "claim", "needs_reconciliation", "The approved packet changed; Leon must approve the changed packet as Ready again.");
    }
    if (liveClaim !== null) {
      if (isNonBlankString(liveClaim.runId)) {
        issue(errors, "claim", "active_run", "Another Delivery Run is still active for this work item.");
      } else {
        issue(errors, "claim", "active_claim", "Another provider already holds an active claim on this work item.");
      }
    }

    if (errors.length) return { errors: sorted(errors), ledger };
    return {
      errors: [],
      ledger: [...ledger, {
        workItemId: request.workItemId,
        packetVersion: request.packetVersion,
        providerPreference: request.providerPreference,
        runId: request.runId,
        attempt: request.attempt,
        leaseId: request.leaseId,
        claimedAt: request.claimedAt,
        leaseExpiresAt: request.leaseExpiresAt,
        terminalStatus: null,
        idempotencyKey: request.idempotencyKey,
      }],
    };
  } catch {
    return {
      errors: [{ path: "claim", code: "invalid_structure", message: "Claim could not be safely inspected." }],
      ledger: Array.isArray(context?.ledger) ? context.ledger : [],
    };
  }
}

/**
 * Mark one lease terminal. Prior records are copied, never removed or edited in
 * place, so a handed-off or failed attempt stays visible.
 */
export function releaseClaim(ledger, { leaseId, terminalStatus } = {}) {
  if (!Array.isArray(ledger)) return [];
  if (!isNonBlankString(leaseId) || !isNonBlankString(terminalStatus)) return ledger.map((entry) => ({ ...entry }));
  return ledger.map((entry) =>
    isPlainObject(entry) && entry.leaseId === leaseId && entry.terminalStatus === null
      ? { ...entry, terminalStatus }
      : { ...entry });
}

/**
 * What a recovering provider is handed: the prior attempt's identity and
 * outcome. It is a pointer to evidence, never permission to replan the work.
 */
export function priorRunSummary(ledger, workItemId) {
  if (!Array.isArray(ledger)) return null;
  const terminal = ledger.filter((entry) =>
    isPlainObject(entry) && entry.workItemId === workItemId
    && entry.terminalStatus !== null && entry.terminalStatus !== undefined);
  if (terminal.length === 0) return null;
  const latest = terminal.at(-1);
  return {
    runId: latest.runId,
    attempt: latest.attempt,
    packetVersion: latest.packetVersion,
    providerPreference: latest.providerPreference,
    claimedAt: latest.claimedAt,
    terminalStatus: latest.terminalStatus,
    idempotencyKey: latest.idempotencyKey,
  };
}

/**
 * Overlap and staleness are review warnings, never automatic actions. Nothing
 * here rebases, discards or merges another provider's work.
 */
export function reviewWarnings({ declaredFiles = [], baseCommit = null, priorRuns = [] } = {}) {
  const warnings = [];
  if (!Array.isArray(priorRuns)) return warnings;
  const declared = new Set(Array.isArray(declaredFiles) ? declaredFiles.filter(isNonBlankString) : []);
  let overlapped = false;
  let stale = false;
  for (const run of priorRuns) {
    if (!isPlainObject(run)) continue;
    const changed = Array.isArray(run.changedFiles) ? run.changedFiles : [];
    if (!overlapped && changed.some((path) => declared.has(path))) {
      overlapped = true;
      issue(warnings, "claim.declaredFiles", "file_overlap", "A prior run changed files this attempt also declares; a reviewer must resolve the overlap.");
    }
    if (!stale && isNonBlankString(baseCommit) && isNonBlankString(run.baseCommit) && run.baseCommit !== baseCommit) {
      stale = true;
      issue(warnings, "claim.baseCommit", "stale_base_commit", "A prior run used a different base commit; a reviewer must confirm the base is current.");
    }
  }
  return sorted(warnings);
}
