import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join, resolve, relative } from "node:path";
import { canonicalJson, ticketSnapshot, validateReceipt, validateWorkPacket } from "./contracts.mjs";
import { validateVerification, recurringFindings } from "./verification.mjs";
import { SHA, DIGEST, artifactPath, inspect, issue, same, exact, sha256, safeText, safeUrl, timestamp, sorted, cursorIdentity } from "./evidence.mjs";
import { readBoundedBytes } from "./cli.mjs";

const LIMIT = 1_048_576;
const resultFor = (errors, data = {}) => ({ errors: sorted(errors), authenticated: false, authorized: false, ...data });
export function gitReader(cwd) {
  return (...args) => execFileSync("git", ["--no-replace-objects", ...args], {
    cwd, encoding: "utf8", maxBuffer: 8 * LIMIT, timeout: 10000,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1" }, stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}
// Compare repository identity only. Transport credential rewrites (url.*.insteadOf /
// embedded userinfo from managed auth) must not change which repository is bound.
export function canonicalRepositoryRemote(value) {
  if (typeof value !== "string" || !value.trim() || value !== value.trim()) return null;
  const ssh = /^git@([^:\/]+):(.+)$/i.exec(value);
  if (ssh) {
    const path = ssh[2].replace(/\.git$/i, "").replace(/^\/+/, "").replace(/\/+$/, "");
    return path ? `https://${ssh[1].toLowerCase()}/${path}` : null;
  }
  try {
    const url = new URL(value);
    if (!["https:", "http:", "ssh:"].includes(url.protocol) || !url.hostname) return null;
    const host = url.hostname.toLowerCase();
    let path = url.pathname.replace(/\.git$/i, "").replace(/\/+$/, "");
    if (url.protocol === "ssh:" && path.startsWith("/")) path = path.slice(1);
    if (!path || path === "/") return null;
    return `https://${host}${path.startsWith("/") ? path : `/${path}`}`;
  } catch {
    return null;
  }
}
export function sameRepositoryRemote(observed, expectedRepository) {
  const actual = canonicalRepositoryRemote(observed);
  if (!actual) return false;
  const allowed = [
    canonicalRepositoryRemote(expectedRepository),
    canonicalRepositoryRemote(`${expectedRepository}.git`),
    canonicalRepositoryRemote("git@github.com:ch-leon/space-tracker.git"),
  ].filter(Boolean);
  return allowed.includes(actual);
}
function safePath(path) {
  return typeof path === "string" && /^[A-Za-z0-9._/-]+$/.test(path) && !path.startsWith("/") && !path.split("/").some((part) => !part || part === "." || part === ".." || part.toLowerCase() === "archive.zip");
}
function blob(git, commit, path) {
  if (!SHA.test(commit) || !safePath(path)) throw new Error("Invalid immutable path");
  const mode = git("ls-tree", commit, "--", path).split(/\s+/)[0];
  if (mode !== "100644" && mode !== "100755") throw new Error("Not a regular blob");
  const size = Number(git("cat-file", "-s", `${commit}:${path}`));
  if (!Number.isSafeInteger(size) || size > LIMIT) throw new Error("Invalid blob size");
  // exec output trimming would corrupt exact bytes, so read the blob as a Buffer.
  return execFileSync("git", ["--no-replace-objects", "show", `${commit}:${path}`], { cwd: git.cwd, maxBuffer: LIMIT + 1, timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
}
function exactWorkingBytes(cwd, path, bytes) {
  if (!readBoundedBytes(join(cwd, path)).bytes.equals(bytes)) throw new Error("Working bytes differ");
}
function parents(git, commit) { if (!SHA.test(commit)) throw new Error("Invalid revision"); return git("rev-list", "--parents", "-n", "1", "--end-of-options", commit, "--").split(" ").slice(1); }
function changed(git, base, head) { if (!SHA.test(base) || !SHA.test(head)) throw new Error("Invalid revision"); return git("diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, head, "--").split("\0").filter(Boolean).sort(); }
function canonicalBlob(bytes) { const value = JSON.parse(bytes.toString("utf8")); if (bytes.toString("utf8") !== canonicalJson(value)) throw new Error("Not canonical"); return value; }

// `expected` holds independently supplied structural assertions, not an authentication claim.
// This API is useful for offline proofs; operational callers still need the trusted capability gate.
export function validateCommittedVerification(options) {
  return committedVerification(options, true);
}
function committedVerification(options, requireCheckoutHead, historical = false) {
  const errors = [];
  try {
    if (inspect(options).length) throw new Error("Invalid options");
    const { cwd, packetPath, verificationPath, baseSha, headSha, expected } = options;
    if (!SHA.test(baseSha) || !SHA.test(headSha) || !safePath(packetPath) || !safePath(verificationPath)) throw new Error("Invalid input");
    const git = gitReader(cwd); git.cwd = cwd;
    if (git("rev-parse", "--show-toplevel") !== realpathSync(cwd)) issue(errors, "git", "wrong_checkout_root");
    if (git("status", "--porcelain=v1", "--untracked-files=all")) issue(errors, "git", "dirty_worktree");
    if (git("rev-parse", "--is-shallow-repository") !== "false") issue(errors, "git", "incomplete_history");
    if (requireCheckoutHead && git("rev-parse", "HEAD") !== headSha) issue(errors, "headSha", "checkout_head_mismatch");
    if (git("for-each-ref", "--format=%(refname)", "refs/replace")) issue(errors, "git", "replacement_history");
    const packetBytes = blob(git, headSha, packetPath);
    const packet = JSON.parse(packetBytes.toString("utf8"));
    errors.push(...validateWorkPacket(packet));
    if (errors.length) return resultFor(errors);
    if (packetPath !== artifactPath(packet, "work-packet.json") || verificationPath !== artifactPath(packet, "verification.json")) issue(errors, "packetPath", "attempt_path_mismatch");
    if (baseSha !== packet.project.baseCommit) issue(errors, "baseSha", "packet_mismatch");
    if (packet.delivery.attempt === 1 && options.retry !== undefined) issue(errors, "retry", "unexpected_retry_context");
    // Prefer the configured remote URL; `git remote get-url` applies insteadOf rewrites.
    const rawOrigin = git("config", "--get", "remote.origin.url");
    if (!sameRepositoryRemote(rawOrigin, packet.project.repository)) issue(errors, "repository", "repository_mismatch");
    const verificationBytes = blob(git, headSha, verificationPath);
    const verification = canonicalBlob(verificationBytes);
    errors.push(...validateVerification(verification, packet));
    if (errors.length) return resultFor(errors);
    const implementationPath = artifactPath(packet, "implementation.json");
    const sidecarPath = artifactPath(packet, "implementation.json.sha256");
    const implementationBytes = blob(git, headSha, implementationPath);
    const implementation = canonicalBlob(implementationBytes);
    const sidecar = blob(git, headSha, sidecarPath);
    if (sidecar.toString("utf8") !== `${sha256(implementationBytes)}\n`) issue(errors, "implementation.sidecar", "digest_mismatch");
    if (!historical) for (const [path, bytes] of [[packetPath, packetBytes], [verificationPath, verificationBytes], [implementationPath, implementationBytes], [sidecarPath, sidecar]]) exactWorkingBytes(cwd, path, bytes);
    if (!exact(errors, implementation, ["evidenceVersion", "dispatchId", "attempt", "ticket", "packet", "implementer", "repository", "branch", "baseCommit", "implementationCommit", "changedPaths", "redEvidence", "checks", "riskEvidence", "rlsEvidence", "createdAt"], "implementation")) return resultFor(errors);
    const implementationCommit = verification.implementationCommit;
    const headParents = parents(git, headSha);
    const evidenceCommit = headParents[0];
    const retryPath = artifactPath(packet, "retry-context.json");
    const retryPaths = packet.delivery.attempt > 1 ? [retryPath] : [];
    if (retryPaths.length) {
      const retryBytes = blob(git, headSha, retryPath);
      const committedRetry = canonicalBlob(retryBytes);
      errors.push(...validateRetryContext(committedRetry, packet.delivery.attempt - 1));
      if (options.retry === undefined) issue(errors, "retry", "prior_failure_required");
      else if (!same(committedRetry, options.retry)) issue(errors, "retry", "retry_binding_mismatch");
      if (!historical) exactWorkingBytes(cwd, retryPath, retryBytes);
      if (git("ls-tree", implementationCommit, "--", retryPath) || !blob(git, evidenceCommit, retryPath).equals(retryBytes)) issue(errors, "retry", "invalid_retry_stage");
    } else if (git("ls-tree", headSha, "--", retryPath)) issue(errors, "retry", "unexpected_retry_context");
    if (errors.length) return resultFor(errors);
    if (headParents.length !== 1 || !same(parents(git, evidenceCommit), [implementationCommit]) || !same(parents(git, implementationCommit), [baseSha])) issue(errors, "git", "invalid_parent_chain");
    if (!same(changed(git, evidenceCommit, headSha), [verificationPath])) issue(errors, "verification", "invalid_stage_paths");
    const implementationPaths = changed(git, baseSha, implementationCommit);
    if (!same(implementation.changedPaths, implementationPaths)) issue(errors, "implementation.changedPaths", "changed_path_mismatch");
    const scoped = implementationPaths.filter((path) => path !== packetPath);
    for (const path of scoped) {
      if (!safePath(path)) { issue(errors, "scope", "scope_mismatch"); continue; }
      // Deleted files must also have been regular blobs at the base, never links.
      const entry = git("ls-tree", implementationCommit, "--", path) || git("ls-tree", baseSha, "--", path);
      if (!/^(?:100644|100755) blob /.test(entry)) issue(errors, "scope", "non_regular_implementation_path");
    }
    const pathRisk = scoped.some((path) => /\.github\/workflows\/|\.env|supabase\/|migrations\/|secrets|auth|rls|payment/i.test(path)) ? "High"
      : scoped.some((path) => /package\.json|src\//i.test(path)) ? "Medium" : "Low";
    if (["Low", "Medium", "High"].indexOf(packet.delivery.risk) < ["Low", "Medium", "High"].indexOf(pathRisk)) issue(errors, "riskReview", "path_risk_mismatch");
    const approved = [...packet.intent.inScope].sort();
    if (approved.some((path) => !safePath(path)) || !same(approved, scoped) || !expected || !Array.isArray(expected.approvedPaths) || expected.approvedPaths.some((path) => !safePath(path)) || !same([...expected.approvedPaths].sort(), approved)) issue(errors, "scope", "scope_mismatch");
    const legacyPaths = expected?.legacyPaths ?? [];
    if (!Array.isArray(legacyPaths) || legacyPaths.some((path) => !safePath(path) || !path.startsWith(".agent-loop/runs/"))) issue(errors, "scope", "invalid_legacy_paths");
    if (!same(changed(git, implementationCommit, evidenceCommit), [implementationPath, sidecarPath, ...retryPaths, ...legacyPaths].sort())) issue(errors, "implementation", "invalid_stage_paths");
    if (!blob(git, implementationCommit, packetPath).equals(packetBytes) || !blob(git, evidenceCommit, implementationPath).equals(implementationBytes) || !blob(git, evidenceCommit, sidecarPath).equals(sidecar)) issue(errors, "artifacts", "rewritten_evidence");
    // Delivery siblings must have been created in their designated stage, never overwritten.
    for (const [commit, path] of [[baseSha, packetPath], [implementationCommit, implementationPath], [implementationCommit, sidecarPath], [evidenceCommit, verificationPath]]) if (git("ls-tree", commit, "--", path)) issue(errors, "artifacts", "existing_artifact");
    if (implementation.evidenceVersion !== 1 || implementation.dispatchId !== packet.dispatchId || implementation.attempt !== packet.delivery.attempt || !same(implementation.ticket, verification.ticket) || !same(implementation.packet, { path: packetPath, fileSha256: sha256(packetBytes) }) || !same(implementation.implementer, verification.implementer) || implementation.repository !== packet.project.repository || implementation.baseCommit !== baseSha || implementation.implementationCommit !== implementationCommit) issue(errors, "implementation", "identity_mismatch");
    if (!expected || expected.repository !== packet.project.repository || expected.branch !== implementation.branch || expected.packetSha256 !== sha256(packetBytes) || expected.capturedEvidenceHead !== evidenceCommit || !same(expected.implementer, verification.implementer) || !same(expected.verifier, verification.verifier) || typeof expected.workspaceId !== "string" || !expected.workspaceId.trim()) issue(errors, "provenance", "observation_mismatch");
    if (!historical && expected?.workspaceId !== realpathSync(cwd)) issue(errors, "provenance", "workspace_mismatch");
    const currentBranch = git("branch", "--show-current");
    if (!historical && currentBranch && currentBranch !== implementation.branch) issue(errors, "branch", "branch_mismatch");
    const suffix = packet.delivery.attempt > 1 ? `-attempt-${packet.delivery.attempt}` : "";
    const ticket = packet.ticket.id.toLowerCase().replace(/^pp-/, "");
    if (!/^[a-z0-9-]+$/.test(ticket) || !new RegExp(`^leon/pp-${ticket}-[a-z0-9]+(?:-[a-z0-9]+)*${suffix}$`).test(implementation.branch) || (packet.delivery.attempt === 1 && /-attempt-\d+$/.test(implementation.branch))) issue(errors, "branch", "invalid_attempt_branch");
    if (packet.delivery.attempt > 1) errors.push(...retryEvidence(options, { packet, verification, implementation }, git, historical));
    if (!timestamp(implementation.createdAt) || !safeText(implementation.riskEvidence) || !safeText(implementation.rlsEvidence)) issue(errors, "implementation", "invalid_evidence");
    const red = implementation.redEvidence;
    if (red?.notApplicableReason !== undefined) { exact(errors, red, ["notApplicableReason"], "implementation.redEvidence"); if (!safeText(red.notApplicableReason)) issue(errors, "implementation.redEvidence", "invalid_evidence"); }
    else {
      exact(errors, red, ["testId", "testName", "command", "expectedExit", "observedExit", "reason", "timestamp", "linkOrHash"], "implementation.redEvidence");
      if (!red || red.expectedExit !== 1 || red.observedExit !== 1 || !timestamp(red.timestamp) || !["testId", "testName", "command", "reason"].every((key) => safeText(red[key])) || !(safeUrl(red.linkOrHash) || /^[0-9a-f]{64}$/.test(red.linkOrHash))) issue(errors, "implementation.redEvidence", "invalid_red_evidence");
    }
    if (!Array.isArray(implementation.checks) || implementation.checks.length === 0) issue(errors, "implementation.checks", "missing_required_check");
    else for (const check of implementation.checks) {
      exact(errors, check, ["name", "status", "command", "exit", "outputSummary", "artifactUrl"], "implementation.checks");
      if (!Number.isSafeInteger(check.exit) || check.status !== (check.exit === 0 ? "PASS" : "FAIL") || !safeText(check.command) || !safeText(check.outputSummary) || (check.artifactUrl !== null && !safeUrl(check.artifactUrl))) issue(errors, "implementation.checks", "invalid_evidence");
    }
    errors.push(...validateVerification(verification, packet, { changedPaths: scoped }));
    git("merge-base", "--is-ancestor", baseSha, headSha);
    if (git("status", "--porcelain=v1", "--untracked-files=all")) issue(errors, "git", "dirty_worktree");
    return resultFor(errors, { packet, verification, implementation, packetBytes, verificationBytes, implementationBytes, evidenceCommit, verificationHead: headSha, scopedPaths: scoped });
  } catch { issue(errors, "git", "immutable_evidence_invalid"); return resultFor(errors); }
}

// Only immutable paths, digests and expected structural observations are admissible.
// This schema is not a provider capability and cannot authorize a retry or a live action.
export function validateRetryContext(retry, remaining) {
  const errors = inspect(retry);
  if (errors.length) return errors;
  try {
    if (!Number.isSafeInteger(remaining) || remaining < 1) { issue(errors, "retry", "unexpected_retry_context"); return errors; }
    if (!exact(errors, retry, ["ledgerCommit", "ledgerPath", "ledgerSha256", "authorizationCommit", "authorizationPath", "authorizationSha256", "priorExpected", ...(Object.hasOwn(retry, "priorRetry") ? ["priorRetry"] : [])], "retry") || errors.length) return errors;
    for (const field of ["ledgerCommit", "authorizationCommit"]) if (!SHA.test(retry[field])) issue(errors, "retry", "invalid_commit");
    for (const field of ["ledgerSha256", "authorizationSha256"]) if (!DIGEST.test(retry[field])) issue(errors, "retry", "invalid_digest");
    for (const field of ["ledgerPath", "authorizationPath"]) if (!safePath(retry[field]) || !retry[field].startsWith(".agent-loop/runs/")) issue(errors, "retry", "invalid_path");
    const expected = retry.priorExpected;
    if (!exact(errors, expected, ["repository", "branch", "workspaceId", "packetSha256", "approvedPaths", "legacyPaths", "capturedEvidenceHead", "implementer", "verifier"], "retry.priorExpected") || errors.length) return errors;
    if (!safeUrl(expected.repository) || !/^leon\/pp-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(expected.branch) || !safeText(expected.workspaceId, 4096) || !SHA.test(expected.capturedEvidenceHead) || !DIGEST.test(expected.packetSha256)) issue(errors, "retry.priorExpected", "invalid_observation");
    for (const field of ["approvedPaths", "legacyPaths"]) if (!Array.isArray(expected[field]) || expected[field].some((path) => !safePath(path) || (field === "legacyPaths" && !path.startsWith(".agent-loop/runs/")))) issue(errors, "retry.priorExpected", "invalid_path");
    cursorIdentity(errors, expected.implementer, "retry.priorExpected.implementer"); cursorIdentity(errors, expected.verifier, "retry.priorExpected.verifier");
    if (remaining === 1 ? retry.priorRetry !== undefined : retry.priorRetry === undefined) issue(errors, "retry", "invalid_retry_depth");
    if (!errors.length && retry.priorRetry !== undefined) errors.push(...validateRetryContext(retry.priorRetry, remaining - 1));
  } catch { issue(errors, "retry", "invalid_retry_context"); }
  return sorted(errors);
}

function retryEvidence(options, current, git, historical) {
  const errors = [];
  try {
    const retry = options.retry;
    if (!retry) { issue(errors, "retry", "prior_failure_required"); return errors; }
    errors.push(...validateRetryContext(retry, current.packet.delivery.attempt - 1));
    if (errors.length) return errors;
    exact(errors, retry, ["ledgerCommit", "ledgerPath", "ledgerSha256", "authorizationCommit", "authorizationPath", "authorizationSha256", "priorExpected", ...(Object.hasOwn(retry, "priorRetry") ? ["priorRetry"] : [])], "retry");
    if (errors.length) return errors;
    for (const path of [retry.ledgerPath, retry.authorizationPath]) if (!safePath(path) || !path.startsWith(".agent-loop/runs/")) throw new Error("Invalid ledger path");
    const ledgerBytes = blob(git, retry.ledgerCommit, retry.ledgerPath);
    const authBytes = blob(git, retry.authorizationCommit, retry.authorizationPath);
    if (sha256(ledgerBytes) !== retry.ledgerSha256 || sha256(authBytes) !== retry.authorizationSha256) issue(errors, "retry", "digest_mismatch");
    const ledger = canonicalBlob(ledgerBytes); const auth = canonicalBlob(authBytes);
    exact(errors, ledger, ["attempt", "verifierCommit", "verificationBlobSha256", "failureFingerprint", "prUrl", "prHead", "terminalRunId", "terminalStatus", "ledgerRevision", "dispatchId", "authorization"], "retry.ledger");
    exact(errors, auth, ["authorizedBy", "nextAttempt", "dispatchId", "ticketVersion", "ledgerCommit", "ledgerPath", "ledgerSha256", "ledgerRevision", "terminalRunId", "originalReady", "priorBranch", "branch", "priorWorkspaceId", "workspaceId", "runId", "implementer", "verifier", "prUrl", "budget", "runtime", "authorizedAt"], "retry.authorization");
    if (errors.length) return errors;
    const priorPacketPath = artifactPath({ ...current.packet, delivery: { ...current.packet.delivery, attempt: current.packet.delivery.attempt - 1 } }, "work-packet.json");
    const priorPacket = JSON.parse(blob(git, ledger.verifierCommit, priorPacketPath).toString("utf8"));
    if (validateWorkPacket(priorPacket).length || priorPacket.delivery.attempt !== current.packet.delivery.attempt - 1 || !same(ticketSnapshot(priorPacket), ticketSnapshot(current.packet))) throw new Error("Prior packet mismatch");
    const priorVerificationPath = artifactPath(priorPacket, "verification.json");
    const priorBytes = blob(git, ledger.verifierCommit, priorVerificationPath);
    const priorVerification = canonicalBlob(priorBytes);
    const priorWorkspace = realpathSync(retry.priorExpected.workspaceId);
    // Historical attempts are re-extracted from this object database, not from its
    // current checkout; their retained workspaces must still resolve to this repository.
    const currentWorkspace = realpathSync(historical ? options.expected.workspaceId : options.cwd);
    const priorGit = gitReader(priorWorkspace);
    const currentGit = gitReader(currentWorkspace);
    const commonDirectory = realpathSync(resolve(options.cwd, git("rev-parse", "--git-common-dir")));
    if (retry.priorExpected.workspaceId !== priorWorkspace || priorWorkspace === currentWorkspace || options.expected.workspaceId !== currentWorkspace
      || priorGit("rev-parse", "--show-toplevel") !== priorWorkspace
      || currentGit("rev-parse", "--show-toplevel") !== currentWorkspace
      || realpathSync(resolve(currentWorkspace, currentGit("rev-parse", "--git-common-dir"))) !== commonDirectory
      || realpathSync(resolve(priorWorkspace, priorGit("rev-parse", "--git-common-dir"))) !== commonDirectory) issue(errors, "retry", "workspace_mismatch");
    const ready = { authorizedBy: current.packet.ticket.authorizedBy, authorizedAt: current.packet.ticket.authorizedAt, ticketVersion: current.packet.ticket.version };
    if (!same(ledger.authorization, ready) || !same(auth.originalReady, ready) || priorPacket.ticket.authorizedBy !== ready.authorizedBy || priorPacket.ticket.authorizedAt !== ready.authorizedAt) issue(errors, "retry.authorization", "ready_authorization_mismatch");
    if (priorVerification.verdict !== "FAIL" || ledger.terminalStatus !== "Failed" || ledger.attempt !== priorPacket.delivery.attempt || ledger.prHead !== ledger.verifierCommit || ledger.dispatchId !== current.packet.dispatchId || ledger.verificationBlobSha256 !== sha256(priorBytes) || ledger.failureFingerprint !== priorVerification.failureFingerprint || ledger.prUrl !== priorVerification.prUrl || !Number.isSafeInteger(ledger.ledgerRevision) || ledger.ledgerRevision < 1 || !safeText(ledger.terminalRunId)) issue(errors, "retry.ledger", "terminal_anchor_mismatch");
    if (!same(parents(git, retry.ledgerCommit), [ledger.verifierCommit]) || !same(changed(git, ledger.verifierCommit, retry.ledgerCommit), [retry.ledgerPath]) || git("ls-tree", ledger.verifierCommit, "--", retry.ledgerPath)
      || !same(parents(git, retry.authorizationCommit), [retry.ledgerCommit]) || !same(changed(git, retry.ledgerCommit, retry.authorizationCommit), [retry.authorizationPath]) || git("ls-tree", retry.ledgerCommit, "--", retry.authorizationPath)
      || !blob(git, retry.authorizationCommit, retry.ledgerPath).equals(ledgerBytes)) issue(errors, "retry.ledger", "non_append_only_ledger");
    if (auth.authorizedBy !== "Space Tracker Delivery Manager" || auth.nextAttempt !== current.packet.delivery.attempt || auth.dispatchId !== current.packet.dispatchId || auth.ticketVersion !== current.packet.ticket.version || auth.ledgerCommit !== retry.ledgerCommit || auth.ledgerPath !== retry.ledgerPath || auth.ledgerSha256 !== retry.ledgerSha256 || auth.ledgerRevision !== ledger.ledgerRevision || auth.terminalRunId !== ledger.terminalRunId) issue(errors, "retry.authorization", "authorization_anchor_mismatch");
    const previous = committedVerification({ cwd: options.cwd, packetPath: priorPacketPath, verificationPath: priorVerificationPath, baseSha: options.baseSha, headSha: ledger.verifierCommit, expected: retry.priorExpected, ...(retry.priorRetry ? { retry: retry.priorRetry } : {}) }, false, true);
    errors.push(...previous.errors.map((entry) => ({ ...entry, path: `retry.prior.${entry.path}` })));
    if (auth.priorBranch !== previous.implementation?.branch || auth.branch !== current.implementation.branch || auth.branch === auth.priorBranch || auth.priorWorkspaceId !== retry.priorExpected.workspaceId || auth.workspaceId !== options.expected.workspaceId || auth.workspaceId === auth.priorWorkspaceId || !safeText(auth.runId) || auth.runId === ledger.terminalRunId || auth.prUrl !== current.verification.prUrl || auth.prUrl === priorVerification.prUrl) issue(errors, "retry", "reused_attempt_identity");
    for (const role of ["implementer", "verifier"]) if (!same(auth[role], current.verification[role]) || [priorVerification.implementer.runId, priorVerification.verifier.runId].includes(auth[role].runId) || [priorVerification.implementer.runUrl, priorVerification.verifier.runUrl].includes(auth[role].runUrl)) issue(errors, `retry.${role}`, "reused_attempt_identity");
    exact(errors, auth.budget, ["settled", "reserved", "estimatedNextCost", "costLimit"], "retry.budget");
    const budget = auth.budget;
    if (![budget.settled, budget.reserved, budget.estimatedNextCost].every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0) || budget.costLimit !== current.packet.delivery.costLimit || !Number.isFinite(budget.settled + budget.reserved + budget.estimatedNextCost) || (budget.costLimit !== null && budget.settled + budget.reserved + budget.estimatedNextCost > budget.costLimit)) issue(errors, "retry.budget", "budget_unbounded");
    exact(errors, auth.runtime, ["policyVersion", "reservationId", "deadline", "enforced"], "retry.runtime");
    if (!timestamp(auth.authorizedAt) || !timestamp(auth.runtime.deadline) || auth.runtime.deadline <= auth.authorizedAt || auth.runtime.enforced !== true || !safeText(auth.runtime.policyVersion) || !safeText(auth.runtime.reservationId)) issue(errors, "retry.runtime", "runtime_unbounded");
    // The runtime adapter must additionally enforce deadline against its authenticated clock.
    if (retry.priorRetry) {
      const olderLedger = canonicalBlob(blob(git, retry.priorRetry.ledgerCommit, retry.priorRetry.ledgerPath));
      const olderPath = artifactPath({ ...priorPacket, delivery: { ...priorPacket.delivery, attempt: priorPacket.delivery.attempt - 1 } }, "verification.json");
      const older = canonicalBlob(blob(git, olderLedger.verifierCommit, olderPath));
      if (recurringFindings(priorVerification, older).length) issue(errors, "retry", "recurring_failure");
    }
  } catch { issue(errors, "retry", "immutable_retry_invalid"); }
  return errors;
}

export function validateCommittedReceipt(options) {
  const result = committedVerification(options, false);
  const errors = [...result.errors];
  if (errors.length) return resultFor(errors);
  try {
    const { cwd, headSha, receipt, pr, protectedBaseRef } = options;
    const { packet, verification } = result;
    const git = gitReader(cwd);
    errors.push(...validateReceipt(receipt, packet, verification));
    if (receipt.status !== "Passed") issue(errors, "receipt.status", "must_pass");
    if (errors.length) return resultFor(errors);
    if (typeof options.receiptJson !== "string" || Buffer.byteLength(options.receiptJson) > LIMIT || options.receiptJson !== canonicalJson(receipt)
      || !DIGEST.test(options.receiptSha256) || sha256(options.receiptJson) !== options.receiptSha256) issue(errors, "receipt", "receipt_binding_mismatch");
    if (errors.length) return resultFor(errors);
    if (git("branch", "--show-current")) issue(errors, "git", "detached_checkout_required");
    const merge = receipt.git.mergeCommit;
    if (receipt.git.headCommit !== headSha || receipt.git.baseCommit !== packet.project.baseCommit || receipt.git.branch !== result.implementation.branch || git("rev-parse", "HEAD") !== merge) issue(errors, "receipt.git", "git_relationship_mismatch");
    if (pr === null) errors.push(...capabilityUnavailable());
    else {
      exact(errors, pr, ["repository", "url", "targetBaseRef", "baseSha", "headSha", "mergeCommitSha", "state"], "pr");
      if (!same(pr, { repository: packet.project.repository, url: verification.prUrl, targetBaseRef: packet.project.baseBranch, baseSha: packet.project.baseCommit, headSha, mergeCommitSha: merge, state: "MERGED" })) issue(errors, "pr", "pr_provenance_mismatch");
    }
    if (!same(parents(git, merge), [packet.project.baseCommit])) issue(errors, "git", "squash_parent_mismatch");
    if (protectedBaseRef !== `refs/remotes/origin/${packet.project.baseBranch}`) issue(errors, "git", "protected_ref_mismatch");
    else git("merge-base", "--is-ancestor", "--", merge, protectedBaseRef);
    const base = packet.project.baseCommit;
    if (git("rev-parse", `${merge}^{tree}`) !== git("rev-parse", `${headSha}^{tree}`)
      || !same(changed(git, base, merge), changed(git, base, headSha))
      || git("diff", "--no-ext-diff", "--no-textconv", "--binary", "--no-renames", base, merge, "--") !== git("diff", "--no-ext-diff", "--no-textconv", "--binary", "--no-renames", base, headSha, "--")) issue(errors, "git", "squash_equivalence_mismatch");
    if (git("status", "--porcelain=v1", "--untracked-files=all")) issue(errors, "git", "dirty_worktree");
    return resultFor(errors);
  } catch { issue(errors, "git", "immutable_evidence_invalid"); return resultFor(errors); }
}

export const capabilityUnavailable = () => [{ path: "capability", code: "capability_unavailable", message: "Trusted Cursor and PR provenance capability is unavailable; no delivery action is authorized." }];

export function assertedPath(cwd, path) {
  const value = relative(resolve(cwd), resolve(cwd, path));
  if (!safePath(value)) throw new Error("Invalid path assertion");
  return value;
}

export function retryContextPathMatches(cwd, path, packet) {
  try { return assertedPath(cwd, path) === artifactPath(packet, "retry-context.json"); }
  catch { return false; }
}

// Extract claims for structural CLI comparison only. The CLI always rejects absent
// authenticated scope, run/URL binding and PR capability after this immutable check.
export function committedContext({ cwd, packetPath, verificationPath, headSha }) {
  const git = gitReader(cwd); git.cwd = cwd;
  const packetBytes = blob(git, headSha, packetPath);
  const packet = JSON.parse(packetBytes.toString("utf8"));
  const verification = canonicalBlob(blob(git, headSha, verificationPath));
  const implementation = canonicalBlob(blob(git, headSha, artifactPath(packet, "implementation.json")));
  return { repository: packet.project.repository, branch: implementation.branch, workspaceId: realpathSync(cwd), packetSha256: sha256(packetBytes), approvedPaths: packet.intent.inScope, legacyPaths: [], capturedEvidenceHead: parents(git, headSha)[0], implementer: verification.implementer, verifier: verification.verifier };
}
