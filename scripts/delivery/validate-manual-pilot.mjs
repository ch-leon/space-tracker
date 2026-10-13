import { readJson, writeResult, execute } from "./lib/cli.mjs";
import { validateManualPilotPacket } from "./lib/manual-pilot.mjs";

const USAGE = "Usage: node scripts/delivery/validate-manual-pilot.mjs --packet WORK_PACKET_JSON";

execute(async () => {
  const args = process.argv.slice(2);
  const path = args.length === 2 && args[0] === "--packet" && !args[1].startsWith("--") ? args[1] : null;
  if (path === null) { process.stderr.write(`${USAGE}\n`); return 2; }
  const packet = await readJson(path);
  if (packet.error) { writeResult(false, [packet.error]); return 2; }
  const errors = validateManualPilotPacket(packet.value);
  writeResult(!errors.length, errors);
  return errors.length ? 1 : 0;
});
