import assert from "node:assert/strict";
import { readFileSync, symlinkSync, rmSync, mkdirSync } from "node:fs";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { join } from "node:path";
import test from "node:test";
import { history } from "./git-fixture.mjs";
import { validateCommittedVerification, validateCommittedReceipt } from "../lib/provenance.mjs";
import { canonicalJson } from "../lib/contracts.mjs";
import { sha256 } from "../lib/evidence.mjs";

test("a clean exact three-commit history validates structurally without claiming authentication", () => {
  const fixture = history();
  try {
    const before = fixture.git("status", "--porcelain");
    const result = validateCommittedVerification(fixture.options);
    assert.deepEqual(result.errors, []);
    assert.equal(result.authenticated, false);
    assert.equal(result.authorized, false);
    assert.equal(fixture.git("status", "--porcelain"), before);
    assert.equal(result.verificationHead, fixture.headSha);
  } finally { fixture.cleanup(); }
});

for (const environment of ["Local", "Preview", "Production"]) test(`${environment} squash receipt reconciles without requiring verifier ancestry`, () => {
  const fixture = history({ environment });
  try {
    const merge = fixture.squash();
    assert.throws(() => fixture.git("merge-base", "--is-ancestor", fixture.headSha, merge.mergeCommit));
    const result = validateCommittedReceipt({ ...fixture.options, ...merge });
    assert.deepEqual(result.errors, []);
    assert.equal(result.authenticated, false);
    assert.equal(result.authorized, false);
    fixture.git("update-ref", "refs/remotes/origin/main", fixture.git("commit-tree", fixture.git("rev-parse", "HEAD^{tree}"), "-p", merge.mergeCommit, "-m", "later main"));
    assert.deepEqual(validateCommittedReceipt({ ...fixture.options, ...merge }).errors, []);
  } finally { fixture.cleanup(); }
});

for (const [name, mutate] of [
  ["dirty tracked artifact", (f) => f.write(f.verificationPath, `${canonicalJson(f.verification)}\n`)],
  ["untracked file", (f) => f.write("untracked.txt", "dirty")],
  ["staged file", (f) => { f.write("docs/change.md", "dirty"); f.git("add", "docs/change.md"); }],
  ["alternate packet path", (f) => { f.options.packetPath = "other/work-packet.json"; }],
  ["cross-attempt verification", (f) => { f.options.verificationPath = f.verificationPath.replace("attempt-1", "attempt-2"); }],
  ["implementation head", (f) => { f.options.headSha = f.implementationCommit; }],
  ["evidence head", (f) => { f.options.headSha = f.evidenceCommit; }],
  ["mismatched captured head", (f) => { f.options.expected.capturedEvidenceHead = f.implementationCommit; }],
  ["wrong base", (f) => { f.options.baseSha = f.implementationCommit; }],
  ["packet digest", (f) => { f.options.expected.packetSha256 = "0".repeat(64); }],
  ["unapproved scoped path", (f) => { f.options.expected.approvedPaths = ["other.md"]; }],
  ["uninspectable identity binding", (f) => { f.options.expected.verifier.runId = "other"; }],
]) test(`committed verification rejects ${name}`, () => {
  const f = history();
  try { mutate(f); assert.ok(validateCommittedVerification(f.options).errors.length, name); } finally { f.cleanup(); }
});

for (const stage of ["implementation", "evidence", "verifier"]) test(`exact ${stage} path set rejects an extra committed path`, () => {
  const f = history({ stageMutation(current, { write }) { if (stage === current) write("outside.txt", "unapproved"); } });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
});

for (const mutation of ["sidecar", "packet", "changedPaths", "canonical", "symlink", "intervening", "merge-parent", "early-verifier"]) test(`immutable evidence rejects ${mutation}`, () => {
  const f = history({ stageMutation(stage, state) {
    if (stage !== "evidence") return;
    const root = state.verification.packetPath.replace("work-packet.json", "");
    if (mutation === "sidecar") state.write(`${root}implementation.json.sha256`, `${"0".repeat(64)}\n`);
    if (mutation === "packet") { state.packet.intent.outcome = "Changed"; state.write(`${root}work-packet.json`, state.packet); }
    if (mutation === "changedPaths") { state.implementation.changedPaths = []; state.write(`${root}implementation.json`, state.implementation); }
    if (mutation === "canonical") state.write(`${root}implementation.json`, JSON.stringify(state.implementation, null, 2));
    if (mutation === "symlink") { state.git("add", "--all"); state.git("-c", "commit.gpgsign=false", "commit", "-qm", "intervening"); symlinkSync("../work-packet.json", join(state.git("rev-parse", "--show-toplevel"), root, "escape")); }
    if (mutation === "intervening") { state.git("add", "--all"); state.git("-c", "commit.gpgsign=false", "commit", "-qm", "intervening"); state.write(".agent-loop/runs/summary.md", "extra"); }
    if (mutation === "merge-parent") { const alternate = state.git("commit-tree", state.git("rev-parse", "HEAD^{tree}"), "-p", state.packet.project.baseCommit, "-m", "alternate"); state.git("update-ref", "HEAD", state.git("commit-tree", state.git("rev-parse", "HEAD^{tree}"), "-p", state.git("rev-parse", "HEAD"), "-p", alternate, "-m", "merge")); }
    if (mutation === "early-verifier") state.write(state.verification.packetPath.replace("work-packet.json", "verification.json"), { ...state.verification, createdAt: "2026-09-05T01:00:00.000Z" });
  } });
  try { assert.ok(validateCommittedVerification(f.options).errors.length); } finally { f.cleanup(); }
});

for (const [name, change] of [
  ["PR repository", (f, m) => { m.pr.repository = "https://github.com/other/repo"; }],
  ["PR base branch", (f, m) => { m.pr.targetBaseRef = "other"; }],
  ["PR base SHA", (f, m) => { m.pr.baseSha = f.headSha; }],
  ["PR head SHA", (f, m) => { m.pr.headSha = f.evidenceCommit; }],
  ["PR merge SHA", (f, m) => { m.pr.mergeCommitSha = f.headSha; }],
  ["receipt head", (f, m) => { m.receipt.git.headCommit = f.evidenceCommit; }],
  ["stale protected ref", (f) => f.git("update-ref", "refs/remotes/origin/main", f.baseSha)],
  ["branch checkout", (f) => f.git("switch", "-q", "-c", "unexpected")],
  ["mutable working bytes", (f) => f.write(f.verificationPath, "{}")] ,
  ["wrong verifier head", (f) => { f.options.headSha = f.evidenceCommit; }],
]) test(`squash reconciliation rejects ${name}`, () => {
  const f = history();
  try { const m = f.squash(); change(f, m); assert.ok(validateCommittedReceipt({ ...f.options, ...m }).errors.length); } finally { f.cleanup(); }
});

test("squash reconciliation rejects wrong-parent, merge-strategy and mismatched tree commits", () => {
  const f = history();
  try {
    const m = f.squash();
    const tree = f.git("rev-parse", "HEAD^{tree}");
    const commits = [
      f.git("commit-tree", tree, "-p", f.headSha, "-m", "rebase"),
      f.git("commit-tree", tree, "-p", f.baseSha, "-p", f.headSha, "-m", "merge strategy"),
      f.git("commit-tree", f.git("rev-parse", `${f.baseSha}^{tree}`), "-p", f.baseSha, "-m", "wrong tree"),
    ];
    for (const mergeCommit of commits) {
      f.git("switch", "--detach", "-q", mergeCommit); f.git("update-ref", "refs/remotes/origin/main", mergeCommit);
      const receipt = structuredClone(m.receipt); receipt.git.mergeCommit = mergeCommit;
      assert.ok(validateCommittedReceipt({ ...f.options, ...m, receipt, pr: { ...m.pr, mergeCommitSha: mergeCommit } }).errors.length);
    }
    assert.ok(readFileSync(join(f.cwd, ".git/config"), "utf8"));
  } finally { f.cleanup(); }
});

test("committed auth/RLS scope derives the required check and cannot understate path risk", () => {
  const low = history({ scopedPath: "supabase/migrations/001.sql" });
  const high = history({ scopedPath: "supabase/migrations/001.sql", risk: "High" });
  try {
    assert.ok(validateCommittedVerification(low.options).errors.some((e) => e.code === "path_risk_mismatch"));
    assert.deepEqual(validateCommittedVerification(high.options).errors, []);
  } finally { low.cleanup(); high.cleanup(); }
});

for (const mode of ["120000", "160000"]) test(`scoped implementation rejects Git mode ${mode}`, () => {
  const f = history({ stageMutation(stage, { git, packet }) {
    if (stage !== "implementation") return;
    const path = join(git("rev-parse", "--show-toplevel"), "docs/change.md");
    rmSync(path);
    if (mode === "120000") symlinkSync("../.git/config", path);
    else { mkdirSync(path); git("update-index", "--add", "--cacheinfo", `160000,${packet.project.baseCommit},docs/change.md`); }
  } });
  try {
    assert.equal(f.git("status", "--porcelain"), "");
    assert.ok(f.git("ls-tree", f.implementationCommit, "--", "docs/change.md").startsWith(mode));
    assert.ok(validateCommittedVerification(f.options).errors.some((e) => e.code === "non_regular_implementation_path"));
  } finally { f.cleanup(); }
});

test("structurally invalid receipt revisions never reach Git", (t) => {
  const f = history();
  try {
    const m = f.squash(); const execute = childProcess.execFileSync; const commands = [];
    t.mock.method(childProcess, "execFileSync", (command, args, options) => { commands.push(args); return execute(command, args, options); });
    syncBuiltinESMExports();
    for (const mergeCommit of ["--all", "HEAD", "HEAD^{tree}", "SECRET_INVALID_REVISION"]) {
      commands.length = 0;
      const receipt = structuredClone(m.receipt); receipt.git.mergeCommit = mergeCommit;
      const result = validateCommittedReceipt({ ...f.options, ...m, receipt });
      assert.ok(result.errors.length);
      assert.ok(!commands.some((args) => args.includes(mergeCommit) && (mergeCommit !== "HEAD" || args.includes("rev-list"))));
      assert.ok(!result.errors.some((error) => error.code === "immutable_evidence_invalid"));
      assert.doesNotMatch(JSON.stringify(result.errors), /SECRET_INVALID_REVISION/);
    }
  } finally { t.mock.restoreAll(); syncBuiltinESMExports(); f.cleanup(); }
});

test("caller scope assertions cannot expand the immutable packet scope", () => {
  const f = history({ stageMutation(stage, { write }) { if (stage === "implementation") write("extra.md", "Outside packet scope"); } });
  try { f.options.expected.approvedPaths.push("extra.md"); assert.ok(validateCommittedVerification(f.options).errors.some((e) => e.code === "scope_mismatch")); }
  finally { f.cleanup(); }
});

test("current workspace proof must equal its actual canonical worktree path", () => {
  const f = history();
  try { f.options.expected.workspaceId = "invented-workspace"; assert.ok(validateCommittedVerification(f.options).errors.some((e) => e.code === "workspace_mismatch")); }
  finally { f.cleanup(); }
});

test("nested Archive.zip is never an admissible implementation path", () => {
  const f = history({ scopedPath: "docs/Archive.zip" });
  try { assert.ok(validateCommittedVerification(f.options).errors.some((e) => e.code === "scope_mismatch")); }
  finally { f.cleanup(); }
});

test("terminal receipt requires canonical bytes with an explicit exact digest", () => {
  const f = history();
  try {
    const m = f.squash(); const receiptJson = canonicalJson(m.receipt); const receiptSha256 = sha256(receiptJson);
    assert.deepEqual(validateCommittedReceipt({ ...f.options, ...m, receiptJson, receiptSha256 }).errors, []);
    for (const binding of [{}, { receiptJson }, { receiptSha256 }, { receiptJson, receiptSha256: "0".repeat(64) }, { receiptJson: JSON.stringify(m.receipt, null, 2), receiptSha256: sha256(JSON.stringify(m.receipt, null, 2)) }, { receiptJson: `${receiptJson}\n`, receiptSha256: sha256(`${receiptJson}\n`) }]) {
      const options = { ...f.options, ...m }; delete options.receiptJson; delete options.receiptSha256;
      assert.ok(validateCommittedReceipt({ ...options, ...binding }).errors.some((e) => e.code === "receipt_binding_mismatch"));
    }
  } finally { f.cleanup(); }
});

for (const kind of ["verification", "receipt"]) test(`${kind} checks the final worktree state after immutable reconciliation`, (t) => {
  const f = history();
  try {
    const merge = kind === "receipt" ? f.squash() : {};
    const execute = childProcess.execFileSync; let changed = false;
    t.mock.method(childProcess, "execFileSync", (command, args, options) => {
      const result = execute(command, args, options);
      if (!changed && (kind === "verification" ? args.includes("merge-base") : args.includes("--binary"))) { changed = true; f.write("late-untracked.txt", "late mutation"); }
      return result;
    });
    syncBuiltinESMExports();
    const result = kind === "verification" ? validateCommittedVerification(f.options) : validateCommittedReceipt({ ...f.options, ...merge });
    assert.equal(changed, true); assert.ok(result.errors.some((e) => e.code === "dirty_worktree"));
  } finally { t.mock.restoreAll(); syncBuiltinESMExports(); f.cleanup(); }
});
