import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { measure } from "./workflow-baseline.mjs";

const at = (n) => new Date(1000 * n).toISOString();
const window = { from: at(1), through: at(5) };
const usage = (input_tokens, cached_input_tokens, output_tokens) => ({
  type: "token_count",
  info: {
    total_token_usage: { input_tokens, cached_input_tokens, output_tokens },
  },
});
const call = (name) => ({ type: "function_call", name, arguments: "secret" });

async function fixture(t, id, records, parent_thread_id) {
  const folder = await mkdtemp(join(tmpdir(), "baseline-"));
  t.after(() => rm(folder, { recursive: true }));
  const file = join(folder, "sample.jsonl");
  const meta = {
    type: "session_meta",
    payload: {
      id,
      cwd: process.cwd(),
      parent_thread_id,
      agent_role: parent_thread_id ? "implementer" : undefined,
    },
  };
  const lines = records.map(([n, payload]) => ({
    timestamp: at(n),
    type: payload.type === "token_count" ? "event_msg" : "response_item",
    payload,
  }));
  await writeFile(
    file,
    [meta, ...lines].map((row) => JSON.stringify(row)).join("\n"),
  );
  return file;
}

test("subtracts prior usage and counts overlapping threads once", async (t) => {
  const root = await fixture(t, "root", [
    [0, usage(20, 10, 5)],
    [1, call("wait_agent")],
    [2, usage(100, 50, 12)],
    [2, usage(100, 50, 12)],
    [3, call("followup_task")],
    [4, { type: "message", role: "assistant", content: "secret" }],
    [5, usage(120, 60, 15)],
    [6, usage(999, 0, 20)],
  ]);
  const rows = [
    [2, call("send_message")],
    [3, { type: "custom_tool_call", name: "exec" }],
    [4, usage(30, 20, 7)],
  ];
  const child = await fixture(t, "child", rows, "root");
  const copy = await fixture(t, "child", rows, "root");
  const report = await measure({
    ...window,
    files: [root, child, child, copy],
  });
  assert.deepEqual(report.total, {
    agents: 2,
    elapsedMs: 4000,
    toolCalls: 4,
    messages: 2,
    waits: 1,
    reactivations: 1,
    input_tokens: 130,
    cached_input_tokens: 70,
    uncached_input_tokens: 60,
    output_tokens: 17,
    warnings: [],
  });
  assert.equal(report.byRole.implementer.elapsedMs, 2000);
  assert.equal(report.byRole.coordinator.input_tokens, 100);
  assert.doesNotMatch(JSON.stringify(report), /secret|root|child/);
});

test("unknown counters propagate, including resets and absent usage", async (t) => {
  const root = await fixture(t, "root", [
    [1, usage(20, undefined, 10)],
    [2, usage(30, 5, 1)],
  ]);
  const child = await fixture(t, "child", [[2, call("wait_agent")]], "root");
  const { total, byRole } = await measure({ ...window, files: [root, child] });
  assert.equal(byRole.coordinator.input_tokens, 30);
  assert.equal(byRole.coordinator.cached_input_tokens, null);
  assert.equal(byRole.coordinator.uncached_input_tokens, null);
  assert.equal(byRole.coordinator.output_tokens, null);
  assert.equal(total.input_tokens, null);
  assert.ok(total.warnings.includes("input_tokens"));
});

test("rejects unrelated sessions and empty windows", async (t) => {
  const root = await fixture(t, "root", [[1, usage(1, 0, 1)]]);
  const child = await fixture(t, "child", [[2, usage(5, 2, 1)]], "other");
  await assert.rejects(measure({ ...window, files: [root, child] }));
  await assert.rejects(measure({ ...window, from: at(3), files: [root] }));
});
