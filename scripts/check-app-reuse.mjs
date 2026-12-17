import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { taskFile, taskStatus } from "./task-status.mjs";

// check:docs validates every status and link on this checkout. Only that line
// can differ between two otherwise identical application check inputs.
export function appInputs(environment, cwd = process.cwd()) {
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
  if (git("status", "--porcelain") || !environment.every(Boolean)) return;
  const hash = createHash("sha256").update(JSON.stringify(environment));
  for (const entry of git("ls-tree", "-rz", "HEAD").split("\0")) {
    const file = entry.slice(entry.indexOf("\t") + 1);
    if (entry.startsWith("100644 blob ") && taskFile.test(file)) {
      const lines = readFileSync(`${cwd}/${file}`, "utf8").split("\n");
      if (taskStatus.test(lines[2])) lines[2] = "";
      hash.update(JSON.stringify([file, lines]));
    } else {
      hash.update(entry);
    }
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function previousPass(api, before, key) {
  const {
    workflow_runs: [run],
  } = api(
    `actions/workflows/database-validation.yml/runs?event=pull_request&head_sha=${before}&per_page=1`,
  );
  if (run?.head_sha !== before || run.conclusion !== "success") return;
  const { jobs } = api(
    `actions/runs/${run.id}/attempts/${run.run_attempt}/jobs`,
  );
  if (
    jobs.some(
      (job) =>
        job.name === "tooling" &&
        job.conclusion === "success" &&
        job.steps.some(
          (step) =>
            step.name === `pnpm check:app ${key}` &&
            step.conclusion === "success",
        ),
    )
  )
    return run.html_url;
}

function checkReuse() {
  const env = process.env;
  const {
    number,
    before,
    action,
    pull_request: pr,
  } = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  const key = appInputs([
    number,
    pr.base.sha,
    env.ImageOS,
    env.ImageVersion,
    process.arch,
    process.version,
    execFileSync("pnpm", ["--version"], { encoding: "utf8" }).trim(),
  ]);
  if (!key) return;
  appendFileSync(env.GITHUB_OUTPUT, `key=${key}\n`);
  if (
    action !== "synchronize" ||
    !/^[0-9a-f]{40}$/.test(before) ||
    before === pr.head.sha
  )
    return;

  const api = (path) =>
    JSON.parse(
      execFileSync("gh", ["api", `repos/${env.GITHUB_REPOSITORY}/${path}`], {
        encoding: "utf8",
        timeout: 10000,
        stdio: ["ignore", "pipe", "ignore"],
      }),
    );
  const url = previousPass(api, before, key);
  if (!url) return;
  const result = `REUSE pnpm check:app from ${before} (${url}). Matching PR, base, runtime and tree except task tracking.`;
  console.log(result);
  appendFileSync(env.GITHUB_STEP_SUMMARY, result + "\n");
  appendFileSync(env.GITHUB_OUTPUT, "reuse=true\n");
}

if (import.meta.main) {
  try {
    checkReuse();
  } catch {
    console.log("Prior evidence unavailable. Running full application checks.");
  }
}
