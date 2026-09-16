import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const skillUrl = new URL("../../../.agents/skills/manual-notion-pilot/SKILL.md", import.meta.url);
const agentsUrl = new URL("../../../AGENTS.md", import.meta.url);
const strictSkillUrl = new URL("../../../.agents/skills/claim-and-dispatch/SKILL.md", import.meta.url);
const operatorUrl = new URL("../../../docs/operations/grok-portfolio/operator-quickstart.md", import.meta.url);

test("manual pilot is an explicit serialized PP-4 and PP-9 exception", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "https://app.notion.com/p/3d60870d4c4481b18598ceeb1980908f",
    "https://app.notion.com/p/3dc0870d4c4481139595d6b2f141d212",
    "one current interactive Delivery Manager invocation",
    "No schedule, routine, parallel trigger, or auto routing",
    "kill switch is exactly `OFF`",
    "canonical Leon Notion user",
    "no active Space Tracker Delivery Run",
    "Local documentation-only",
    "Local product-code",
    "Notion edits are not transactional",
    "refs/remotes/origin/main",
    "Leon-authorized base commit",
    "immediately before the Notion claim",
  ]) assert.ok(skill.includes(fragment), fragment);
});

test("manual pilot claims in Notion before Cursor and fails closed on inconsistency", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "dispatchId = <ticket.id>:<ticket.version>",
    "Create exactly one Delivery Run",
    "set the selected Work Item to `In Progress`",
    "Active dispatch ID",
    "before starting Cursor",
    "Re-fetch Notion",
    "exactly one active matching run",
    "this invocation's dispatch ID",
    "partial update",
    "duplicate",
    "mismatch",
    "conflict",
    "must block before Cursor starts",
  ]) assert.ok(skill.includes(fragment), fragment);

  const continuityGate = skill.split("4. Re-fetch Notion.")[1]?.split("Because Notion")[0] ?? "";
  for (const fragment of [
    "kill switch remains `OFF`",
    "canonical Leon Notion user is unchanged",
    "repository, branch, base commit, source versions, and approved Local scope still match",
  ]) assert.ok(continuityGate.includes(fragment), `final continuity gate: ${fragment}`);
});

test("PP-9 live-base checks are explicit at initial preflight and immediately before claim", () => {
  const skill = readFileSync(skillUrl, "utf8");
  const operator = readFileSync(operatorUrl, "utf8");
  const operatorSequence = operator.split("## Manual PP-4 / PP-9 Claim Sequence")[1]?.split("## Leon-Only Ready Authorization")[0] ?? "";
  const clauses = [
    [skill.split("## Preflight: stop before writing unless every check passes")[1]?.split("## Serialized claim")[0] ?? "", "skill initial preflight"],
    [skill.split("2. Re-check the preflight immediately before the Notion claim.")[1]?.split("3. Create exactly one Delivery Run")[0] ?? "", "skill immediate claim"],
    [operatorSequence.split("1. Re-fetch")[1]?.split("2. Materialize")[0] ?? "", "operator initial preflight"],
    [operatorSequence.split("3. Re-check every preflight value immediately before the Notion claim.")[1]?.split("4. Create exactly one Delivery Run")[0] ?? "", "operator immediate claim"],
  ];

  for (const [clause, label] of clauses) {
    assert.match(clause, /PP-9/ , label);
    assert.match(clause, /refs\/remotes\/origin\/main/, label);
    assert.match(clause, /Leon-authorized base(?: commit)?/, label);
    assert.match(clause, /40(?:-character)? lowercase hexadecimal/, label);
    assert.match(clause, /exactly\s+equal/, label);
    assert.match(clause, /missing or mismatched.*stop|stop.*missing or mismatched/s, label);
    assert.match(clause, /without changing the approved base/, label);
  }
});

test("manual pilot has two-session time, retry, merge, and timestamp boundaries", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "one cheaper capable implementer session",
    "one separate cheaper capable verifier session",
    "60 total minutes",
    "No automatic retry",
    "No automatic merge or deploy",
    "Leon must approve any later merge",
    "exact UTC claim/start time",
    "claim time, not Leon's approval time",
  ]) assert.ok(skill.includes(fragment), fragment);
});

test("repository contract keeps the strict path off and names the narrow manual mode", () => {
  const agents = readFileSync(agentsUrl, "utf8");
  const strictSkill = readFileSync(strictSkillUrl, "utf8");
  const skill = readFileSync(skillUrl, "utf8");
  const operator = readFileSync(operatorUrl, "utf8");

  assert.match(agents, /Manual Notion-only pilot exception/);
  assert.match(agents, /\.agents\/skills\/manual-notion-pilot\/SKILL\.md/);
  assert.match(agents, /PP-4/);
  assert.match(agents, /PP-9/);
  assert.match(operator, /PP-4 and PP-9/);
  assert.match(operator, /3dc0870d4c4481139595d6b2f141d212/);
  assert.match(operator, /refs\/remotes\/origin\/main/);
  assert.match(operator, /Leon-authorized base commit/);
  assert.match(operator, /immediately before the Notion claim/);
  assert.doesNotMatch(skill, /270cad93e66fa23176e00ffb299b8611090bba67/);
  assert.doesNotMatch(operator, /270cad93e66fa23176e00ffb299b8611090bba67/);
  assert.match(agents, /strict production `claim-and-dispatch` path remains unchanged and OFF/);
  assert.match(strictSkill, /Required adapter contract/);
  assert.match(strictSkill, /transactional\s+compare-and-set/);
  assert.doesNotMatch(strictSkill, /manual-notion-pilot/);
});
