import { afterEach, beforeEach, vi } from "vitest";

export const project = "https://auth-fixture.supabase.co";
export const origin = "http://localhost:3000";
export const sessionCookie = "sb-auth-fixture-auth-token";
export const cookies = new Map<string, string>();
export const ssr = { requestOrigin: origin, failSessionCookieRemoval: false };

// Import this fixture before the route modules so they use the same cookie jar.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      origin: ssr.requestOrigin,
      "x-forwarded-host": "untrusted.example.test",
    }),
  cookies: async () => ({
    getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
    set: (name: string, value: string, options: { maxAge?: number }) => {
      if (
        name === sessionCookie &&
        options.maxAge === 0 &&
        ssr.failSessionCookieRemoval
      )
        throw new Error("Could not remove session cookie");
      if (options.maxAge === 0) cookies.delete(name);
      else cookies.set(name, value);
    },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect: ${url}`);
  },
}));

export function fixtureSession(
  expiresIn: number,
  refreshToken: string,
  owner = "fixture-user",
) {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const header = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString(
    "base64url",
  );
  const payload = Buffer.from(
    JSON.stringify({ sub: owner, exp, session_id: `session-${refreshToken}` }),
  ).toString("base64url");
  return {
    access_token: `${header}.${payload}.Zml4dHVyZQ`,
    expires_at: exp,
    expires_in: expiresIn,
    refresh_token: refreshToken,
    token_type: "bearer",
    user: { id: owner, email: "fixture@example.test" },
  };
}

export function storeSession(session: ReturnType<typeof fixtureSession>) {
  const cookie = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  cookies.set(sessionCookie, cookie);
  return cookie;
}

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("VERCEL_BRANCH_URL", undefined);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", project);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fixture");
});

afterEach(() => {
  cookies.clear();
  ssr.requestOrigin = origin;
  ssr.failSessionCookieRemoval = false;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
