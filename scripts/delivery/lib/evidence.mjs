import { createHash } from "node:crypto";
import { canonicalJson, inspectJsonValue } from "./contracts.mjs";

export const SHA = /^[0-9a-f]{40}$/;
export const DIGEST = /^[0-9a-f]{64}$/;
export const RECEIPT_GATE = "scripts/delivery/validate-receipt.mjs";
export const BASE_CHECKS = Object.freeze({
  "delivery:check": "npm run delivery:check", typecheck: "npm run typecheck",
  lint: "npm run lint", test: "npm test", build: "npm run build",
});
export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const same = (a, b) => canonicalJson(a) === canonicalJson(b);
export const safeDispatchId = (packet) => `${packet.ticket.version}-attempt-${packet.delivery.attempt}`;
export const artifactPath = (packet, name) => `delivery/runs/${safeDispatchId(packet)}/${name}`;
export const issue = (errors, path, code = "invalid_evidence") => errors.push({
  path, code, message: code === "required" ? "Value is required." : "Evidence does not satisfy the delivery contract.",
});
export const sorted = (errors) => errors.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
export function inspect(value) {
  const errors = [];
  try { inspectJsonValue(errors, value, ""); } catch { issue(errors, "", "invalid_structure"); }
  return errors;
}
export function exact(errors, value, keys, path) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    issue(errors, path, value === undefined ? "required" : "invalid_type"); return false;
  }
  for (const key of keys) if (!Object.hasOwn(value, key)) issue(errors, path ? `${path}.${key}` : key, "required");
  if (Object.keys(value).some((key) => !keys.includes(key))) issue(errors, path, "unexpected_field");
  return true;
}
const SENSITIVE = /(?:bearer\s|gh[pousr]_|github_pat_|xox[baprs]-|glpat-|(?:AKIA|ASIA)[A-Z0-9]{16}|(?:FwoGZXIvYXdzE|IQoJb3JpZ2luX2Vj)[A-Z0-9/+=]{16,}|eyJ[A-Z0-9_-]+\.eyJ[A-Z0-9_-]+\.[A-Z0-9_-]+|sk-(?:proj-|live-|test-)?[a-z0-9]{8}|-----BEGIN|(?:password|secret(?:[_-][a-z0-9]+)*|token|api[_-]?key|authorization)\s*[:=]|[a-z][a-z0-9+.-]*:\/\/[^\s]*@|raw[ -]?logs?|full[ -]?notion[ -]?bod|private[ -]?data)/i;
function decodeEvidence(value) {
  const decoded = decodeURIComponent(value);
  if (decoded.includes("%") || /[\u0000-\u001f\u007f]/u.test(decoded)) throw new Error("Unsafe encoding");
  return decoded;
}
export function safeUrl(value) {
  if (typeof value !== "string" || value !== value.trim() || /[\s\u0000-\u001f\u007f]/u.test(value)) return false;
  try {
    const url = new URL(value);
    const decoded = decodeEvidence(value);
    const decodedPath = decodeEvidence(url.pathname);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password
      && !url.search && !url.hash && !SENSITIVE.test(value) && !SENSITIVE.test(decoded)
      && !/[\u0000-\u001f\u007f]/u.test(decoded) && !decodedPath.includes("%")
      && !/(?:^|\/)(?:logs?|private|secrets?|tokens?|credentials)(?:\/|$)/i.test(decodedPath);
  } catch { return false; }
}
export function safeText(value, maximum = 2048) {
  if (typeof value !== "string" || !value.trim().length || value.length > maximum) return false;
  try { return !SENSITIVE.test(value) && !SENSITIVE.test(decodeEvidence(value)) && [...value.matchAll(/https?:\/\/\S+/gi)].every(([url]) => safeUrl(url)); }
  catch { return false; }
}
export function textAt(errors, value, path) { if (!safeText(value)) issue(errors, path, value === undefined ? "required" : "unsafe_text"); }
export function urlAt(errors, value, path) { if (!safeUrl(value)) issue(errors, path, value === undefined ? "required" : "invalid_url"); }
export function timestamp(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}
export function cursorIdentity(errors, identity, path) {
  if (!exact(errors, identity, ["provider", "runId", "runUrl"], path)) return;
  if (identity.provider !== "Cursor") issue(errors, `${path}.provider`, "provider_mismatch");
  if (typeof identity.runId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(identity.runId)) issue(errors, `${path}.runId`, "invalid_identity");
  // Exact structural identity only; authenticating the claimed run requires a trusted capability.
  if (!safeUrl(identity.runUrl) || identity.runUrl !== `https://cursor.com/runs/${identity.runId}`) issue(errors, `${path}.runUrl`, "unallowlisted_run_url");
}
export function prUrl(value, packet) { return safeUrl(value) && new RegExp(`^${packet.project.repository.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\/pull\/[1-9][0-9]*$`).test(value); }
export function checkCommands(packet, { changedPaths = packet.intent.inScope, requiresRls = false } = {}) {
  const explicit = packet.intent.acceptanceCriteria.some((ac) => /\brls\b|row.level.security|test:rls/i.test(`${ac.verification} ${ac.expectedEvidence}`));
  return { ...BASE_CHECKS, ...((requiresRls || explicit || changedPaths.some((path) => /supabase\/|migrations\/|auth|rls/i.test(path))) ? { "rls-test": "npm run test:rls" } : {}) };
}
export function validateCriterionEvidence(errors, ac, packet, path, { receipt = false, deployedCommit = null } = {}) {
  const status = receipt ? ac.status : ac.verdict;
  const deferred = status === "DEFERRED";
  if (deferred && (receipt || ac.method !== "Live" || packet.delivery.environment === "Local")) issue(errors, path, "invalid_deferral");
  if (deferred) { if (ac.evidenceUrl !== null) issue(errors, `${path}.evidenceUrl`, "must_be_null"); }
  else urlAt(errors, ac.evidenceUrl, `${path}.evidenceUrl`);
  if (!["Automated", "Visual", "Live"].includes(ac.method) || !ac.evidence || !same(Object.keys(ac.evidence), [ac.method])) { issue(errors, `${path}.evidence`, "method_shape_mismatch"); return; }
  const evidence = ac.evidence[ac.method];
  const ep = `${path}.evidence.${["Automated", "Visual", "Live"].includes(ac.method) ? ac.method : "method"}`;
  if (ac.method === "Automated") {
    if (!exact(errors, evidence, ["command", "exit", "outputSummary", "artifactSha256"], ep)) return;
    textAt(errors, evidence.command, `${ep}.command`); textAt(errors, evidence.outputSummary, `${ep}.outputSummary`);
    if (!Number.isSafeInteger(evidence.exit)) issue(errors, `${ep}.exit`, "invalid_integer");
    if (status === "PASS" && evidence.exit !== 0) issue(errors, `${ep}.exit`, "must_pass");
    if (evidence.artifactSha256 !== null && !DIGEST.test(evidence.artifactSha256)) issue(errors, `${ep}.artifactSha256`, "invalid_digest");
  } else if (ac.method === "Visual") {
    if (!exact(errors, evidence, ["viewport", "device", "referenceUrl", "beforeUrl", "captureUrl", "comparison", "result"], ep)) return;
    for (const key of ["viewport", "device", "comparison"]) textAt(errors, evidence[key], `${ep}.${key}`);
    for (const key of ["referenceUrl", "beforeUrl"]) if (evidence[key] !== null) urlAt(errors, evidence[key], `${ep}.${key}`);
    if (evidence.referenceUrl === null && evidence.beforeUrl === null) issue(errors, ep, "missing_visual_reference");
    urlAt(errors, evidence.captureUrl, `${ep}.captureUrl`);
    if (!["MATCH", "MISMATCH"].includes(evidence.result)) issue(errors, `${ep}.result`, "invalid_status");
    if (status === "PASS" && evidence.result !== "MATCH") issue(errors, `${ep}.result`, "must_pass");
  } else if (ac.method === "Live" && deferred) {
    if (!exact(errors, evidence, ["phase", "result", "journey", "expected", "requiredEvidence", "receiptGate"], ep)) return;
    if (evidence.phase !== "post-merge" || evidence.result !== "DEFERRED" || evidence.receiptGate !== RECEIPT_GATE) issue(errors, ep, "invalid_deferral");
    for (const key of ["journey", "expected", "requiredEvidence"]) textAt(errors, evidence[key], `${ep}.${key}`);
  } else if (ac.method === "Live") {
    if (!exact(errors, evidence, ["deployedUrl", "deployedCommit", "journey", "expected", "actual", "result"], ep)) return;
    urlAt(errors, evidence.deployedUrl, `${ep}.deployedUrl`);
    if (!SHA.test(evidence.deployedCommit)) issue(errors, `${ep}.deployedCommit`, "invalid_commit");
    if (evidence.deployedCommit !== deployedCommit) issue(errors, `${ep}.deployedCommit`, receipt ? "merge_commit_mismatch" : "commit_mismatch");
    for (const key of ["journey", "expected", "actual"]) textAt(errors, evidence[key], `${ep}.${key}`);
    if (!["PASS", "FAIL"].includes(evidence.result)) issue(errors, `${ep}.result`, "invalid_status");
    if (status === "PASS" && evidence.result !== "PASS") issue(errors, `${ep}.result`, "must_pass");
  } else issue(errors, `${path}.evidence`, "method_shape_mismatch");
}
