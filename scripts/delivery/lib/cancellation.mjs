import { canonicalJson, validateWorkPacket } from "./contracts.mjs";
import { SHA, DIGEST, artifactPath, exact, inspect, issue, sorted, textAt, timestamp, prUrl, same, sha256 } from "./evidence.mjs";

// These are structural comparisons only; caller-supplied observations are never authentication.
function guarded(value, packet, options, run) {
  try {
    const errors = [...inspect(value), ...inspect(options), ...validateWorkPacket(packet)];
    if (errors.length) return sorted(errors);
    run(errors);
    return sorted(errors);
  } catch { return [{ path: "", code: "invalid_structure", message: "Cancellation evidence could not be safely inspected." }]; }
}
function equal(errors, actual, expected, path) { if (actual !== expected) issue(errors, path, "observation_mismatch"); }
function expectedAt(errors, value, expected) {
  if (expected !== undefined && (inspect(expected).length || canonicalJson(value) !== canonicalJson(expected))) issue(errors, "", "observation_mismatch");
}
function revision(errors, value, path) { if (!Number.isSafeInteger(value) || value < 1) issue(errors, path, "invalid_revision"); }
function identifier(errors, value, path) { if (typeof value !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value)) issue(errors, path, "invalid_identity"); }
function branchValid(value, packet) {
  const ticket = packet.ticket.id.toLowerCase().replace(/^pp-/, "");
  if (!/^[a-z0-9-]+$/.test(ticket)) return false;
  const suffix = packet.delivery.attempt > 1 ? `-attempt-${packet.delivery.attempt}` : "";
  return new RegExp(`^leon/pp-${ticket}-[a-z0-9]+(?:-[a-z0-9]+)*${suffix}$`).test(value)
    && (packet.delivery.attempt > 1 || !/-attempt-\d+$/.test(value));
}
export function validateCancellation(value, packet, options = {}) {
  return guarded(value, packet, options, (errors) => {
    if (!exact(errors, value, ["contractVersion", "artifactType", "runId", "dispatchId", "attempt", "ticket", "reason", "authorization", "pr", "git", "agent", "state", "status", "createdAt"], "")) return;
    equal(errors, value.contractVersion, 1, "contractVersion"); equal(errors, value.artifactType, "delivery-cancellation", "artifactType");
    equal(errors, value.status, "Cancelled", "status"); equal(errors, value.dispatchId, packet.dispatchId, "dispatchId"); equal(errors, value.attempt, packet.delivery.attempt, "attempt");
    identifier(errors, value.runId, "runId"); textAt(errors, value.reason, "reason");
    if (options.artifactPath !== undefined) equal(errors, options.artifactPath, artifactPath(packet, "cancellation.json"), "artifactPath");
    if (exact(errors, value.ticket, ["id", "version"], "ticket")) { equal(errors, value.ticket.id, packet.ticket.id, "ticket.id"); equal(errors, value.ticket.version, packet.ticket.version, "ticket.version"); }
    if (exact(errors, value.authorization, ["authorizedBy", "authorizedAt"], "authorization")) {
      equal(errors, value.authorization.authorizedBy, "Leon", "authorization.authorizedBy");
      if (!timestamp(value.authorization.authorizedAt)) issue(errors, "authorization.authorizedAt", "invalid_timestamp");
    }
    if (!timestamp(value.createdAt) || value.createdAt < value.authorization?.authorizedAt) issue(errors, "createdAt", "invalid_timestamp");
    if (exact(errors, value.pr, ["url", "state", "baseSha", "headSha", "mergeCommit"], "pr")) {
      if (!prUrl(value.pr.url, packet)) issue(errors, "pr.url", "invalid_url");
      equal(errors, value.pr.state, "OPEN", "pr.state"); equal(errors, value.pr.baseSha, packet.project.baseCommit, "pr.baseSha");
      equal(errors, value.pr.mergeCommit, null, "pr.mergeCommit");
      if (!SHA.test(value.pr.headSha)) issue(errors, "pr.headSha", "invalid_commit");
    }
    if (exact(errors, value.git, ["repository", "branch", "baseCommit", "headCommit", "mergeCommit"], "git")) {
      equal(errors, value.git.repository, packet.project.repository, "git.repository"); equal(errors, value.git.baseCommit, packet.project.baseCommit, "git.baseCommit");
      equal(errors, value.git.headCommit, value.pr?.headSha, "git.headCommit"); equal(errors, value.git.mergeCommit, null, "git.mergeCommit");
      if (!branchValid(value.git.branch, packet)) issue(errors, "git.branch", "invalid_branch");
    }
    if (exact(errors, value.agent, ["provider", "runId", "status"], "agent")) {
      equal(errors, value.agent.provider, "Cursor", "agent.provider"); equal(errors, value.agent.status, "interrupted", "agent.status"); identifier(errors, value.agent.runId, "agent.runId");
    }
    if (exact(errors, value.state, ["run", "workItem", "casRevision"], "state")) {
      equal(errors, value.state.run, "Cancelled", "state.run"); equal(errors, value.state.workItem, "Blocked", "state.workItem"); revision(errors, value.state.casRevision, "state.casRevision");
    }
    expectedAt(errors, value, options.expected);
  });
}
export function validateCancellationRequest(request, packet, options = {}) {
  return guarded(request, packet, options, (errors) => {
    if (!exact(errors, request, ["repository", "runId", "dispatchId", "attempt", "ticketVersion", "claimToken", "runRevision", "expectedRunState", "workItemRevision", "expectedWorkItemState", "prUrl", "expectedHeadSha", "expectedBaseSha", "cancellationPath", "cancellationBlobSha256"], "")) return;
    equal(errors, request.repository, packet.project.repository, "repository"); equal(errors, request.dispatchId, packet.dispatchId, "dispatchId");
    equal(errors, request.attempt, packet.delivery.attempt, "attempt"); equal(errors, request.ticketVersion, packet.ticket.version, "ticketVersion");
    identifier(errors, request.runId, "runId"); identifier(errors, request.claimToken, "claimToken");
    revision(errors, request.runRevision, "runRevision"); revision(errors, request.workItemRevision, "workItemRevision");
    equal(errors, request.expectedRunState, "In progress", "expectedRunState"); equal(errors, request.expectedWorkItemState, "In progress", "expectedWorkItemState");
    if (!prUrl(request.prUrl, packet)) issue(errors, "prUrl", "invalid_url");
    if (!SHA.test(request.expectedHeadSha)) issue(errors, "expectedHeadSha", "invalid_commit");
    equal(errors, request.expectedBaseSha, packet.project.baseCommit, "expectedBaseSha");
    equal(errors, request.cancellationPath, artifactPath(packet, "cancellation.json"), "cancellationPath");
    if (!DIGEST.test(request.cancellationBlobSha256)) issue(errors, "cancellationBlobSha256", "invalid_digest");
    expectedAt(errors, request, options.expected);
  });
}
export function validateCancellationResult(result, request, packet, options = {}) {
  return guarded(result, packet, options, (errors) => {
    errors.push(...validateCancellationRequest(request, packet));
    if (errors.length) return;
    if (options.cancellation) { errors.push(...validateCancellation(options.cancellation, packet, { artifactPath: request.cancellationPath })); if (errors.length) return; }
    if (!exact(errors, result, ["providerOperationId", "principal", "authenticated", "observed", "artifact", "transition", "outcome", "completedAt"], "")) return;
    identifier(errors, result.providerOperationId, "providerOperationId"); equal(errors, result.principal, "Leon", "principal"); equal(errors, result.authenticated, true, "authenticated");
    equal(errors, result.outcome, "cancelled", "outcome"); if (!timestamp(result.completedAt)) issue(errors, "completedAt", "invalid_timestamp");
    if (exact(errors, result.observed, ["runRevision", "workItemRevision", "pr", "agent"], "observed")) {
      equal(errors, result.observed.runRevision, request.runRevision, "observed.runRevision"); equal(errors, result.observed.workItemRevision, request.workItemRevision, "observed.workItemRevision");
      exact(errors, result.observed.pr, ["url", "state", "baseSha", "headSha", "mergeCommit"], "observed.pr");
      if (!same(result.observed.pr, { url: request.prUrl, state: "OPEN", baseSha: request.expectedBaseSha, headSha: request.expectedHeadSha, mergeCommit: null })) issue(errors, "observed.pr", "observation_mismatch");
      if (exact(errors, result.observed.agent, ["provider", "runId", "status"], "observed.agent")) {
        equal(errors, result.observed.agent.provider, "Cursor", "observed.agent.provider"); equal(errors, result.observed.agent.status, "interrupted", "observed.agent.status"); identifier(errors, result.observed.agent.runId, "observed.agent.runId");
        if (options.cancellation) equal(errors, result.observed.agent.runId, options.cancellation.agent.runId, "observed.agent.runId");
      }
    }
    exact(errors, result.artifact, ["path", "sha256"], "artifact");
    if (!same(result.artifact, { path: request.cancellationPath, sha256: request.cancellationBlobSha256 })) issue(errors, "artifact", "observation_mismatch");
    exact(errors, result.transition, ["run", "workItem", "revision"], "transition");
    if (!same(result.transition, { run: "Cancelled", workItem: "Blocked", revision: request.runRevision + 1 })) issue(errors, "transition", "non_atomic_transition");
    if (options.cancellation) {
      const artifact = options.cancellation;
      errors.push(...validateCancellation(artifact, packet, { artifactPath: request.cancellationPath }));
      if (sha256(canonicalJson(artifact)) !== request.cancellationBlobSha256 || artifact.state.casRevision !== result.transition.revision || artifact.runId !== request.runId || artifact.pr.url !== request.prUrl || artifact.pr.headSha !== request.expectedHeadSha) issue(errors, "artifact", "artifact_binding_mismatch");
    }
  });
}
export function validateSquashMergeRequest(request, packet, options = {}) {
  return guarded(request, packet, options, (errors) => {
    if (!exact(errors, request, ["repository", "prUrl", "targetBaseRef", "expectedBaseSha", "expectedHeadSha", "packetPath", "dispatchId", "attempt", "fence"], "")) return;
    equal(errors, request.repository, packet.project.repository, "repository"); equal(errors, request.targetBaseRef, packet.project.baseBranch, "targetBaseRef");
    equal(errors, request.expectedBaseSha, packet.project.baseCommit, "expectedBaseSha"); equal(errors, request.packetPath, artifactPath(packet, "work-packet.json"), "packetPath");
    equal(errors, request.dispatchId, packet.dispatchId, "dispatchId"); equal(errors, request.attempt, packet.delivery.attempt, "attempt");
    identifier(errors, request.fence, "fence");
    if (!SHA.test(request.expectedHeadSha)) issue(errors, "expectedHeadSha", "invalid_commit");
    if (!prUrl(request.prUrl, packet)) issue(errors, "prUrl", "invalid_url");
    expectedAt(errors, request, options.expected);
  });
}
export function validateSquashMergeResult(result, request, packet) {
  return guarded(result, packet, {}, (errors) => {
    errors.push(...validateSquashMergeRequest(request, packet));
    if (errors.length) return;
    if (!exact(errors, result, ["providerOperationId", "authenticatedPr", "observed", "mergeCommitSha", "timestamp", "outcome"], "")) return;
    identifier(errors, result.providerOperationId, "providerOperationId");
    if (!SHA.test(result.mergeCommitSha)) issue(errors, "mergeCommitSha", "invalid_commit");
    if (!timestamp(result.timestamp)) issue(errors, "timestamp", "invalid_timestamp");
    equal(errors, result.outcome, "merged", "outcome");
    exact(errors, result.authenticatedPr, ["repository", "url", "targetBaseRef", "baseSha", "headSha", "mergeCommitSha", "state"], "authenticatedPr");
    if (!same(result.authenticatedPr, { repository: request.repository, url: request.prUrl, targetBaseRef: request.targetBaseRef, baseSha: request.expectedBaseSha, headSha: request.expectedHeadSha, mergeCommitSha: result.mergeCommitSha, state: "MERGED" })) issue(errors, "authenticatedPr", "observation_mismatch");
    exact(errors, result.observed, ["baseSha", "headSha"], "observed");
    if (!same(result.observed, { baseSha: request.expectedBaseSha, headSha: request.expectedHeadSha })) issue(errors, "observed", "observation_mismatch");
  });
}
// Deliberately no adapter argument or environment bypass. Offline attestations cannot execute actions.
export async function cancelRunIfAuthorized() { throw new Error("Cancellation capability unavailable; no state transition authorized."); }
export async function squashMergeIfUnchanged() { throw new Error("Atomic squash merge capability unavailable; merge disabled."); }
