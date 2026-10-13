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
  if ((route === "in-pr" || route === "external") && runner === "self-hosted-mac") return { ok: true };
  if (route === "in-pr") return { ok: false, message: "Fail closed: in-PR evidence path must not run on the GitHub-hosted runner." };
  if (route === "external") return { ok: false, message: "Fail closed: external-evidence path must run on the self-hosted Mac runner." };
  return { ok: false, message: "Fail closed: ambiguous delivery-verification route." };
}

export function externalValidationArgs({ packetPath, baseSha, headSha, attempt }) {
  const args = [
    "scripts/delivery/validate-verification.mjs",
    "--packet", packetPath,
    "--verification", packetPath.replace(/work-packet\.json$/, "verification.json"),
    "--base-sha", baseSha,
    "--head-sha", headSha,
    "--external-evidence", "bound",
  ];
  if (attempt > 1) args.push("--retry-context", packetPath.replace(/work-packet\.json$/, "retry-context.json"));
  return args;
}
