import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import packetV1 from "../fixtures/valid-work-packet.json" with { type: "json" };
import packetV2 from "../fixtures/valid-v2-work-packet.json" with { type: "json" };
import { canonicalJson } from "../lib/contracts.mjs";

const contracts = [["v1", packetV1], ["v2", packetV2]];
for (const [contract, packet] of contracts) for (const mutation of ["grow", "swap", "fifo"]) test(`standalone ${contract} packet CLI rejects ${mutation} between metadata and descriptor open`, () => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "delivery-packet-read-"))); const path = join(cwd, "packet.json");
  const script = pathToFileURL(join(import.meta.dirname, "../validate-work-packet.mjs")).href;
  writeFileSync(path, canonicalJson(packet));
  const harness = `
    import fs from 'node:fs'; import promises from 'node:fs/promises'; import { execFileSync } from 'node:child_process'; import { syncBuiltinESMExports } from 'node:module';
    const path = ${JSON.stringify(path)}; const mutation = ${JSON.stringify(mutation)}; let changed = false;
    function change(candidate) {
      if (candidate !== path || changed) return; changed = true;
      if (mutation === 'grow') fs.appendFileSync(path, ' '.repeat(1048577));
      else { fs.renameSync(path, path + '.old'); if (mutation === 'fifo') execFileSync('mkfifo', [path]); else fs.writeFileSync(path, fs.readFileSync(path + '.old')); }
    }
    const stat = promises.stat; promises.stat = async (...args) => { const result = await stat(...args); change(args[0]); return result; };
    const statSync = fs.statSync; fs.statSync = (...args) => { const result = statSync(...args); change(args[0]); return result; };
    syncBuiltinESMExports(); process.argv = [process.execPath, 'validate-work-packet.mjs', path]; await import(${JSON.stringify(script)});
  `;
  try {
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", harness], { encoding: "utf8", timeout: 1500 });
    assert.equal(result.error, undefined); assert.equal(result.status, 2); assert.equal(result.stderr, "");
    assert.ok(["input_changed", "input_not_regular", "input_too_large"].includes(JSON.parse(result.stdout).errors[0].code));
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
