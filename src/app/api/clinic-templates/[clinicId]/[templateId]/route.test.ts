// @vitest-environment node

import { expect, it, vi } from "vitest";
import {
  cookies,
  fixtureSession,
  sessionCookie,
  storeSession,
} from "@/testing/ssr-session";
import { GET } from "./route";

function requestTemplate() {
  return GET(new Request("https://myclinics.example"), {
    params: Promise.resolve({
      clinicId: "1",
      templateId: "67fc6b3f-d2ad-4bdb-ae83-18465bc9ab60",
    }),
  });
}

it("uses the verified owner for the server-only lookup and conceals denied templates", async () => {
  const session = fixtureSession(3600, "fixture-refresh", crypto.randomUUID());
  storeSession({
    ...session,
    user: { ...session.user, id: "unverified-cookie-user" },
  });
  vi.stubEnv("SUPABASE_SECRET_API_KEY", "sb_secret_synthetic");
  const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
    const url = new URL(String(input));
    if (url.pathname === "/auth/v1/user") return Response.json(session.user);
    return Response.json(
      { code: "42501", message: "private file" },
      { status: 403 },
    );
  });
  vi.stubGlobal("fetch", fetch);
  const response = await requestTemplate();
  const [input, init] = fetch.mock.calls.at(-1)!;
  expect(new URL(String(input)).pathname).toBe(
    "/rest/v1/rpc/read_clinic_template",
  );
  expect(JSON.parse(String(init?.body))).toMatchObject({
    p_owner: session.user.id,
    p_clinic: "1",
  });
  expect(new Headers(init?.headers).get("apikey")).toBe("sb_secret_synthetic");
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("");
});

it.each([
  ["NEXT_PUBLIC_SUPABASE_URL", undefined],
  ["NEXT_PUBLIC_SUPABASE_URL", "https://user:password@myclinics.example"],
  ["NEXT_PUBLIC_SUPABASE_URL", "http://myclinics.example"],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_secret_fixture"],
] as const)(
  "fails closed for missing or invalid %s before accessing private storage",
  async (key, value) => {
    vi.stubEnv(key, value);
    storeSession(fixtureSession(3600, "fixture-refresh"));
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const response = await requestTemplate();
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(fetch).not.toHaveBeenCalled();
  },
);

it.each([undefined, "sb_publishable_fixture", "sb_secret_"])(
  "persists refresh cookies but withholds private storage for a missing or invalid secret (%s)",
  async (secret) => {
    vi.stubEnv("SUPABASE_SECRET_API_KEY", secret);
    const expiredCookie = storeSession(fixtureSession(-1, "expired-refresh"));
    const rotated = fixtureSession(3600, "rotated-refresh");
    const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/auth/v1/token") return Response.json(rotated);
      return Response.json(rotated.user);
    });
    vi.stubGlobal("fetch", fetch);
    const response = await requestTemplate();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.text()).toBe("");
    expect(cookies.get(sessionCookie)).toBeTruthy();
    expect(cookies.get(sessionCookie)).not.toBe(expiredCookie);
    expect(
      fetch.mock.calls.map(([url]) => new URL(String(url)).pathname),
    ).toEqual(["/auth/v1/token", "/auth/v1/user"]);
  },
);
