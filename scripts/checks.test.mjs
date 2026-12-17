import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "myclinics-checks-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function run(script, cwd, env = process.env) {
  return spawnSync(
    process.execPath,
    [fileURLToPath(new URL(script, import.meta.url))],
    {
      cwd,
      env,
      encoding: "utf8",
    },
  );
}

test("application checks preserve failure diagnostics and mark remaining commands skipped", (t) => {
  const cwd = fixture(t);
  const stub = join(cwd, "pnpm.cjs");
  writeFileSync(
    stub,
    `if (process.argv[3] === "typecheck") {
    console.error("example.ts:42 invalid type");
    process.exitCode = 7;
  }`,
  );
  const result = run("check-app.mjs", cwd, {
    ...process.env,
    npm_execpath: stub,
  });
  assert.equal(result.status, 7);
  assert.equal(result.stdout.trim(), "PASS pnpm lint");
  assert.match(result.stderr, /FAIL pnpm typecheck/);
  assert.match(result.stderr, /example.ts:42 invalid type/);
  assert.match(result.stderr, /SKIP pnpm build/);
});

test("documentation checks resolve encoded links and reject missing paths, headings and invalid tracking", (t) => {
  const cwd = fixture(t);
  execFileSync("git", ["init", "--quiet"], { cwd });
  const dir = join(cwd, "docs/milestones/example");
  mkdirSync(dir, { recursive: true });
  const index = join(dir, "readme.md");
  const task = join(dir, "task 01 - sample.md");
  writeFileSync(join(cwd, "README.md"), "[Docs](docs/) and [Root](./)\n");
  writeFileSync(join(cwd, "docs/readme.md"), "[Parent](../) and [Here](./)\n");
  writeFileSync(index, "[Sample](task%2001%20-%20sample.md#task-01)\n");
  writeFileSync(task, "# Task 01\n\nStatus: `pending`\n");
  const valid = run("check-docs.mjs", cwd);
  assert.equal(valid.status, 0, valid.stderr);
  writeFileSync(
    index,
    "[Missing](gone.md) and [Heading](#absent) and [Dir](nonexistent/)\n",
  );
  writeFileSync(task, "# Task 01\n\nStatus: `done`\n\nStatus: `pending`\n");
  const invalid = run("check-docs.mjs", cwd);
  assert.equal(invalid.status, 1);
  assert.doesNotMatch(invalid.stdout, /PASS/);
  assert.match(invalid.stderr, /missing target \(gone.md\)/);
  assert.match(invalid.stderr, /missing target \(nonexistent\/\)/);
  assert.match(invalid.stderr, /missing heading \(#absent\)/);
  assert.match(invalid.stderr, /expected one Status/);
  assert.match(invalid.stderr, /missing link from milestone/);
});
