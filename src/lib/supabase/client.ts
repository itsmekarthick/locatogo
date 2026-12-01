import { createBrowserClient } from "@supabase/ssr";

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://ifywkbanpwerjtlmvnew.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_m1BcPrEy6WMIFI5blWl8_g_YaqkdS3I";
  return createBrowserClient(url, key);
}
