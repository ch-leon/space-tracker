import { validateWorkPacket } from "./lib/contracts.mjs";
import { validateCancellation } from "./lib/cancellation.mjs";
import { artifactPath, issue } from "./lib/evidence.mjs";
import { assertedPath } from "./lib/provenance.mjs";
import { execute, parseArgs, readJson, writeResult } from "./lib/cli.mjs";

const USAGE = "Usage: node scripts/delivery/validate-cancellation.mjs --packet WORK_PACKET_JSON --cancellation CANCELLATION_JSON";
execute(async () => {
  const args = parseArgs(process.argv.slice(2), ["--packet", "--cancellation"]);
  if (!args) { process.stderr.write(`${USAGE}\n`); return 2; }
  const packet = await readJson(args["--packet"]); const cancellation = await readJson(args["--cancellation"]);
  if (packet.error || cancellation.error) { writeResult(false, [packet.error ?? cancellation.error]); return 2; }
  const errors = validateWorkPacket(packet.value);
  if (!errors.length) {
    try {
      const path = assertedPath(process.cwd(), args["--cancellation"]);
      if (assertedPath(process.cwd(), args["--packet"]) !== artifactPath(packet.value, "work-packet.json")) issue(errors, "packetPath", "attempt_path_mismatch");
      errors.push(...validateCancellation(cancellation.value, packet.value, { artifactPath: path }));
    } catch { issue(errors, "artifactPath", "attempt_path_mismatch"); }
  }
  writeResult(!errors.length, errors, { authenticated: false, authorized: false, validation: "static" });
  return errors.length ? 1 : 0;
});
