import { isDeepStrictEqual } from "node:util";
import { open, readFile, writeFile } from "node:fs/promises";

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const roles = ["coordinator", "implementer", "reviewer"];
const counters = ["input_tokens", "cached_input_tokens", "output_tokens"];

function requireValid(value) {
  if (!value) throw new Error("Invalid selection or record");
}

async function session(file, from, through) {
  requireValid(typeof file === "string" && !/^[\\/]{2}/.test(file));
  const handle = await open(file);
  const counts = {
    agents: 1,
    toolCalls: 0,
    messages: 0,
    waits: 0,
    reactivations: 0,
  };
  const issues = new Set();
  const previous = {};
  const initial = {};
  let id,
    parent,
    role,
    start,
    end,
    priorActivity = false,
    usage = false;
  try {
    for await (const line of handle.readLines()) {
      const { type, timestamp, payload: p } = JSON.parse(line);
      if (type === "session_meta") {
        requireValid(
          typeof p.id === "string" &&
            p.id &&
            (!id || id === p.id) &&
            resolve(p.cwd) === process.cwd(),
        );
        id = p.id;
        parent =
          p.parent_thread_id ??
          p.source?.subagent?.thread_spawn?.parent_thread_id;
        role = p.agent_role ?? "coordinator";
        requireValid(
          roles.includes(role) &&
            (role === "coordinator"
              ? !parent && !p.source?.subagent
              : !!parent),
        );
        continue;
      }
      const time = Date.parse(timestamp);
      requireValid(Number.isFinite(time));
      if (time > through) break;
      const before = time < from;
      if (!before) {
        start ??= time;
        end = time;
      }
      if (type === "event_msg" && p.type === "token_count") {
        if (!before) usage = true;
        const totals = p.info?.total_token_usage;
        for (const field of counters) {
          const n = totals?.[field];
          if (!Number.isSafeInteger(n) || n < 0 || n < previous[field]) {
            issues.add(field);
            continue;
          }
          previous[field] = n;
          if (before) initial[field] = n;
        }
      }
      if (before) {
        priorActivity = true;
        continue;
      }
      if (type !== "response_item") continue;
      if (p.type === "message" && p.role === "assistant") counts.messages++;
      if (
        ["function_call", "custom_tool_call", "web_search_call"].includes(
          p.type,
        )
      ) {
        counts.toolCalls++;
        if (p.type !== "web_search_call" && !p.name)
          issues.add("missing tool name");
        if (p.name === "send_message") counts.messages++;
        if (p.name === "wait_agent") counts.waits++;
        if (["followup_task", "resume_agent"].includes(p.name))
          counts.reactivations++;
      }
    }
  } finally {
    await handle.close();
  }
  requireValid(id && start !== undefined && end >= start);
  for (const field of counters) {
    if (!usage || (priorActivity && initial[field] === undefined))
      issues.add(field);
    counts[field] = issues.has(field)
      ? null
      : previous[field] - (initial[field] ?? 0);
  }
  const { input_tokens: input, cached_input_tokens: cached } = counts;
  counts.uncached_input_tokens = null;
  if (input !== null && cached !== null) {
    if (cached <= input) counts.uncached_input_tokens = input - cached;
    else issues.add("inconsistent cache");
  }
  return { id, parent, role, start, end, counts, issues };
}

function aggregate(group) {
  const result = {
    elapsedMs:
      Math.max(...group.map((s) => s.end)) -
      Math.min(...group.map((s) => s.start)),
  };
  for (const field of Object.keys(group[0].counts)) {
    const values = group.map((s) => s.counts[field]);
    result[field] = values.includes(null)
      ? null
      : values.reduce((a, b) => a + b, 0);
  }
  result.warnings = [...new Set(group.flatMap((s) => [...s.issues]))];
  return result;
}

export async function measure({ files, from, through }) {
  const first = Date.parse(from),
    last = Date.parse(through);
  requireValid(Array.isArray(files) && files.length && first <= last);
  const sessions = new Map();
  for (const file of new Set(files)) {
    const current = await session(file, first, last);
    if (sessions.has(current.id)) {
      const original = sessions.get(current.id);
      requireValid(isDeepStrictEqual(original, current));
    } else sessions.set(current.id, current);
  }
  const all = [...sessions.values()];
  const root = all[0];
  requireValid(
    root.role === "coordinator" &&
      all.slice(1).every((s) => s.parent === root.id),
  );
  const byRole = {};
  for (const role of roles) {
    const group = all.filter((s) => s.role === role);
    if (group.length) byRole[role] = aggregate(group);
  }
  return { byRole, total: aggregate(all) };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const name = process.argv[2];
    requireValid(name && /^[a-z0-9-]+$/.test(name));
    const base = "coverage/workflow/" + name;
    const report = await measure(
      JSON.parse(await readFile(base + ".json", "utf8")),
    );
    await writeFile(
      base + ".report.json",
      JSON.stringify(report, null, 2) + "\n",
      { flag: "wx", mode: 0o600 },
    );
  } catch {
    console.error(
      "Measurement failed. Check local selection, records and output availability.",
    );
    process.exitCode = 1;
  }
}
