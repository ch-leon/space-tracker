import { readFile, stat } from "node:fs/promises";
import { validateReceipt } from "./lib/contracts.mjs";

const USAGE = "Usage: node scripts/delivery/validate-receipt.mjs --receipt RECEIPT_JSON --packet WORK_PACKET_JSON";

/** Maximum UTF-8 input file size accepted by this local delivery gate. */
export const MAX_INPUT_SIZE = 1_048_576;

function writeResult(valid, errors = []) {
  process.stdout.write(`${JSON.stringify({ valid, ...(valid ? {} : { errors }) })}\n`);
}

function writeInputError(code, message) {
  writeResult(false, [{ path: "$", code, message }]);
}

async function readJson(path) {
  let metadata;
  try {
    metadata = await stat(path);
  } catch {
    return { error: { path: "$", code: "input_unreadable", message: "Unable to read the JSON input file." } };
  }
  if (!metadata.isFile()) {
    return { error: { path: "$", code: "input_not_regular", message: "Input path must name a regular file." } };
  }
  if (metadata.size > MAX_INPUT_SIZE) {
    return { error: { path: "$", code: "input_too_large", message: "Input file exceeds the 1 MiB limit." } };
  }

  let contents;
  try {
    contents = await readFile(path, "utf8");
  } catch {
    return { error: { path: "$", code: "input_unreadable", message: "Unable to read the JSON input file." } };
  }
  try {
    return { value: JSON.parse(contents) };
  } catch {
    return { error: { path: "$", code: "invalid_json", message: "Input is not valid JSON." } };
  }
}

function parseArgs(args) {
  if (args.length === 0) return null;
  const values = {};
  for (let index = 0; index < args.length; index += 1) {
    const flag = args[index];
    if (flag !== "--receipt" && flag !== "--packet") return null;
    if (Object.hasOwn(values, flag) || index + 1 >= args.length) {
      return null;
    }
    values[flag] = args[index + 1];
    index += 1;
  }
  if (!Object.hasOwn(values, "--receipt") || !Object.hasOwn(values, "--packet")) return null;
  return values;
}

async function main() {
  const values = parseArgs(process.argv.slice(2));
  if (values === null) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }

  const receiptResult = await readJson(values["--receipt"]);
  if (receiptResult.error) {
    writeResult(false, [receiptResult.error]);
    return 2;
  }
  const packetResult = await readJson(values["--packet"]);
  if (packetResult.error) {
    writeResult(false, [packetResult.error]);
    return 2;
  }

  const errors = validateReceipt(receiptResult.value, packetResult.value);
  if (errors.length > 0) {
    writeResult(false, errors);
    return 1;
  }
  writeResult(true);
  return 0;
}

main().then((code) => {
  process.exitCode = code;
}).catch(() => {
  writeInputError("input_error", "Unable to validate the JSON input.");
  process.exitCode = 2;
});
