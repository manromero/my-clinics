// Next.js inlines both values in browser builds. Only publishable settings
// belong here, including for the file-scoped signed upload.
export function publicSupabaseConfig() {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (
    !projectUrl ||
    !publishableKey ||
    !/^sb_publishable_\S+$/.test(publishableKey)
  )
    return null;

  const url = URL.parse(projectUrl);
  if (
    url?.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    return null;

  return { projectUrl: url.origin, publishableKey };
}
