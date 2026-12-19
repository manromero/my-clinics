// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import {
  cookies,
  fixtureSession,
  origin,
  project,
  sessionCookie,
  ssr,
  storeSession,
} from "@/testing/ssr-session";
import { GET as authCallback } from "@/app/auth/callback/route";
import { GET as checkSession } from "@/app/auth/session/route";
import { signOut } from "@/app/(signed-in)/clinics/sign-out";
import { startGoogleSignIn } from "@/app/login/actions";
import { proxy } from "@/proxy";
import { createSupabaseAuthClient } from "./auth-client";

const previewHost =
  "my-clinics-git-feature-supabase-sign-in-manromeros-projects.vercel.app";
const previewOrigin = `https://${previewHost}`;
const productionOrigin = "https://my-clinics.vercel.app";

function callback(query: string) {
  return authCallback(new Request(`${origin}/auth/callback?${query}`));
}

describe("Supabase SSR authentication with a controlled Auth transport", () => {
  it.each([
    { environment: "preview", expectedOrigin: previewOrigin },
    { environment: "production", expectedOrigin: productionOrigin },
  ])(
    "starts PKCE on the trusted $environment origin",
    async ({ environment, expectedOrigin }) => {
      vi.stubEnv("VERCEL_ENV", environment);
      vi.stubEnv("VERCEL_BRANCH_URL", previewHost);
      vi.stubEnv("APP_ORIGIN", `${productionOrigin}/`);
      ssr.requestOrigin = expectedOrigin;

      const destination = await startGoogleSignIn().catch((error: Error) =>
        error.message.replace("redirect: ", ""),
      );
      const authorizeUrl = new URL(destination!);
      expect(authorizeUrl.origin + authorizeUrl.pathname).toBe(
        `${project}/auth/v1/authorize`,
      );
      expect(authorizeUrl.searchParams.get("redirect_to")).toBe(
        `${expectedOrigin}/auth/callback`,
      );
      expect(authorizeUrl.searchParams.get("code_challenge_method")).toBe(
        "s256",
      );
      expect(
        [...cookies.keys()].some((name) => name.includes("code-verifier")),
      ).toBe(true);
    },
  );

  it("sends another deployment alias to the canonical login before writing any PKCE cookie", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_BRANCH_URL", previewHost);
    vi.stubEnv("APP_ORIGIN", productionOrigin);
    ssr.requestOrigin = "https://alternate-deployment.example.test";

    await expect(startGoogleSignIn()).rejects.toThrow(
      `redirect: ${previewOrigin}/login`,
    );
    expect(cookies.size).toBe(0);
  });

  it.each([undefined, "", "user@example.test", "example.test/some-path"])(
    "refuses Preview OAuth without a valid branch hostname (%s)",
    async (branchHost) => {
      vi.stubEnv("VERCEL_ENV", "preview");
      vi.stubEnv("VERCEL_BRANCH_URL", branchHost);
      vi.stubEnv("VERCEL_URL", "unique-deployment.example.test");
      vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "my-clinics.vercel.app");
      vi.stubEnv("APP_ORIGIN", productionOrigin);
      ssr.requestOrigin = previewOrigin;

      await expect(startGoogleSignIn()).resolves.toBe("failed");
      expect(cookies.size).toBe(0);
    },
  );

  it.each([
    undefined,
    origin,
    "http://myclinics.example.test",
    "https://myclinics.example.test/login",
    "https://myclinics.example.test/?next=elsewhere",
    "https://user@myclinics.example.test",
  ])(
    "refuses Production OAuth with an unset or invalid APP_ORIGIN (%s)",
    async (configuredOrigin) => {
      vi.stubEnv("VERCEL_ENV", "production");
      vi.stubEnv("APP_ORIGIN", configuredOrigin);
      vi.stubEnv(
        "VERCEL_PROJECT_PRODUCTION_URL",
        "myclinics-production.example.test",
      );
      ssr.requestOrigin = productionOrigin;

      await expect(startGoogleSignIn()).resolves.toBe("failed");
      expect(cookies.size).toBe(0);
    },
  );

  it("persists a PKCE session and rotates an expired token for render and browser", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-31T23:30:00Z"));
    const expired = fixtureSession(-1, "initial-fixture-refresh");
    const rotated = fixtureSession(3600, "rotated-fixture-refresh");
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const url = new URL(String(input));
      expect(url.origin).toBe(project);
      const grant = url.searchParams.get("grant_type");
      if (grant === "pkce") {
        const body = JSON.parse(String(init?.body));
        expect(body.auth_code).toBe("fixture-code");
        expect(body.code_verifier).toBeTruthy();
        return Response.json(expired);
      }
      if (grant === "refresh_token") {
        expect(JSON.parse(String(init?.body)).refresh_token).toBe(
          expired.refresh_token,
        );
        return Response.json(rotated);
      }
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Bearer ${rotated.access_token}`,
      );
      expect(url.pathname).toBe("/auth/v1/user");
      return Response.json(rotated.user);
    });
    vi.stubGlobal("fetch", fetch);

    const redirect = await startGoogleSignIn().catch((error: Error) =>
      error.message.replace("redirect: ", ""),
    );
    const authorizeUrl = new URL(redirect!);
    expect(authorizeUrl.origin + authorizeUrl.pathname).toBe(
      `${project}/auth/v1/authorize`,
    );
    expect(authorizeUrl.searchParams.get("provider")).toBe("google");
    expect(authorizeUrl.searchParams.get("redirect_to")).toBe(
      `${origin}/auth/callback`,
    );
    expect(authorizeUrl.searchParams.get("code_challenge_method")).toBe("s256");

    const result = await callback(
      "code=fixture-code&next=//external.example/path",
    );
    expect(result.headers.get("location")).toBe("/activity?year=2026&month=11");
    expect(result.headers.get("cache-control")).toContain("no-store");

    const request = new NextRequest(`${origin}/clinics`);
    const expiredCookie = cookies.get(sessionCookie);
    expect(expiredCookie).toBeTruthy();
    request.cookies.set(sessionCookie, expiredCookie!);
    const refreshed = await proxy(request);
    const update = refreshed.cookies.get(sessionCookie);
    expect(update?.httpOnly).toBe(true);
    expect(update?.value).toBeTruthy();
    expect(update?.value).not.toBe(expiredCookie);
    expect(refreshed.headers.get("cache-control")).toContain("no-store");

    const forRender = createSupabaseAuthClient({
      getAll: () => request.cookies.getAll(),
    });
    expect((await forRender?.auth.getClaims())?.data?.claims.sub).toBe(
      "fixture-user",
    );
    expect(request.cookies.get(sessionCookie)?.value).toBe(update?.value);
    expect(
      fetch.mock.calls.filter(([url]) =>
        String(url).includes("grant_type=refresh_token"),
      ),
    ).toHaveLength(1);
  });

  it.each([204, 503])(
    "reports a cleared local session when remote logout returns %i",
    async (status) => {
      const { fetch } = setupSignOut(status);

      await expect(signOut()).resolves.toBeNull();

      expect(fetch).toHaveBeenCalledOnce();
      expect(cookies.has(sessionCookie)).toBe(false);
    },
  );

  it("offers retry when session cookie removal fails", async () => {
    const { fetch, cookie } = setupSignOut(204);
    const reportError = vi.spyOn(console, "error").mockImplementation(() => {});
    ssr.failSessionCookieRemoval = true;

    await expect(signOut()).resolves.toBe(
      "Vuelve a intentarlo en unos instantes.",
    );
    expect(reportError).toHaveBeenCalledWith(
      new Error("Could not remove session cookie"),
    );
    expect(cookies.get(sessionCookie)).toBe(cookie);
    expect(fetch).toHaveBeenCalledOnce();

    ssr.failSessionCookieRemoval = false;
    await expect(signOut()).resolves.toBeNull();
    expect(cookies.has(sessionCookie)).toBe(false);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("checks the rendered owner against the current verified session without returning an identity", async () => {
    const session = fixtureSession(3600, "returning-tab");
    const check = (owner: string) =>
      checkSession(
        new Request(`${origin}/auth/session`, {
          headers: { "X-MyClinics-Owner": owner },
        }),
      );
    expect((await check(session.user.id)).status).toBe(409);

    storeSession(session);
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      expect(new URL(String(input)).pathname).toBe("/auth/v1/user");
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Bearer ${session.access_token}`,
      );
      return Response.json(session.user);
    });
    vi.stubGlobal("fetch", fetch);

    const sameOwner = await check(session.user.id);
    expect(sameOwner.status).toBe(204);
    expect(sameOwner.headers.get("cache-control")).toBe("private, no-store");
    expect(await sameOwner.text()).toBe("");
    const switchedOwner = await check("previous-owner");
    expect(switchedOwner.status).toBe(409);
    expect(await switchedOwner.text()).toBe("");

    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect((await check(session.user.id)).status).toBe(503);
  });

  it.each([
    ["error=access_denied&code=ignored", "cancelled"],
    ["error_code=access_denied", "cancelled"],
    ["error=server_error&code=ignored", "failed"],
    ["next=https://external.example", "failed"],
    ["code=missing-verifier", "failed"],
  ])("returns safe retry feedback for %s", async (query, issue) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const response = await callback(query);
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`/login?signIn=${issue}`);
    expect(fetch).not.toHaveBeenCalled();
  });
});

function setupSignOut(status: number) {
  const session = fixtureSession(3600, "fixture-refresh");
  const cookie = storeSession(session);
  const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
    const url = new URL(String(input));
    expect(url.href).toBe(`${project}/auth/v1/logout?scope=local`);
    expect(new Headers(init?.headers).get("authorization")).toBe(
      `Bearer ${session.access_token}`,
    );
    return new Response(null, { status });
  });
  vi.stubGlobal("fetch", fetch);
  return { fetch, cookie };
}
