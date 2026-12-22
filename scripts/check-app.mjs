import { spawnSync } from "node:child_process";

const checks = ["lint", "typecheck", "format:check", "test", "build"];
for (const [index, check] of checks.entries()) {
  const result = spawnSync(
    process.execPath,
    [process.env.npm_execpath, "run", check],
    {
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (result.status !== 0 || result.error) {
    console.error(
      "FAIL pnpm",
      check,
      result.error ?? result.signal ?? result.status,
    );
    console.error(result.stdout, result.stderr);
    for (const skipped of checks.slice(index + 1))
      console.error("SKIP pnpm", skipped);
    process.exitCode = result.status || 1;
    break;
  }
  console.log("PASS pnpm", check);
}
