import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const skillUrl = new URL("../../../.agents/skills/manual-notion-pilot/SKILL.md", import.meta.url);
const agentsUrl = new URL("../../../AGENTS.md", import.meta.url);
const strictSkillUrl = new URL("../../../.agents/skills/claim-and-dispatch/SKILL.md", import.meta.url);
const operatorUrl = new URL("../../../docs/operations/grok-portfolio/operator-quickstart.md", import.meta.url);
const authoringSkillUrl = new URL("../../../.agents/skills/packet-authoring/SKILL.md", import.meta.url);
const packetReferenceUrl = new URL("../../../.agents/skills/packet-authoring/references/work-packet.md", import.meta.url);
const deliveryReadmeUrl = new URL("../README.md", import.meta.url);

test("manual pilot is an explicit serialized Space Tracker delivery path", () => {
  assert.ok(existsSync(skillUrl), "manual pilot skill must exist");
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "https://app.notion.com/p/3a70870d4c4481ad818df915d7c0f4ac",
    "https://github.com/ch-leon/space-tracker",
    "one current interactive Delivery Manager invocation",
    "No schedule, routine, parallel trigger, or auto routing",
    "kill switch is exactly `OFF`",
    "authorising role is exactly `Space Tracker Product Manager`",
    "no active Space Tracker Delivery Run",
    "environment is exactly `Local`",
    "product-code or documentation",
    "Notion edits are not transactional",
    "refs/remotes/origin/main",
    "Product-Manager-authorised base commit",
    "immediately before the Notion claim",
  ]) assert.ok(skill.includes(fragment), fragment);

  assert.doesNotMatch(skill, /3d60870d4c4481b18598ceeb1980908f|3dc0870d4c4481139595d6b2f141d212/);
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
    "authorising role remains exactly `Space Tracker Product Manager`",
    "repository, branch, base commit, source versions, and approved Local scope still match",
  ]) assert.ok(continuityGate.includes(fragment), `final continuity gate: ${fragment}`);
});

test("packet authoring and manual claim require exact repository-relative implementation paths", () => {
  const authoringSkill = readFileSync(authoringSkillUrl, "utf8");
  const packetReference = readFileSync(packetReferenceUrl, "utf8");
  const manualSkill = readFileSync(skillUrl, "utf8");
  const operator = readFileSync(operatorUrl, "utf8");

  for (const [label, text] of [
    ["packet authoring skill", authoringSkill],
    ["packet reference", packetReference],
    ["manual pilot skill", manualSkill],
    ["operator quickstart", operator],
  ]) {
    assert.match(text, /intent\.inScope/, label);
    assert.match(text, /exact\s+repository-relative file path/i, label);
    assert.match(text, /no\s+prose/i, label);
    assert.match(text, /no\s+glob/i, label);
    assert.match(text, /delivery artifact/i, label);
  }

  const claimPreflight = manualSkill
    .split("## Preflight: stop before writing unless every check passes")[1]
    ?.split("## Serialized claim")[0] ?? "";
  assert.match(claimPreflight, /intent\.inScope/);
  assert.match(claimPreflight, /before any Notion write/i);

  for (const [label, text] of [
    ["manual pilot skill", manualSkill],
    ["operator quickstart", operator],
    ["delivery README", readFileSync(deliveryReadmeUrl, "utf8")],
  ]) assert.match(text, /node scripts\/delivery\/validate-manual-pilot\.mjs --packet/i, label);
});

test("live-base checks apply to every selected ticket at initial preflight and immediately before claim", () => {
  const skill = readFileSync(skillUrl, "utf8");
  const operator = readFileSync(operatorUrl, "utf8");
  const operatorSequence = operator.split("## Manual Local Claim Sequence")[1]?.split("## Product Manager Ready Authorization")[0] ?? "";
  const clauses = [
    [skill.split("## Preflight: stop before writing unless every check passes")[1]?.split("## Serialized claim")[0] ?? "", "skill initial preflight"],
    [skill.split("2. Re-check the preflight immediately before the Notion claim.")[1]?.split("3. Create exactly one Delivery Run")[0] ?? "", "skill immediate claim"],
    [operatorSequence.split("1. Re-fetch")[1]?.split("2. Materialize")[0] ?? "", "operator initial preflight"],
    [operatorSequence.split("3. Re-check every preflight value immediately before the Notion claim.")[1]?.split("4. Create exactly one Delivery Run")[0] ?? "", "operator immediate claim"],
  ];

  for (const [clause, label] of clauses) {
    assert.match(clause, /refs\/remotes\/origin\/main/, label);
    assert.match(clause, /Product-Manager-authorised base(?: commit)?/, label);
    assert.match(clause, /40(?:-character)? lowercase hexadecimal/, label);
    assert.match(clause, /exactly\s+equal/, label);
    assert.match(clause, /missing or mismatched.*stop|stop.*missing or mismatched/s, label);
    assert.match(clause, /without changing the approved base/, label);
  }
});

test("manual pilot separates product authority, execution, verification, and merge", () => {
  const skill = readFileSync(skillUrl, "utf8");

  for (const fragment of [
    "Space Tracker Product Manager",
    "request Cursor Auto",
    "one separate fresh Cursor Auto verifier",
    "60 total minutes",
    "independent verifier returns `PASS`",
    "High-risk deep-review evidence passes",
    "required checks are green",
    "merge automatically",
    "A verifier `FAIL` must never merge",
    "exact UTC authorisation time",
  ]) assert.ok(skill.includes(fragment), fragment);

  assert.doesNotMatch(skill, /Leon must approve any later merge|No automatic merge/);
});

test("product manager can authorise Ready without becoming implementer or verifier", () => {
  const authoringSkill = readFileSync(authoringSkillUrl, "utf8");
  const packetReference = readFileSync(packetReferenceUrl, "utf8");
  const agents = readFileSync(agentsUrl, "utf8");

  for (const text of [authoringSkill, packetReference, agents]) {
    assert.match(text, /Space Tracker Product Manager/);
    assert.match(text, /mark(?:s| an item)? `Ready`/i);
    assert.match(text, /must not implement/i);
    assert.match(text, /must not verify/i);
  }

  assert.doesNotMatch(agents, /Leon-only `Ready`|Neither Grok Bot may mark `Ready`/);
  assert.doesNotMatch(packetReference, /Only Leon may move a Work Item to `Ready`/);
});

test("repository contract keeps the strict path off and names the narrow manual mode", () => {
  const agents = readFileSync(agentsUrl, "utf8");
  const strictSkill = readFileSync(strictSkillUrl, "utf8");
  const skill = readFileSync(skillUrl, "utf8");
  const operator = readFileSync(operatorUrl, "utf8");

  assert.match(agents, /Manual Notion-only pilot exception/);
  assert.match(agents, /\.agents\/skills\/manual-notion-pilot\/SKILL\.md/);
  assert.match(agents, /serialized Space Tracker delivery path/i);
  assert.match(operator, /serialized Space Tracker delivery path/i);
  assert.match(operator, /refs\/remotes\/origin\/main/);
  assert.match(operator, /Product-Manager-authorised base commit/);
  assert.match(operator, /immediately before the Notion claim/);
  assert.doesNotMatch(skill, /270cad93e66fa23176e00ffb299b8611090bba67/);
  assert.doesNotMatch(operator, /270cad93e66fa23176e00ffb299b8611090bba67/);
  assert.match(agents, /strict production `claim-and-dispatch` path remains unchanged and OFF/);
  assert.match(strictSkill, /Required adapter contract/);
  assert.match(strictSkill, /transactional\s+compare-and-set/);
  assert.doesNotMatch(strictSkill, /manual-notion-pilot/);
});
