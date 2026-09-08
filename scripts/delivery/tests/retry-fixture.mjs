import { mkdtempSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { history } from "./git-fixture.mjs";
import { canonicalJson } from "../lib/contracts.mjs";
import { artifactPath, sha256 } from "../lib/evidence.mjs";

export function retryHistory({ ledgerMutation = () => {}, authorizationMutation = () => {}, failPrior = true, priorFixture = null, priorRetry = null, retryLimit = 2, failCurrent = false, stageMutation, contextWrite = (state, retry) => state.write(artifactPath(state.packet, "retry-context.json"), retry) } = {}) {
  const prior = priorFixture ?? history({ fail: failPrior, retryLimit });
  const attempt = prior.packet.delivery.attempt + 1;
  const directory = realpathSync(mkdtempSync(join(tmpdir(), "delivery-retry-")));
  prior.git("worktree", "add", "--detach", "-q", directory, prior.baseSha);
  let ledger, authorization, retry;
  const current = history({ directory, baseSha: prior.baseSha, attempt, retryLimit, fail: failCurrent, stageMutation(stage, state) {
    stageMutation?.(stage, state);
    if (stage !== "evidence") return;
    const { packet, verification, implementation } = state;
    prior.git("switch", "-q", "-c", `ledger-attempt-${attempt - 1}`, prior.headSha);
    ledger = {
      attempt: attempt - 1, verifierCommit: prior.headSha, verificationBlobSha256: sha256(canonicalJson(prior.verification)), failureFingerprint: prior.verification.failureFingerprint,
      prUrl: prior.verification.prUrl, prHead: prior.headSha, terminalRunId: `delivery-run-${attempt - 1}`, terminalStatus: "Failed", ledgerRevision: 1, dispatchId: prior.packet.dispatchId,
      authorization: { authorizedBy: prior.packet.ticket.authorizedBy, authorizedAt: prior.packet.ticket.authorizedAt, ticketVersion: prior.packet.ticket.version },
    };
    const ledgerPath = ".agent-loop/runs/prior-terminal.json";
    ledgerMutation(ledger);
    prior.write(ledgerPath, ledger); const ledgerCommit = prior.commit("append prior terminal ledger");
    authorization = {
      authorizedBy: "Space Tracker Delivery Manager", nextAttempt: attempt, dispatchId: packet.dispatchId, ticketVersion: packet.ticket.version,
      ledgerCommit, ledgerPath, ledgerSha256: sha256(canonicalJson(ledger)), ledgerRevision: 1, terminalRunId: `delivery-run-${attempt - 1}`,
      originalReady: { authorizedBy: prior.packet.ticket.authorizedBy, authorizedAt: prior.packet.ticket.authorizedAt, ticketVersion: prior.packet.ticket.version },
      priorBranch: prior.expected.branch, branch: implementation.branch, priorWorkspaceId: prior.expected.workspaceId, workspaceId: directory,
      runId: `delivery-run-${attempt}`, implementer: verification.implementer, verifier: verification.verifier, prUrl: verification.prUrl,
      budget: { settled: 0, reserved: 0, estimatedNextCost: 0, costLimit: null },
      runtime: { policyVersion: "runtime-policy-1", reservationId: "runtime-reservation-2", deadline: "2026-09-08T01:00:00.000Z", enforced: true },
      authorizedAt: "2026-09-07T01:00:00.000Z",
    };
    authorizationMutation(authorization);
    const authorizationPath = ".agent-loop/runs/retry-authorization.json";
    prior.write(authorizationPath, authorization); const authorizationCommit = prior.commit("append retry authorization");
    retry = { ledgerCommit, ledgerPath, ledgerSha256: sha256(canonicalJson(ledger)), authorizationCommit, authorizationPath, authorizationSha256: sha256(canonicalJson(authorization)), priorExpected: structuredClone(prior.expected) };
    if (priorRetry) retry.priorRetry = priorRetry;
    contextWrite(state, retry);
  } });
  const options = { ...current.options, retry };
  return { prior, current, ledger, authorization, options, cleanup() { current.cleanup(); if (!priorFixture) prior.cleanup(); rmSync(directory, { force: true, recursive: true }); } };
}
