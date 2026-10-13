import assert from "node:assert/strict";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readJson, MAX_INPUT_SIZE } from "../lib/cli.mjs";

for (const mutation of ["path-swap", "same-size-write", "growth"]) test(`bounded descriptor read rejects ${mutation} during read`, async (t) => {
  const cwd = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "delivery-read-"))); const path = join(cwd, "input.json");
  fs.writeFileSync(path, '{"ok":true}');
  let changed = false;
  function change() {
    if (changed) return; changed = true;
    if (mutation === "path-swap") { fs.renameSync(path, join(cwd, "old.json")); fs.writeFileSync(path, '{"ok":true}'); }
    if (mutation === "same-size-write") fs.writeFileSync(path, '{"ok":null}');
    if (mutation === "growth") fs.appendFileSync(path, " ".repeat(MAX_INPUT_SIZE));
  }
  const read = fs.readSync; const open = fsPromises.open;
  t.mock.method(fs, "readSync", (...args) => { const length = read(...args); change(); return length; });
  t.mock.method(fsPromises, "open", async (...args) => {
    const handle = await open(...args); const handleRead = handle.read.bind(handle);
    t.mock.method(handle, "read", async (...readArgs) => { const result = await handleRead(...readArgs); change(); return result; });
    return handle;
  });
  syncBuiltinESMExports();
  try { const result = await readJson(path); assert.equal(changed, true); assert.ok(result.error); assert.equal(result.bytes, undefined); }
  finally { t.mock.restoreAll(); syncBuiltinESMExports(); fs.rmSync(cwd, { recursive: true, force: true }); }
});

test("bounded descriptor read accepts exactly 1 MiB and rejects a symlink swapped in before open", async (t) => {
  const cwd = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "delivery-read-"))); const path = join(cwd, "input.json");
  fs.writeFileSync(path, "{}" + " ".repeat(MAX_INPUT_SIZE - 2));
  try {
    const result = await readJson(path); assert.deepEqual(result.value, {}); assert.equal(result.bytes.length, MAX_INPUT_SIZE);
    const open = fs.openSync; const asyncOpen = fsPromises.open; let swapped = false;
    function swap(candidate) { if (candidate === path && !swapped) { swapped = true; fs.renameSync(path, join(cwd, "target.json")); fs.symlinkSync("target.json", path); } }
    t.mock.method(fs, "openSync", (...args) => { swap(args[0]); return open(...args); });
    t.mock.method(fsPromises, "open", (...args) => { swap(args[0]); return asyncOpen(...args); });
    syncBuiltinESMExports();
    assert.ok((await readJson(path)).error); assert.equal(swapped, true);
  } finally { t.mock.restoreAll(); syncBuiltinESMExports(); fs.rmSync(cwd, { recursive: true, force: true }); }
});
