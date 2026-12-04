import { createClient } from "@supabase/supabase-js";

/** Anonymous, RLS-bound client. `revalidate: false` skips the Next data cache, for callers that cache results themselves. */
export function createSupabasePublicClient({ revalidate = 300 }: { revalidate?: number | false } = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "https://ifywkbanpwerjtlmvnew.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "sb_publishable_m1BcPrEy6WMIFI5blWl8_g_YaqkdS3I";
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) =>
        revalidate === false
          ? fetch(input, { ...init, cache: "no-store" })
          : fetch(input, { ...init, cache: "force-cache", next: { revalidate } }),
    },
  });
}