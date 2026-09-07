import { constants, lstatSync } from "node:fs";
import { open } from "node:fs/promises";
import { resolve, parse, join } from "node:path";

export const MAX_INPUT_SIZE = 1_048_576;
export function writeResult(valid, errors = [], fields = {}) {
  process.stdout.write(`${JSON.stringify({ valid, ...(valid ? {} : { errors }), ...fields })}\n`);
}
export function inputError(code, message) { return { path: "$", code, message }; }
export function parseArgs(args, required, optional = []) {
  const values = {};
  for (let index = 0; index < args.length; index += 2) {
    const flag = args[index];
    if (![...required, ...optional].includes(flag) || Object.hasOwn(values, flag) || typeof args[index + 1] !== "string" || !args[index + 1].length || args[index + 1].startsWith("--")) return null;
    values[flag] = args[index + 1];
  }
  return required.every((flag) => Object.hasOwn(values, flag)) ? values : null;
}
function hasSymlink(path) {
  const absolute = resolve(path); let cursor = parse(absolute).root;
  for (const part of absolute.slice(cursor.length).split("/")) { cursor = join(cursor, part); if (lstatSync(cursor).isSymbolicLink()) return true; }
  return false;
}
export async function readJson(path, { allowSymlinks = false } = {}) {
  let handle;
  try {
    const meta = lstatSync(path);
    if ((!allowSymlinks && hasSymlink(path)) || (!meta.isFile() && !(allowSymlinks && meta.isSymbolicLink()))) return { error: inputError("input_not_regular", "Input path must name a regular file.") };
    handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK | (allowSymlinks ? 0 : constants.O_NOFOLLOW));
    const metadata = await handle.stat();
    if (!metadata.isFile()) return { error: inputError("input_not_regular", "Input path must name a regular file.") };
    if (metadata.size > MAX_INPUT_SIZE) return { error: inputError("input_too_large", "Input file exceeds the 1 MiB limit.") };
    const buffer = Buffer.alloc(MAX_INPUT_SIZE + 1);
    let length = 0;
    while (length < buffer.length) { const { bytesRead } = await handle.read(buffer, length, buffer.length - length, null); if (!bytesRead) break; length += bytesRead; }
    if (length > MAX_INPUT_SIZE) return { error: inputError("input_too_large", "Input file exceeds the 1 MiB limit.") };
    const bytes = buffer.subarray(0, length);
    try { return { value: JSON.parse(bytes.toString("utf8")), bytes }; }
    catch { return { error: inputError("invalid_json", "Input is not valid JSON.") }; }
  } catch { return { error: inputError("input_unreadable", "Unable to read the JSON input file.") }; }
  finally { await handle?.close(); }
}
export function execute(main) {
  main().then((code) => { process.exitCode = code; }).catch(() => {
    writeResult(false, [inputError("input_error", "Unable to validate the JSON input.")]); process.exitCode = 2;
  });
}
