import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import verificationFixture from "../fixtures/valid-verification.json" with { type: "json" };
import receiptFixture from "../fixtures/valid-receipt.json" with { type: "json" };
import { canonicalJson, ticketVersion, dispatchIdFor } from "../lib/contracts.mjs";
import { artifactPath, sha256, checkCommands } from "../lib/evidence.mjs";
import { failureFingerprint } from "../lib/verification.mjs";

export function history({ attempt = 1, environment = "Local", fail = false, stageMutation = () => {}, directory = null, baseSha = null, scopedPath = "docs/change.md", risk = "Low", retryLimit = 2 } = {}) {
  const cwd = realpathSync(directory ?? mkdtempSync(join(tmpdir(), "delivery-history-")));
  // Isolate fixtures from host url.*.insteadOf / managed-auth rewrites so origin identity stays deterministic.
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.test", GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.test", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" } }).trim();
  const write = (path, value) => { mkdirSync(dirname(join(cwd, path)), { recursive: true }); writeFileSync(join(cwd, path), typeof value === "string" ? value : canonicalJson(value)); };
  const commit = (message) => { git("add", "--all"); git("-c", "commit.gpgsign=false", "commit", "-qm", message); return git("rev-parse", "HEAD"); };
  if (!directory) { git("init", "-q", "-b", "main"); write("docs/change.md", "Before\n"); baseSha = commit("base"); git("remote", "add", "origin", "https://github.com/ch-leon/space-tracker"); }
  const packet = structuredClone(packetFixture);
  packet.project.baseCommit = baseSha;
  packet.delivery.attempt = attempt;
  packet.delivery.environment = environment;
  packet.delivery.risk = risk;
  packet.delivery.retryLimit = retryLimit;
  packet.intent.inScope = [scopedPath];
  if (environment !== "Local") packet.intent.acceptanceCriteria.push({ id: "AC-2", result: "Journey succeeds", method: "Live", verification: "Complete the approved journey", expectedEvidence: "Deployed commit and smoke proof" });
  packet.ticket.version = ticketVersion(packet); packet.dispatchId = dispatchIdFor(packet);
  const branch = `leon/pp-1-observable-outcome${attempt > 1 ? `-attempt-${attempt}` : ""}`;
  git("switch", "-q", "-c", branch, baseSha);
  const packetPath = artifactPath(packet, "work-packet.json");
  const verificationPath = artifactPath(packet, "verification.json");
  write(packetPath, packet); write(scopedPath, `After attempt ${attempt}\n`);
  stageMutation("implementation", { git, write, packet });
  const implementationCommit = commit("implementation");
  const verification = structuredClone(verificationFixture);
  Object.assign(verification, { ticket: { id: packet.ticket.id, version: packet.ticket.version }, dispatchId: packet.dispatchId, packetPath, baseCommit: baseSha, implementationCommit });
  verification.implementer.runId = `implementer-${attempt}`; verification.implementer.runUrl = `https://cursor.com/runs/implementer-${attempt}`;
  verification.verifier.runId = `verifier-${attempt}`; verification.verifier.runUrl = `https://cursor.com/runs/verifier-${attempt}`;
  verification.prUrl = `${packet.project.repository}/pull/${attempt}`;
  verification.riskReview = risk === "High" ? { risk, deepReview: "PASS", evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/deep-review" } : { risk, deepReview: "not-required", evidenceUrl: null };
  verification.requiredChecks = Object.entries(checkCommands(packet, { changedPaths: [scopedPath] })).map(([name, command]) => ({ name, command, status: "PASS", exit: 0, outputSummary: "Check passed.", evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/checks", artifactSha256: null }));
  if (environment !== "Local") {
    verification.environmentEvidence = { environment, deployment: "post-merge-required", smoke: "post-merge-required", receiptGate: "scripts/delivery/validate-receipt.mjs" };
    verification.acceptanceCriteria.push({ id: "AC-2", verdict: "DEFERRED", method: "Live", expectedEvidence: "Deployed commit and smoke proof", evidenceUrl: null, evidence: { Live: { phase: "post-merge", result: "DEFERRED", journey: "Complete the approved journey", expected: "Journey succeeds", requiredEvidence: "Deployed commit and smoke proof", receiptGate: "scripts/delivery/validate-receipt.mjs" } } });
  }
  if (fail) {
    verification.verdict = "FAIL";
    verification.findings = [{ code: "acceptance-failed", category: "acceptance", subject: { type: "acceptanceCriterion", id: "AC-1" }, summary: "The criterion failed.", evidenceUrl: "https://github.com/ch-leon/space-tracker/actions/runs/123" }];
    verification.failureFingerprint = failureFingerprint(verification.findings);
    verification.nextAction = "Correct the failing criterion in a fresh bounded attempt.";
  }
  const changedPaths = git("diff", "--name-only", baseSha, implementationCommit).split("\n").sort();
  const implementation = { evidenceVersion: 1, dispatchId: packet.dispatchId, attempt, ticket: verification.ticket, packet: { path: packetPath, fileSha256: sha256(canonicalJson(packet)) }, implementer: verification.implementer, repository: packet.project.repository, branch, baseCommit: baseSha, implementationCommit, changedPaths,
    redEvidence: { notApplicableReason: "Documentation-only fixture." }, checks: verification.requiredChecks.map(({ evidenceUrl: artifactUrl, artifactSha256: _digest, ...check }) => ({ ...check, artifactUrl })), riskEvidence: "Low risk documentation change.", rlsEvidence: "No RLS change.", createdAt: verification.createdAt };
  write(artifactPath(packet, "implementation.json"), implementation);
  write(artifactPath(packet, "implementation.json.sha256"), `${sha256(canonicalJson(implementation))}\n`);
  stageMutation("evidence", { git, write, packet, verification, implementation });
  const evidenceCommit = commit("evidence");
  write(verificationPath, verification);
  stageMutation("verifier", { git, write, packet, verification, implementation });
  const headSha = commit("verification");
  const expected = { repository: packet.project.repository, branch, workspaceId: cwd, packetSha256: sha256(canonicalJson(packet)), approvedPaths: [scopedPath], legacyPaths: [], capturedEvidenceHead: evidenceCommit, implementer: verification.implementer, verifier: verification.verifier };
  const options = { cwd, packetPath, verificationPath, baseSha, headSha, expected };
  function squash() {
    const tree = git("rev-parse", `${headSha}^{tree}`);
    const mergeCommit = git("-c", "commit.gpgsign=false", "commit-tree", tree, "-p", baseSha, "-m", "squash");
    git("switch", "--detach", "-q", mergeCommit);
    git("update-ref", "refs/remotes/origin/main", mergeCommit);
    const receipt = structuredClone(receiptFixture);
    Object.assign(receipt, { dispatchId: packet.dispatchId, attempt, ticket: { id: packet.ticket.id, notionUrl: packet.ticket.notionUrl, title: packet.ticket.title, version: packet.ticket.version } });
    for (const role of ["implementer", "verifier"]) receipt[role] = { id: verification[role].runId, provider: "Cursor", runUrl: verification[role].runUrl };
    Object.assign(receipt.git, { baseCommit: baseSha, headCommit: headSha, mergeCommit, branch, prUrl: verification.prUrl });
    receipt.acceptanceCriteria = verification.acceptanceCriteria.map(({ verdict, ...ac }) => ({ ...ac, status: verdict === "DEFERRED" ? "PASS" : verdict }));
    if (environment !== "Local") {
      receipt.deployment = { environment, status: "PASS", url: "https://preview.example.test", commit: mergeCommit };
      receipt.smoke = { environment, status: "PASS", url: "https://preview.example.test/smoke", evidence: "Approved journey passed.", commit: mergeCommit };
      const ac = receipt.acceptanceCriteria[1]; ac.evidenceUrl = "https://preview.example.test/evidence";
      ac.evidence = { Live: { deployedUrl: "https://preview.example.test", deployedCommit: mergeCommit, journey: "Complete the approved journey", expected: "Journey succeeds", actual: "Journey succeeded", result: "PASS" } };
    }
    const pr = { repository: packet.project.repository, url: verification.prUrl, targetBaseRef: packet.project.baseBranch, baseSha, headSha, mergeCommitSha: mergeCommit, state: "MERGED" };
    const receiptJson = canonicalJson(receipt);
    return { receipt, receiptJson, receiptSha256: sha256(receiptJson), pr, protectedBaseRef: "refs/remotes/origin/main", mergeCommit };
  }
  return { ...options, packet, implementation, verification, implementationCommit, evidenceCommit, options, git, write, commit, squash, cleanup: () => rmSync(cwd, { recursive: true, force: true }) };
}
