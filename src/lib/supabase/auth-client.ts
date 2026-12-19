import "server-only";

import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "./database.types";
import { publicSupabaseConfig } from "./public-config";

export function createSupabaseAuthClient(cookies: CookieMethodsServer) {
  const config = publicSupabaseConfig();
  if (!config) return null;

  return createServerClient<Database>(
    config.projectUrl,
    config.publishableKey,
    {
      cookies,
      cookieOptions: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
      },
    },
  );
}
