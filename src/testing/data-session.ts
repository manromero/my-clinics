import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

// Use the real Data API client when the test starts after session verification.
export function dataSession(fetch: typeof globalThis.fetch, owner: string) {
  return {
    context: {
      generation: "a".repeat(64),
      expiresAt: 9999999999,
      verifiedAt: 1,
    },
    user: {
      id: owner,
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: "2026-01-01T00:00:00Z",
    },
    client: createClient<Database>(
      "https://myclinics.example",
      "sb_publishable_fixture",
      {
        accessToken: async () => owner + "-token",
        global: { fetch },
      },
    ),
  };
}
