import { constants, lstatSync, statSync, openSync, fstatSync, readSync, closeSync } from "node:fs";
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
function pathSnapshot(path) {
  const absolute = resolve(path); let cursor = parse(absolute).root; const entries = [];
  for (const part of absolute.slice(cursor.length).split("/")) { cursor = join(cursor, part); entries.push(lstatSync(cursor, { bigint: true })); }
  return entries;
}
function failure(code, message) { return Object.assign(new Error(message), { code }); }
const regularError = () => failure("input_not_regular", "Input path must name a regular file.");
const sizeError = () => failure("input_too_large", "Input file exceeds the 1 MiB limit.");
const mutableError = () => failure("input_changed", "Input file changed during the bounded read.");
const sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino && a.mode === b.mode;
const sameMetadata = (a, b) => sameIdentity(a, b) && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;

// A single bounded descriptor read shared by operational inputs and committed-byte comparison.
export function readBoundedBytes(path, { allowSymlinks = false } = {}) {
  let fd;
  try {
    const pathsBefore = pathSnapshot(path); const symlinked = pathsBefore.some((entry) => entry.isSymbolicLink());
    if ((!allowSymlinks && symlinked) || (!pathsBefore.at(-1).isFile() && !(allowSymlinks && pathsBefore.at(-1).isSymbolicLink()))) throw regularError();
    const before = statSync(path, { bigint: true });
    fd = openSync(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | (allowSymlinks ? 0 : (constants.O_NOFOLLOW ?? 0)));
    const metadata = fstatSync(fd, { bigint: true });
    if (!metadata.isFile()) throw regularError();
    if (!sameMetadata(before, metadata)) throw mutableError();
    if (metadata.size > BigInt(MAX_INPUT_SIZE)) throw sizeError();
    const buffer = Buffer.alloc(MAX_INPUT_SIZE + 1);
    let length = 0;
    while (length < buffer.length) { const bytesRead = readSync(fd, buffer, length, buffer.length - length, length); if (!bytesRead) break; length += bytesRead; }
    const after = fstatSync(fd, { bigint: true }); const pathsAfter = pathSnapshot(path);
    if (length > MAX_INPUT_SIZE || after.size > BigInt(MAX_INPUT_SIZE)) throw sizeError();
    if (!sameMetadata(metadata, after) || BigInt(length) !== after.size || !sameMetadata(after, statSync(path, { bigint: true }))
      || pathsBefore.length !== pathsAfter.length || pathsBefore.some((entry, index) => !sameIdentity(entry, pathsAfter[index]))) throw mutableError();
    // Same-size overwrites can share coarse mtime/ctime; re-read and compare bytes.
    const verify = Buffer.alloc(length);
    let verified = 0;
    while (verified < length) {
      const bytesRead = readSync(fd, verify, verified, length - verified, verified);
      if (!bytesRead) break;
      verified += bytesRead;
    }
    if (verified !== length || !buffer.subarray(0, length).equals(verify)) throw mutableError();
    return { bytes: buffer.subarray(0, length), symlinked };
  } finally { if (fd !== undefined) closeSync(fd); }
}
export async function readJson(path, options = {}) {
  try {
    const source = readBoundedBytes(path, options);
    try { return { value: JSON.parse(source.bytes.toString("utf8")), ...source }; }
    catch { return { error: inputError("invalid_json", "Input is not valid JSON.") }; }
  } catch (error) {
    const allowed = ["input_not_regular", "input_too_large", "input_changed"];
    return { error: allowed.includes(error.code) ? inputError(error.code, error.message) : inputError("input_unreadable", "Unable to read the JSON input file.") };
  }
}
export function execute(main) {
  main().then((code) => { process.exitCode = code; }).catch(() => {
    writeResult(false, [inputError("input_error", "Unable to validate the JSON input.")]); process.exitCode = 2;
  });
}
