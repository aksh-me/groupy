import { createBrowserClient } from "@supabase/ssr";

/** Supabase client for code running in the browser. It only ever has the public (anon) key. */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
