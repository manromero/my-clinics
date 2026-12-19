import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../supabase/database.types";
import { publicSupabaseConfig } from "../supabase/public-config";
import { templateInfrastructure } from "./infrastructure.ts";

export function createTemplateServer(auth: SupabaseClient<Database>) {
  const config = publicSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_API_KEY;
  if (
    !config ||
    !secret ||
    !/^(?:sb_secret_\S+|eyJ[\w-]+\.[\w-]+\.[\w-]+)$/.test(secret)
  )
    return null;
  const { projectUrl } = config;
  const admin = createClient<Database>(projectUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return templateInfrastructure(auth, admin, projectUrl, secret);
}
