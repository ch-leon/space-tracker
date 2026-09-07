import { validateWorkPacket } from "./lib/contracts.mjs";
import { readJson, writeResult, execute, MAX_INPUT_SIZE } from "./lib/cli.mjs";
export { MAX_INPUT_SIZE };

const USAGE = "Usage: node scripts/delivery/validate-work-packet.mjs WORK_PACKET_JSON";
execute(async () => {
  const args = process.argv.slice(2);
  const path = args.length === 1 && !args[0].startsWith("-") ? args[0]
    : args.length === 2 && args[0] === "--" ? args[1] : null;
  if (path === null) { process.stderr.write(`${USAGE}\n`); return 2; }
  // Preserve the standalone packet gate's legacy regular-file symlink policy;
  // the shared descriptor reader still bounds bytes and rejects swaps and FIFOs.
  const packet = await readJson(path, { allowSymlinks: true });
  if (packet.error) { writeResult(false, [packet.error]); return 2; }
  const errors = validateWorkPacket(packet.value);
  writeResult(!errors.length, errors);
  return errors.length ? 1 : 0;
});
