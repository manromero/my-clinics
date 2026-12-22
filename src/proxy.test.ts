// @vitest-environment node

import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { describe, expect, it, vi } from "vitest";
import { signedInPaths } from "@/lib/navigation";
import { config } from "./proxy";

vi.mock("server-only", () => ({}));

describe("Proxy matcher", () => {
  it.each([
    ...signedInPaths,
    "/login",
    "/components",
    "/components/main-navigation",
  ])("runs for %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
  });
});
