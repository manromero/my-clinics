import { exceptions, retired } from "./architecture-exceptions.mjs";
import { sourceGraph } from "./source-graph.mjs";

function routeOwner(path) {
  // A private folder and its descendants belong to the enclosing segment.
  const parts = path.split("/").slice(0, -1);
  const index = parts.findIndex((part) => part.startsWith("_"));
  return (index < 0 ? parts : parts.slice(0, index)).join("/") + "/";
}

function canUseRoute(from, to) {
  const owner = routeOwner(to);
  if (routeOwner(from) === owner) return true;
  // Only shared scopes can expose coordination to child screens.
  return (
    from.startsWith(owner) &&
    (owner === "app/" || owner.endsWith(")/") || owner === "app/components/") &&
    !/\/(page|route|layout)\.[jt]sx?$/.test(to)
  );
}

function isUi(path) {
  return (
    path.startsWith("lib/components/") ||
    path.includes("/_components/") ||
    /\.[jt]sx$/.test(path)
  );
}

function edgeRules(from, to) {
  const rules = [];
  if (retired.has(to)) rules.push("retired");
  if (from.startsWith("lib/") && to.startsWith("app/")) {
    rules.push("lib-to-app");
  } else if (to.startsWith("app/") && !canUseRoute(from, to)) {
    rules.push("private-route");
  }
  if (!isUi(from) && isUi(to)) rules.push("logic-to-ui");
  return rules;
}

function checkCycles(graph, report) {
  const visited = new Set();
  const path = [];
  function visit(file) {
    const start = path.indexOf(file);
    if (start >= 0) return report("cycle", [...path.slice(start), file]);
    if (visited.has(file)) return;
    visited.add(file);
    path.push(file);
    for (const target of graph.get(file).imports.keys()) {
      if (graph.has(target)) visit(target);
    }
    path.pop();
  }
  for (const file of graph.keys()) visit(file);
}

function checkRuntime(graph, client, report) {
  const visited = new Set();
  const entry = client ? "use client" : "use server";
  const boundary = client ? "use server" : "use client";
  function visit(file, path) {
    const source = graph.get(file);
    if (!source || visited.has(file) || source.directives.has(boundary)) return;
    visited.add(file);
    const chain = [...path, file];
    for (const marker of source.markers) {
      if (client && marker !== "client-only")
        report("client-to-server", [...chain, marker]);
      if (!client && marker === "client-only")
        report("server-to-client", [...chain, marker]);
    }
    for (const [target, typeOnly] of source.imports) {
      if (!typeOnly) visit(target, chain);
    }
  }

  for (const [file, source] of graph) {
    const serverEntry =
      source.markers.has("server-only") ||
      file === "proxy.ts" ||
      (file.startsWith("app/") && /\/(page|layout|route)\.[jt]sx?$/.test(file));
    if (source.directives.has(entry) || (!client && serverEntry))
      visit(file, []);
  }
}

export function checkArchitecture(graph, allowed = exceptions) {
  const problems = [];
  const report = (rule, path) => problems.push(rule + ": " + path.join(" -> "));
  const unused = new Set(allowed);
  for (const [from, source] of graph) {
    for (const [to, typeOnly] of source.imports) {
      if (!graph.has(to)) report("outside-application", [from, to]);
      for (const rule of edgeRules(from, to)) {
        const match = allowed.find(
          (item) =>
            item.rule === rule &&
            item.from === from &&
            item.to === to &&
            Boolean(item.typeOnly) === typeOnly,
        );
        if (match) unused.delete(match);
        else report(rule, [from, to]);
      }
    }
  }
  for (const item of unused) report("stale " + item.rule, [item.from, item.to]);
  checkCycles(graph, report);
  checkRuntime(graph, true, report);
  checkRuntime(graph, false, report);
  return problems;
}

if (import.meta.main) {
  const problems = checkArchitecture(sourceGraph());
  if (problems.length) {
    console.error(
      "Architecture violations under src (see docs/architecture.md):\n" +
        problems.join("\n"),
    );
    process.exitCode = 1;
  } else {
    console.log(
      "PASS architecture (" + exceptions.length + " migration exceptions)",
    );
  }
}
