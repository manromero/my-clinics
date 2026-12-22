import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkArchitecture } from "./check-architecture.mjs";
import { sourceGraph } from "./source-graph.mjs";

function check(t, files, allowed = []) {
  const root = mkdtempSync(join(tmpdir(), "myclinics-graph-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(
    join(root, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        moduleResolution: "bundler",
        paths: { "@/*": ["./src/*"] },
      },
    }),
  );
  for (const [file, contents] of Object.entries(files)) {
    const path = join(root, "src", file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  return checkArchitecture(sourceGraph(root), allowed);
}

test("the browser cannot import the privileged template client", () => {
  const graph = sourceGraph();
  graph.set("app/probe.ts", {
    directives: new Set(["use client"]),
    imports: new Map([["lib/templates/server.ts", false]]),
    markers: new Set(),
  });
  assert.ok(
    checkArchitecture(graph).includes(
      "client-to-server: app/probe.ts -> lib/templates/server.ts -> server-only",
    ),
  );
});

test("cycles include type references, re-exports and literal dynamic imports", (t) => {
  assert.deepEqual(
    check(t, {
      "lib/a.ts": 'export type T = import("./b").T;',
      "lib/b.ts": 'export type { T } from "@/lib/c";',
      "lib/c/index.ts": 'void import("../a.ts");',
    }),
    ["cycle: lib/a.ts -> lib/b.ts -> lib/c/index.ts -> lib/a.ts"],
  );
});

test("production library re-exports cannot expose app code, including specimens", (t) => {
  assert.deepEqual(
    check(t, {
      "lib/barrel.ts": 'export * from "../app/components/example";',
      "app/components/example.ts": "",
      "lib/barrel.test.ts": 'import "@/app/login/page";',
    }),
    ["lib-to-app: lib/barrel.ts -> app/components/example.ts"],
  );
});

test("siblings can share parent coordination but cannot reach into another route", (t) => {
  const files = {
    "app/(group)/_components/shell.tsx": "",
    "app/(group)/a/page.tsx": 'import "../_components/shell";',
    "app/(group)/b/page.tsx": 'import "@/app/(group)/_components/shell";',
    "app/(group)/b/query.ts": "",
  };
  assert.deepEqual(check(t, files), []);
  assert.deepEqual(
    check(t, {
      ...files,
      "app/(group)/a/page.tsx": 'export * from "../b/query";',
      "app/(group)/_components/shell.tsx": 'import "../b/query";',
    }).sort(),
    [
      "private-route: app/(group)/_components/shell.tsx -> app/(group)/b/query.ts",
      "private-route: app/(group)/a/page.tsx -> app/(group)/b/query.ts",
    ],
  );
});

test("new imports of legacy clinic actions fail even within Clinics", (t) => {
  assert.deepEqual(
    check(t, {
      "app/(signed-in)/clinics/other.tsx": 'import "./create-clinic";',
      "app/(signed-in)/clinics/create-clinic.ts": "",
    }),
    [
      "retired: app/(signed-in)/clinics/other.tsx -> app/(signed-in)/clinics/create-clinic.ts",
    ],
  );
});

test("exceptions expire individually and cannot be traded, revived or widened to values", (t) => {
  const from = "app/a/rules.ts";
  const to = "app/a/field.tsx";
  const allowed = [{ rule: "logic-to-ui", from, to, typeOnly: true }];
  const original = {
    [from]: 'import type { Intent } from "./field";',
    [to]: "",
  };
  const problem = "logic-to-ui: app/a/rules.ts -> app/a/field.tsx";
  assert.deepEqual(check(t, original, allowed), []);
  assert.deepEqual(check(t, original), [problem]);
  assert.deepEqual(
    check(
      t,
      {
        ...original,
        [from]: 'import "@/lib/components/input/parse";',
        "lib/components/input/parse.ts": "",
      },
      allowed,
    ),
    [
      "logic-to-ui: app/a/rules.ts -> lib/components/input/parse.ts",
      "stale " + problem,
    ],
  );
  assert.deepEqual(
    check(
      t,
      {
        ...original,
        [from]: 'import "./field"; import { type Intent } from "./field";',
      },
      allowed,
    ),
    [problem, "stale " + problem],
  );
});

test("runtime reachability crosses barrels but stops at actions, client components and type edges", (t) => {
  const files = {
    "app/a/page.tsx": 'import "./form";',
    "app/a/form.tsx":
      '"use client"; import "./action"; import { type Result } from "./server"; import "client-only";',
    "app/a/action.ts": '"use server"; import "./server";',
    "app/a/server.ts": 'import "server-only";',
    "app/a/shared.ts": 'export * from "./server";',
  };
  assert.deepEqual(check(t, files), []);
  assert.deepEqual(
    check(t, {
      ...files,
      "app/a/form.tsx": '"use client"; void import("./shared");',
      "app/a/server.ts": 'import "server-only"; import "./browser";',
      "app/a/browser.ts": 'import "client-only";',
    }),
    [
      "client-to-server: app/a/form.tsx -> app/a/shared.ts -> app/a/server.ts -> server-only",
      "server-to-client: app/a/action.ts -> app/a/server.ts -> app/a/browser.ts -> client-only",
    ],
  );
});

test("production imports cannot pull test fixtures into the graph", (t) => {
  assert.deepEqual(
    check(t, {
      "lib/a.ts": 'import "@/testing/pdf-fixtures";',
      "lib/a.test.ts": 'import "@/testing/pdf-fixtures";',
      "testing/pdf-fixtures.ts": "",
    }),
    ["outside-application: lib/a.ts -> testing/pdf-fixtures.ts"],
  );
});
