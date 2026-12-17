import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { appInputs, previousPass } from "./check-app-reuse.mjs";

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

test("only task tracking can change without invalidating application inputs", (t) => {
  const cwd = fixture(t);
  const git = (...args) => execFileSync("git", args, { cwd, stdio: "pipe" });
  git("init", "--quiet");
  const dir = join(cwd, "docs/milestones/example");
  mkdirSync(dir, { recursive: true });
  const task = join(dir, "task 01 - sample.md");
  const environment = [88, "base", "ubuntu", "image", "x64", "node", "pnpm"];
  const commit = (file, text) => {
    writeFileSync(file, text);
    git("add", ".");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "-qm",
      "fixture",
    );
    return appInputs(environment, cwd);
  };
  const title = "# Task 01\n\n";
  const original = commit(task, title + "Status: `in_progress`\n");
  assert.ok(original);
  const done =
    title +
    "Status: `done` — [PR #88](https://github.com/manromero/my-clinics/pull/88)\n";
  assert.equal(commit(task, done), original);
  assert.notEqual(appInputs([...environment, "different"], cwd), original);
  assert.equal(appInputs([""], cwd), undefined);
  const code = join(cwd, "index.js");
  writeFileSync(code, "changed");
  assert.equal(appInputs(environment, cwd), undefined);
  const withCode = commit(code, "changed");
  assert.notEqual(withCode, original);
  assert.notEqual(commit(task, done + "\nNew criteria.\n"), withCode);
});

test("reuse needs a successful application step on the previous head with matching inputs", () => {
  const run = {
    head_sha: "prior",
    id: 1,
    run_attempt: 2,
    conclusion: "success",
    html_url: "run",
  };
  const step = { name: "pnpm check:app abc", conclusion: "success" };
  const job = { name: "tooling", conclusion: "success", steps: [step] };
  const api = (path) =>
    path === "actions/runs/1/attempts/2/jobs"
      ? { jobs: [job] }
      : { workflow_runs: [run] };
  assert.equal(previousPass(api, "prior", "abc"), "run");
  assert.equal(previousPass(api, "other", "abc"), undefined);
  assert.equal(previousPass(api, "prior", "other"), undefined);
  assert.equal(
    previousPass(() => ({ workflow_runs: [] }), "prior", "abc"),
    undefined,
  );
  for (const item of [run, job, step]) {
    for (const state of ["skipped", "failure", "cancelled", null]) {
      item.conclusion = state;
      assert.equal(previousPass(api, "prior", "abc"), undefined);
    }
    item.conclusion = "success";
  }
});
