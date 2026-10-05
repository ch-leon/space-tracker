import { canonicalJson, validateWorkPacket } from "./contracts.mjs";
import { SHA, DIGEST, RECEIPT_GATE, artifactPath, issue, exact, sorted, inspect, safeText, textAt, urlAt, timestamp, cursorIdentity, prUrl, checkCommands, validateCriterionEvidence, sha256 } from "./evidence.mjs";
import { EXECUTION_TARGETS } from "./providers.mjs";

export const FINDING_CATEGORIES = Object.freeze({
  "acceptance-failed": "acceptance", "evidence-missing": "acceptance", "required-check-failed": "check",
  "risk-review-failed": "risk", "ancestry-invalid": "ancestry", "scope-mismatch": "scope",
  "environment-evidence-missing": "environment", "provenance-invalid": "provenance",
});
export function findingTuples(findings) {
  return findings.map(({ code, category, subject }) => ({ code, category, subject: { type: subject.type, id: subject.id } }))
    .sort((a, b) => {
      for (const [left, right] of [[a.code, b.code], [a.category, b.category], [a.subject.type, b.subject.type], [a.subject.id, b.subject.id]]) {
        if (left !== right) return left < right ? -1 : 1;
      }
      return 0;
    });
}
export const failureFingerprint = (findings) => sha256(canonicalJson(findingTuples(findings)));
export function recurringFindings(current, previous) {
  const prior = new Set(findingTuples(previous.findings).map(canonicalJson));
  return findingTuples(current.findings).filter((tuple) => prior.has(canonicalJson(tuple)));
}
export function validateVerification(value, packet, options = {}) {
  try {
    const errors = [...inspect(value), ...inspect(options)];
    if (errors.length) return sorted(errors);
    const packetErrors = validateWorkPacket(packet);
    if (packetErrors.length) return packetErrors.map((e) => ({ ...e, path: `packet.${e.path}` }));
    const verificationFields = ["contractVersion", "dispatchId", "ticket", "packetPath", "prUrl", "repository", "baseCommit", "implementationCommit", "implementer", "verifier", "verdict", "acceptanceCriteria", "requiredChecks", "riskReview", "environmentEvidence", "findings", "failureFingerprint", "nextAction", "createdAt"];
    const isContractV2 = packet.contractVersion === 2;
    if (!exact(errors, value, isContractV2 ? [...verificationFields, "executionTarget"] : verificationFields, "")) return sorted(errors);
    if (value.contractVersion !== 1) issue(errors, "contractVersion", "unsupported_contract_version");
    if (isContractV2 && !EXECUTION_TARGETS.includes(value.executionTarget)) issue(errors, "executionTarget", "execution_target_not_allowed");
    exact(errors, value.ticket, ["id", "version"], "ticket");
    for (const [path, a, b] of [["dispatchId", value.dispatchId, packet.dispatchId], ["ticket.id", value.ticket?.id, packet.ticket.id], ["ticket.version", value.ticket?.version, packet.ticket.version], ["packetPath", value.packetPath, artifactPath(packet, "work-packet.json")], ["repository", value.repository, packet.project.repository], ["baseCommit", value.baseCommit, packet.project.baseCommit]]) if (a !== b) issue(errors, path, "packet_mismatch");
    if (!prUrl(value.prUrl, packet)) issue(errors, "prUrl", "invalid_url");
    if (!SHA.test(value.implementationCommit)) issue(errors, "implementationCommit", "invalid_commit");
    if (!timestamp(value.createdAt)) issue(errors, "createdAt", "invalid_timestamp");
    cursorIdentity(errors, value.implementer, "implementer"); cursorIdentity(errors, value.verifier, "verifier");
    if (value.implementer?.runId === value.verifier?.runId || value.implementer?.runUrl === value.verifier?.runUrl) issue(errors, "verifier", "not_independent");
    if (!["PASS", "FAIL"].includes(value.verdict)) issue(errors, "verdict", "invalid_status");
    const passing = value.verdict === "PASS";
    const ids = new Set();
    if (!Array.isArray(value.acceptanceCriteria)) issue(errors, "acceptanceCriteria", "invalid_type");
    else {
      for (const [index, ac] of value.acceptanceCriteria.entries()) {
        const path = `acceptanceCriteria[${index}]`;
        if (!exact(errors, ac, ["id", "verdict", "method", "expectedEvidence", "evidenceUrl", "evidence"], path)) continue;
        const approved = packet.intent.acceptanceCriteria.find((p) => p.id === ac.id);
        if (ids.has(ac.id)) issue(errors, `${path}.id`, "duplicate"); ids.add(ac.id);
        for (const key of ["id", "method", "expectedEvidence"]) if (!approved || ac[key] !== approved[key]) issue(errors, `${path}.${key}`, "packet_mismatch");
        if (!["PASS", "FAIL", "DEFERRED"].includes(ac.verdict)) issue(errors, `${path}.verdict`, "invalid_status");
        if (passing && ac.verdict === "FAIL") issue(errors, `${path}.verdict`, "must_pass");
        validateCriterionEvidence(errors, ac, packet, path, { deployedCommit: value.implementationCommit });
      }
      if (ids.size !== packet.intent.acceptanceCriteria.length || packet.intent.acceptanceCriteria.some((ac) => !ids.has(ac.id))) issue(errors, "acceptanceCriteria", "missing_acceptance_criterion");
    }
    const commands = checkCommands(packet, options);
    const names = new Set();
    if (!Array.isArray(value.requiredChecks)) issue(errors, "requiredChecks", "invalid_type");
    else for (const [index, check] of value.requiredChecks.entries()) {
      const path = `requiredChecks[${index}]`;
      if (!exact(errors, check, ["name", "status", "command", "exit", "outputSummary", "evidenceUrl", "artifactSha256"], path)) continue;
      if (!Object.hasOwn(commands, check.name) || commands[check.name] !== check.command) issue(errors, path, "unsupported_check");
      if (names.has(check.name)) issue(errors, `${path}.name`, "duplicate"); names.add(check.name);
      if (!Number.isSafeInteger(check.exit)) issue(errors, `${path}.exit`, "invalid_integer");
      if (check.status !== (check.exit === 0 ? "PASS" : "FAIL")) issue(errors, `${path}.status`, "exit_mismatch");
      if (passing && check.status !== "PASS") issue(errors, `${path}.status`, "must_pass");
      textAt(errors, check.outputSummary, `${path}.outputSummary`); urlAt(errors, check.evidenceUrl, `${path}.evidenceUrl`);
      if (check.artifactSha256 !== null && !DIGEST.test(check.artifactSha256)) issue(errors, `${path}.artifactSha256`, "invalid_digest");
    }
    if (Object.keys(commands).some((name) => !names.has(name))) issue(errors, "requiredChecks", "missing_required_check");
    if (exact(errors, value.riskReview, ["risk", "deepReview", "evidenceUrl"], "riskReview")) {
      if (value.riskReview.risk !== packet.delivery.risk) issue(errors, "riskReview.risk", "packet_mismatch");
      if (packet.delivery.risk === "High") {
        if (value.riskReview.deepReview !== "PASS") issue(errors, "riskReview.deepReview", "must_pass");
        urlAt(errors, value.riskReview.evidenceUrl, "riskReview.evidenceUrl");
      } else if (value.riskReview.deepReview !== "not-required" || value.riskReview.evidenceUrl !== null) issue(errors, "riskReview", "invalid_risk_evidence");
    }
    const local = packet.delivery.environment === "Local";
    if (exact(errors, value.environmentEvidence, local ? ["environment", "deployment", "smoke"] : ["environment", "deployment", "smoke", "receiptGate"], "environmentEvidence")) {
      const env = value.environmentEvidence;
      if (env.environment !== packet.delivery.environment || env.deployment !== (local ? "not-required" : "post-merge-required") || env.smoke !== (local ? "not-required" : "post-merge-required") || (!local && env.receiptGate !== RECEIPT_GATE)) issue(errors, "environmentEvidence", "invalid_environment_evidence");
    }
    if (!Array.isArray(value.findings)) issue(errors, "findings", "invalid_type");
    else {
      for (const [index, finding] of value.findings.entries()) {
        const path = `findings[${index}]`;
        if (!exact(errors, finding, ["code", "category", "subject", "summary", "evidenceUrl"], path)) continue;
        if (!Object.hasOwn(FINDING_CATEGORIES, finding.code) || FINDING_CATEGORIES[finding.code] !== finding.category) issue(errors, path, "invalid_finding_code");
        if (exact(errors, finding.subject, ["type", "id"], `${path}.subject`)) {
          const category = FINDING_CATEGORIES[finding.code];
          const type = category === "acceptance" ? "acceptanceCriterion" : category === "check" ? "requiredCheck" : "run";
          const allowedId = category === "acceptance" ? packet.intent.acceptanceCriteria.some((ac) => ac.id === finding.subject.id) : category === "check" ? Object.hasOwn(commands, finding.subject.id) : finding.subject.id === category;
          if (finding.subject.type !== type || !allowedId) issue(errors, `${path}.subject`, "invalid_subject");
        }
        if (!safeText(finding.summary, 1024)) issue(errors, `${path}.summary`, "unsafe_text");
        urlAt(errors, finding.evidenceUrl, `${path}.evidenceUrl`);
      }
      if (passing && (value.findings.length || value.failureFingerprint !== null || value.nextAction !== null)) issue(errors, "findings", "pass_with_findings");
      if (!passing && (value.findings.length === 0 || !safeText(value.nextAction))) issue(errors, "findings", "missing_failure_action");
      if (!passing && (!DIGEST.test(value.failureFingerprint) || value.failureFingerprint !== failureFingerprint(value.findings))) issue(errors, "failureFingerprint", "fingerprint_mismatch");
    }
    return sorted(errors);
  } catch { return [{ path: "", code: "invalid_structure", message: "Verification could not be safely inspected." }]; }
}
