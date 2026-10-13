import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import packetFixture from "../fixtures/valid-work-packet.json" with { type: "json" };
import { canonicalJson, dispatchIdFor, ticketVersion } from "../lib/contracts.mjs";
import { validateManualPilotPacket } from "../lib/manual-pilot.mjs";

function packet(overrides = {}) {
  const value = structuredClone(packetFixture);
  value.project.name = "Space Tracker";
  value.project.notionUrl = "https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac";
  value.delivery.environment = overrides.environment ?? "Local";
  value.delivery.risk = overrides.risk ?? "Medium";
  value.delivery.rollbackPolicy = overrides.rollbackPolicy ?? value.delivery.rollbackPolicy;
  value.intent.inScope = overrides.inScope ?? ["src/lib/example.ts", "src/lib/example.test.ts"];
  value.intent.outcome = overrides.outcome ?? "Show the climb summary in the local application";
  value.intent.context = overrides.context ?? "A small local product change";
  value.intent.acceptanceCriteria = overrides.acceptanceCriteria ?? value.intent.acceptanceCriteria;
  value.ticket.version = ticketVersion(value);
  value.dispatchId = dispatchIdFor(value);
  return value;
}

const codes = (value) => validateManualPilotPacket(value).map(({ path, code }) => `${path}:${code}`);

test("manual pilot accepts a valid small Local packet with exact implementation paths", () => {
  assert.deepEqual(validateManualPilotPacket(packet()), []);
});

test("manual pilot rejects non-exact, duplicate, and delivery-artifact paths", () => {
  const cases = [
    ["Add src/lib/example.ts", "intent.inScope[0]:manual_path_invalid"],
    ["src/**/*.ts", "intent.inScope[0]:manual_path_invalid"],
    ["/src/lib/example.ts", "intent.inScope[0]:manual_path_invalid"],
    ["src\\lib\\example.ts", "intent.inScope[0]:manual_path_invalid"],
    ["src/../example.ts", "intent.inScope[0]:manual_path_invalid"],
    ["src/lib/", "intent.inScope[0]:manual_path_invalid"],
    ["src/lib", "intent.inScope[0]:manual_path_invalid"],
    ["delivery/runs/example/work-packet.json", "intent.inScope[0]:manual_delivery_artifact"],
    [".agent-loop/runs/example/report.md", "intent.inScope[0]:manual_delivery_artifact"],
  ];

  for (const [path, expected] of cases) {
    assert.ok(codes(packet({ inScope: [path] })).includes(expected), path);
  }

  assert.ok(codes(packet({ inScope: ["src/lib/example.ts", "src/lib/example.ts"] }))
    .includes("intent.inScope[1]:manual_path_duplicate"));
});

test("manual pilot accepts larger packets when exact paths remain explicit", () => {
  const inScope = Array.from({ length: 13 }, (_, index) => `src/lib/example-${index}.ts`);
  assert.deepEqual(validateManualPilotPacket(packet({ inScope })), []);
});

test("manual pilot rejects non-Local packets and accepts declared High-risk repository work", () => {
  assert.ok(codes(packet({ environment: "Preview" })).includes("delivery.environment:manual_environment_not_local"));
  assert.deepEqual(validateManualPilotPacket(packet({ risk: "High" })), []);
});

test("manual pilot accepts only the Cursor-bound v1 packet contract", () => {
  const value = packet();
  value.contractVersion = 2;
  delete value.delivery.executor;
  value.ticket.version = ticketVersion(value);
  value.dispatchId = dispatchIdFor(value);
  assert.ok(codes(value).includes("contractVersion:manual_contract_version_not_allowed"));
});

test("manual pilot binds the packet to the exact Space Tracker Notion project", () => {
  const value = packet();
  value.project.notionUrl = "https://app.notion.com/p/unrelated-project";
  value.ticket.version = ticketVersion(value);
  value.dispatchId = dispatchIdFor(value);
  assert.ok(codes(value).includes("project.notionUrl:manual_project_not_allowed"));

  const renamed = packet();
  renamed.project.name = "Other Project";
  renamed.ticket.version = ticketVersion(renamed);
  renamed.dispatchId = dispatchIdFor(renamed);
  assert.ok(codes(renamed).includes("project.name:manual_project_not_allowed"));
});

test("manual pilot preserves declared risk instead of inferring it from paths", () => {
  assert.deepEqual(validateManualPilotPacket(packet({ risk: "Low", inScope: ["src/lib/example.ts"] })), []);
  assert.deepEqual(validateManualPilotPacket(packet({ risk: "Low", inScope: ["docs/example.md"] })), []);
});

test("manual pilot accepts exact high-risk repository paths for separately gated review", () => {
  for (const path of [
    ".github/workflows/ci.yml",
    "supabase/config.toml",
    "db/migrations/001.sql",
    "src/auth/session.ts",
    "src/lib/rls-policy.ts",
    "src/payments/checkout.ts",
    "vercel.json",
  ]) {
    assert.deepEqual(validateManualPilotPacket(packet({ risk: "High", inScope: [path] })), [], path);
  }
});

test("manual pilot still rejects secret-bearing and credential paths", () => {
  for (const path of [
    ".env.local",
    "config/secrets.json",
    "config/credentials.json",
    "config/secrets-store.ts",
    "src/credentials-helper.ts",
  ]) {
    assert.ok(codes(packet({ risk: "High", inScope: [path] }))
      .includes("intent.inScope[0]:manual_sensitive_path"), path);
  }
});

test("manual pilot rejects excluded remote or production actions declared as intent", () => {
  for (const outcome of [
    "Deploy the application to production",
    "Create a new hosted cloud resource",
    "Rotate the API credential",
    "Delete the remote database",
    "Call an external API",
    "Use a cloud service",
    "Send data to a third party",
    "Send an email to the family",
    "Send a Slack notification",
    "Publish a release",
    "Force-push the branch",
    "Change account permissions",
    "Grant repository permission",
    "Create a new service account",
  ]) {
    assert.ok(codes(packet({ outcome })).includes("intent.outcome:manual_action_excluded"), outcome);
  }
});

test("manual pilot rejects outward actions declared in rollback policy", () => {
  assert.ok(codes(packet({ rollbackPolicy: "Force-push the rollback branch" }))
    .includes("delivery.rollbackPolicy:manual_action_excluded"));
});

test("manual pilot CLI validates one packet and has an exact fail-closed usage", () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "manual-pilot-packet-")));
  const path = join(cwd, "packet.json");
  const script = join(import.meta.dirname, "../validate-manual-pilot.mjs");
  try {
    writeFileSync(path, canonicalJson(packet()));
    const accepted = spawnSync(process.execPath, [script, "--packet", path], { cwd, encoding: "utf8" });
    assert.equal(accepted.status, 0, accepted.stderr);
    assert.deepEqual(JSON.parse(accepted.stdout), { valid: true });

    const usage = spawnSync(process.execPath, [script, "--packet"], { cwd, encoding: "utf8" });
    assert.equal(usage.status, 2);
    assert.equal(usage.stdout, "");
    assert.equal(usage.stderr, "Usage: node scripts/delivery/validate-manual-pilot.mjs --packet WORK_PACKET_JSON\n");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
