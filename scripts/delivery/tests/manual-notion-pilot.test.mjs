import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const skillUrl = new URL("../../../.agents/skills/manual-notion-pilot/SKILL.md", import.meta.url);
const agentsUrl = new URL("../../../AGENTS.md", import.meta.url);
const strictSkillUrl = new URL("../../../.agents/skills/claim-and-dispatch/SKILL.md", import.meta.url);

test("manual pilot is an explicit serialized PP-4-only exception", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "https://app.notion.com/p/3d60870d4c4481b18598ceeb1980908f",
    "one current interactive Delivery Manager invocation",
    "No schedule, routine, parallel trigger, or auto routing",
    "kill switch is exactly `OFF`",
    "canonical Leon Notion user",
    "no active Space Tracker Delivery Run",
    "Local documentation-only",
    "Notion edits are not transactional",
  ]) assert.ok(skill.includes(fragment), fragment);
});

test("manual pilot claims in Notion before Cursor and fails closed on inconsistency", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "dispatchId = <ticket.id>:<ticket.version>",
    "Create exactly one Delivery Run",
    "set PP-4 to `In Progress`",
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
    "repository, branch, base commit, source versions, and Local documentation-only scope still match",
  ]) assert.ok(continuityGate.includes(fragment), `final continuity gate: ${fragment}`);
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

  assert.match(agents, /Manual Notion-only pilot exception/);
  assert.match(agents, /\.agents\/skills\/manual-notion-pilot\/SKILL\.md/);
  assert.match(agents, /strict production `claim-and-dispatch` path remains unchanged and OFF/);
  assert.match(strictSkill, /Required adapter contract/);
  assert.match(strictSkill, /transactional\s+compare-and-set/);
  assert.doesNotMatch(strictSkill, /manual-notion-pilot/);
});
