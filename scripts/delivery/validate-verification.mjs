import { validateWorkPacket } from "./lib/contracts.mjs";
import { validateVerification } from "./lib/verification.mjs";
import { SHA, issue } from "./lib/evidence.mjs";
import { assertedPath, retryContextPathMatches, committedContext, validateCommittedVerification, validateRetryContext, capabilityUnavailable } from "./lib/provenance.mjs";
import { execute, parseArgs, readJson, writeResult, inputError } from "./lib/cli.mjs";

const USAGE = "Usage: node scripts/delivery/validate-verification.mjs --packet WORK_PACKET_JSON --verification VERIFICATION_JSON --base-sha BASE_SHA --head-sha HEAD_SHA [--retry-context RETRY_JSON]";
execute(async () => {
  const args = parseArgs(process.argv.slice(2), ["--packet", "--verification", "--base-sha", "--head-sha"], ["--retry-context"]);
  if (!args) { process.stderr.write(`${USAGE}\n`); return 2; }
  if (!SHA.test(args["--base-sha"]) || !SHA.test(args["--head-sha"])) { writeResult(false, [inputError("invalid_commit", "Expected immutable 40-character Git commits.")]); return 2; }
  const packet = await readJson(args["--packet"]); const verification = await readJson(args["--verification"]);
  if (packet.error || verification.error) { writeResult(false, [packet.error ?? verification.error]); return 2; }
  let retry;
  if (args["--retry-context"]) { const source = await readJson(args["--retry-context"]); if (source.error) { writeResult(false, [source.error]); return 2; } retry = source.value; }
  const errors = validateWorkPacket(packet.value);
  if (!errors.length) errors.push(...validateVerification(verification.value, packet.value));
  if (!errors.length) {
    if (packet.value.delivery.attempt === 1 && retry !== undefined) issue(errors, "retry", "unexpected_retry_context");
    if (packet.value.delivery.attempt > 1 && retry === undefined) issue(errors, "retry", "prior_failure_required");
    if (retry !== undefined && packet.value.delivery.attempt > 1) errors.push(...validateRetryContext(retry, packet.value.delivery.attempt - 1));
  }
  if (!errors.length) {
    try {
      const options = { cwd: process.cwd(), packetPath: assertedPath(process.cwd(), args["--packet"]), verificationPath: assertedPath(process.cwd(), args["--verification"]), baseSha: args["--base-sha"], headSha: args["--head-sha"] };
      if (retry !== undefined && !retryContextPathMatches(process.cwd(), args["--retry-context"], packet.value)) issue(errors, "retry", "retry_path_mismatch");
      if (!errors.length) {
        const result = validateCommittedVerification({ ...options, expected: committedContext(options), ...(retry !== undefined ? { retry } : {}) });
        errors.push(...result.errors);
        if (result.verification?.verdict === "FAIL") issue(errors, "verdict", "verifier_failed");
      }
    } catch { issue(errors, "git", "immutable_evidence_invalid"); }
  }
  if (!errors.length) errors.push(...capabilityUnavailable());
  writeResult(false, errors, { authenticated: false, authorized: false });
  return 1;
});
