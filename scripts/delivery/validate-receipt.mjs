import { canonicalJson, validateReceipt, validateWorkPacket } from "./lib/contracts.mjs";
import { SHA, DIGEST, sha256, issue } from "./lib/evidence.mjs";
import { assertedPath, retryContextPathMatches, committedContext, validateCommittedReceipt, validateRetryContext, capabilityUnavailable } from "./lib/provenance.mjs";
import { execute, parseArgs, readJson, writeResult, inputError, MAX_INPUT_SIZE } from "./lib/cli.mjs";
export { MAX_INPUT_SIZE };

const USAGE = "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON [--verification VERIFICATION_JSON --verification-head VERIFICATION_HEAD_SHA --receipt-sha256 RECEIPT_SHA256] [--retry-context RETRY_JSON]";
execute(async () => {
  const args = parseArgs(process.argv.slice(2), ["--receipt", "--packet"], ["--verification", "--verification-head", "--receipt-sha256", "--retry-context"]);
  if (!args || new Set(["--verification", "--verification-head", "--receipt-sha256"].map((flag) => Boolean(args[flag]))).size !== 1) { process.stderr.write(`${USAGE}\n`); return 2; }
  if (args["--verification-head"] && !SHA.test(args["--verification-head"])) { writeResult(false, [inputError("invalid_commit", "Expected immutable 40-character Git commits.")]); return 2; }
  if (args["--receipt-sha256"] && !DIGEST.test(args["--receipt-sha256"])) { writeResult(false, [inputError("invalid_digest", "Expected a lowercase SHA-256 digest.")]); return 2; }
  // Legacy non-terminal receipts retain regular-file symlink compatibility.
  const receipt = await readJson(args["--receipt"], { allowSymlinks: !args["--receipt-sha256"] });
  if (receipt.error) { writeResult(false, [receipt.error]); return 2; }
  const terminal = receipt.value?.status === "Passed";
  if (terminal && receipt.symlinked) { writeResult(false, [inputError("input_not_regular", "Input path must name a regular file.")]); return 2; }
  const packet = await readJson(args["--packet"], { allowSymlinks: !terminal });
  if (packet.error) { writeResult(false, [packet.error]); return 2; }
  let retry;
  if (args["--retry-context"]) { const source = await readJson(args["--retry-context"]); if (source.error) { writeResult(false, [source.error]); return 2; } retry = source.value; }
  let verification = null;
  if (args["--verification"]) {
    const source = await readJson(args["--verification"]);
    if (source.error) { writeResult(false, [source.error]); return 2; }
    verification = source.value;
  }
  const errors = validateWorkPacket(packet.value);
  if (!errors.length) errors.push(...validateReceipt(receipt.value, packet.value, verification));
  if (!errors.length) {
    if (retry !== undefined && (!terminal || packet.value.delivery.attempt === 1)) issue(errors, "retry", "unexpected_retry_context");
    if (terminal && packet.value.delivery.attempt > 1 && retry === undefined) issue(errors, "retry", "prior_failure_required");
    if (retry !== undefined && terminal && packet.value.delivery.attempt > 1) errors.push(...validateRetryContext(retry, packet.value.delivery.attempt - 1));
  }
  if (!errors.length && terminal) {
    if (receipt.bytes.toString("utf8") !== canonicalJson(receipt.value) || sha256(receipt.bytes) !== args["--receipt-sha256"]) issue(errors, "receipt", "receipt_binding_mismatch");
  }
  if (!errors.length && terminal) {
    try {
      const options = { cwd: process.cwd(), packetPath: assertedPath(process.cwd(), args["--packet"]), verificationPath: assertedPath(process.cwd(), args["--verification"]), baseSha: packet.value.project.baseCommit, headSha: args["--verification-head"] };
      if (retry !== undefined && !retryContextPathMatches(process.cwd(), args["--retry-context"], packet.value)) issue(errors, "retry", "retry_path_mismatch");
      if (!errors.length) errors.push(...validateCommittedReceipt({ ...options, expected: committedContext(options), ...(retry !== undefined ? { retry } : {}), receipt: receipt.value, receiptJson: receipt.bytes.toString("utf8"), receiptSha256: args["--receipt-sha256"], pr: null, protectedBaseRef: `refs/remotes/origin/${packet.value.project.baseBranch}` }).errors);
    } catch { issue(errors, "git", "immutable_evidence_invalid"); }
    if (!errors.length) errors.push(...capabilityUnavailable());
  }
  writeResult(!errors.length, errors, terminal ? { authenticated: false, authorized: false } : {});
  return errors.length ? 1 : 0;
});
