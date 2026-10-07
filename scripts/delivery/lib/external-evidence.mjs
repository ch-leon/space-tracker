import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SHA = /^[0-9a-f]{40}$/;
const VERSION = /^[0-9a-f]{64}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const ANY_PACKET = /^delivery\/runs\/[^/]+\/work-packet\.json$/;
const SAFE_PACKET = /^delivery\/runs\/([0-9a-f]{64})-attempt-([1-9][0-9]*)\/work-packet\.json$/;
const VERIFICATION = /^delivery\/runs\/[^/]+\/verification\.json$/;
const RETRY = /^delivery\/runs\/[^/]+\/retry-context\.json$/;
const LIMIT = 1_048_576;

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  return 1;
};

export function realValidatorPath() {
  return fileURLToPath(new URL("../validate-verification.mjs", import.meta.url));
}

export function evidenceRefName(productHead, ticketVersion, attempt) {
  if (!SHA.test(productHead) || !VERSION.test(ticketVersion) || !Number.isSafeInteger(attempt) || attempt < 1) return null;
  return `refs/delivery-evidence/${productHead}/${ticketVersion}-attempt-${attempt}`;
}

export function classifyDeliveryRoute(changedPaths, { headRef } = {}) {
  if (typeof headRef !== "string" || !headRef || headRef !== headRef.trim()) return "fail";
  if (!headRef.startsWith("leon/pp-")) return "skip";
  if (!Array.isArray(changedPaths) || changedPaths.some((path) => typeof path !== "string")) return "fail";
  const packets = changedPaths.filter((path) => ANY_PACKET.test(path));
  const safePackets = changedPaths.filter((path) => SAFE_PACKET.test(path));
  const verifications = changedPaths.filter((path) => VERIFICATION.test(path));
  const retries = changedPaths.filter((path) => RETRY.test(path));
  if (packets.length === 0 && verifications.length === 0 && retries.length === 0) return "in-pr";
  if (packets.length === 1 && safePackets.length === 1 && verifications.length === 0 && retries.length === 0) return "external";
  if (packets.length === 1 && safePackets.length === 1 && verifications.length > 0) return "in-pr";
  return "fail";
}

export function assertRouteRunner(route, runner) {
  if (route === "in-pr" && runner === "self-hosted-mac") return { ok: true };
  if (route === "external" && runner === "github-hosted") return { ok: true };
  if (route === "in-pr") return { ok: false, message: "Fail closed: in-PR evidence path must not run on the GitHub-hosted runner." };
  if (route === "external") return { ok: false, message: "Fail closed: external-evidence path must not run on the self-hosted Mac runner." };
  return { ok: false, message: "Fail closed: ambiguous delivery-verification route." };
}

export function externalValidationArgs({ packetPath, baseSha, headSha, attempt }) {
  const args = [
    "scripts/delivery/validate-verification.mjs",
    "--packet", packetPath,
    "--verification", packetPath.replace(/work-packet\.json$/, "verification.json"),
    "--base-sha", baseSha,
    "--head-sha", headSha,
  ];
  if (attempt > 1) args.push("--retry-context", packetPath.replace(/work-packet\.json$/, "retry-context.json"));
  return args;
}

function gitEnv(env) {
  return { ...env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0", GIT_NO_REPLACE_OBJECTS: "1" };
}

function gitResult(cwd, args, env, encoding) {
  return spawnSync("git", ["--no-replace-objects", ...args], {
    cwd, env: gitEnv(env), encoding, maxBuffer: LIMIT + 1, timeout: 20000, stdio: ["ignore", "pipe", "pipe"],
  });
}

function gitText(cwd, args, env) {
  const result = gitResult(cwd, args, env, "utf8");
  if (result.status !== 0) throw new Error("git failed");
  return result.stdout;
}

function gitBytes(cwd, args, env) {
  const result = gitResult(cwd, args, env);
  if (result.status !== 0 || result.stdout.length > LIMIT) throw new Error("git failed");
  return result.stdout;
}

function changedPaths(cwd, base, head, env) {
  return gitText(cwd, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, head], env).split("\0").filter(Boolean);
}

function sameNames(actual, expected) {
  return actual.length === expected.length && expected.every((name) => actual.includes(name));
}

function fetchEvidenceRef(cwd, ref, env) {
  let origin = "";
  try { origin = gitText(cwd, ["remote", "get-url", "origin"], env).trim(); } catch { throw new Error("missing"); }
  const token = typeof env.GITHUB_TOKEN === "string" && env.GITHUB_TOKEN ? env.GITHUB_TOKEN : "";
  const args = ["fetch", "--no-tags", "origin", `${ref}:${ref}`];
  if (/^https:\/\//i.test(origin) && token) args.unshift("-c", `http.extraheader=AUTHORIZATION: bearer ${token}`);
  const result = gitResult(cwd, args, env, "utf8");
  if (result.status !== 0) throw new Error("missing");
}

function evidenceEntries(cwd, ref, env) {
  const raw = gitBytes(cwd, ["ls-tree", "-r", "-z", ref], env);
  return raw.toString("utf8").split("\0").filter(Boolean).map((line) => {
    const match = /^(\d+) (blob|commit) ([0-9a-f]{40})\t(.+)$/.exec(line);
    if (!match || match[1] !== "100644" || match[2] !== "blob" || match[4].includes("/") || match[4].includes("\\")) throw new Error("binding");
    return match[4];
  });
}

function readManifest(cwd, ref, env) {
  let manifest;
  try { manifest = JSON.parse(gitBytes(cwd, ["show", `${ref}:manifest.json`], env).toString("utf8")); }
  catch { return null; }
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) return null;
  const keys = Object.keys(manifest).sort();
  if (keys.join(",") !== "attempt,files,productHead,ticketVersion") return null;
  if (!manifest.files || typeof manifest.files !== "object" || Array.isArray(manifest.files)) return null;
  return manifest;
}

function writeBoundFile(cwd, relativePath, bytes) {
  if (typeof relativePath !== "string" || !/^[A-Za-z0-9._/-]+$/.test(relativePath) || relativePath.split("/").some((part) => !part || part === "." || part === "..")) throw new Error("escape");
  const root = realpathSync(cwd);
  const destination = resolve(root, relativePath);
  const stayed = relative(root, destination);
  if (stayed.startsWith("..") || isAbsolute(stayed)) throw new Error("escape");
  mkdirSync(dirname(destination), { recursive: true });
  const parent = realpathSync(dirname(destination));
  if (parent !== root && !parent.startsWith(`${root}${sep}`)) throw new Error("escape");
  if (existsSync(destination) && lstatSync(destination).isSymbolicLink()) throw new Error("escape");
  writeFileSync(destination, bytes);
  if (!readFileSync(destination).equals(bytes)) throw new Error("materialize");
}

export function classifyCommand(env = process.env, cwd = process.cwd()) {
  const base = env.DELIVERY_BASE_SHA;
  const head = env.DELIVERY_HEAD_SHA;
  if (!SHA.test(base ?? "") || !SHA.test(head ?? "")) return fail("Fail closed: invalid product base or head.");
  let changed;
  try { changed = changedPaths(cwd, base, head, env); }
  catch { return fail("Fail closed: ambiguous delivery-verification route."); }
  const route = classifyDeliveryRoute(changed, { headRef: env.DELIVERY_HEAD_REF });
  process.stdout.write(`${route}\n`);
  return 0;
}

export function externalGateCommand(env = process.env, cwd = process.cwd()) {
  const base = env.DELIVERY_BASE_SHA;
  const head = env.DELIVERY_HEAD_SHA;
  if (!SHA.test(base ?? "") || !SHA.test(head ?? "")) return fail("Fail closed: invalid product base or head.");
  let changed;
  try { changed = changedPaths(cwd, base, head, env); }
  catch { return fail("Fail closed: ambiguous delivery-verification route."); }
  const route = classifyDeliveryRoute(changed, { headRef: env.DELIVERY_HEAD_REF });
  const decision = assertRouteRunner(route, env.DELIVERY_RUNNER);
  if (!decision.ok) return fail(decision.message);
  if (route !== "external") return fail("Fail closed: ambiguous delivery-verification route.");
  const packetPath = changed.find((path) => SAFE_PACKET.test(path));
  const match = SAFE_PACKET.exec(packetPath);
  const pathVersion = match[1];
  const pathAttempt = Number(match[2]);
  let packet;
  try { packet = JSON.parse(gitBytes(cwd, ["show", `${head}:${packetPath}`], env).toString("utf8")); }
  catch { return fail("Fail closed: external evidence packet binding mismatch."); }
  const ticketVersion = packet?.ticket?.version;
  const attempt = packet?.delivery?.attempt;
  if (ticketVersion !== pathVersion) return fail("Fail closed: external evidence ticket version mismatch.");
  if (attempt !== pathAttempt) return fail("Fail closed: external evidence attempt mismatch.");
  const ref = evidenceRefName(head, ticketVersion, attempt);
  if (!ref) return fail("Fail closed: external evidence packet binding mismatch.");
  try { fetchEvidenceRef(cwd, ref, env); gitText(cwd, ["rev-parse", "--verify", "--end-of-options", `${ref}^{commit}`], env); }
  catch { return fail("Fail closed: external evidence ref missing."); }
  let names;
  try { names = evidenceEntries(cwd, ref, env).sort(); }
  catch { return fail("Fail closed: external evidence binding rejected."); }
  const expectedNames = attempt > 1
    ? ["manifest.json", "retry-context.json", "verification.json"]
    : ["manifest.json", "verification.json"];
  if (!sameNames(names, expectedNames)) {
    if (expectedNames.some((name) => !names.includes(name))) return fail("Fail closed: external evidence required file missing.");
    return fail("Fail closed: external evidence binding rejected.");
  }
  const manifest = readManifest(cwd, ref, env);
  if (!manifest) return fail("Fail closed: external evidence binding rejected.");
  if (manifest.productHead !== head) return fail("Fail closed: external evidence product head mismatch.");
  if (manifest.ticketVersion !== ticketVersion) return fail("Fail closed: external evidence ticket version mismatch.");
  if (manifest.attempt !== attempt) return fail("Fail closed: external evidence attempt mismatch.");
  const expectedFiles = attempt > 1 ? ["retry-context.json", "verification.json"] : ["verification.json"];
  const fileKeys = Object.keys(manifest.files).sort();
  if (!sameNames(fileKeys, expectedFiles)) return fail("Fail closed: external evidence required file missing.");
  const bound = new Map();
  for (const name of expectedFiles) {
    const digest = manifest.files[name];
    if (typeof digest !== "string" || !DIGEST.test(digest)) return fail("Fail closed: external evidence digest mismatch.");
    let bytes;
    try { bytes = gitBytes(cwd, ["show", `${ref}:${name}`], env); }
    catch { return fail("Fail closed: external evidence required file missing."); }
    if (createHash("sha256").update(bytes).digest("hex") !== digest) return fail("Fail closed: external evidence digest mismatch.");
    bound.set(name, bytes);
  }
  const args = externalValidationArgs({ packetPath, baseSha: base, headSha: head, attempt });
  const verificationPath = args[args.indexOf("--verification") + 1];
  const retryPath = attempt > 1 ? args[args.indexOf("--retry-context") + 1] : null;
  try {
    writeBoundFile(cwd, verificationPath, bound.get("verification.json"));
    if (attempt > 1) writeBoundFile(cwd, retryPath, bound.get("retry-context.json"));
  } catch { return fail("Fail closed: external evidence could not be loaded."); }
  // Digest binding is not the gate. Pass only when the real validator exits 0.
  const result = spawnSync(process.execPath, [realValidatorPath(), ...args.slice(1)], { cwd, stdio: "inherit" });
  return result.status === 0 ? 0 : (result.status ?? 1);
}

export function main(argv = process.argv.slice(2)) {
  if (argv.length === 1 && argv[0] === "--classify") return classifyCommand();
  if (argv.length === 1 && argv[0] === "--external-gate") return externalGateCommand();
  process.stderr.write("Usage: node scripts/delivery/lib/external-evidence.mjs --classify|--external-gate\n");
  return 2;
}

if (process.argv[1]?.endsWith("/external-evidence.mjs") || process.argv[1]?.endsWith("\\external-evidence.mjs")) process.exit(main());
