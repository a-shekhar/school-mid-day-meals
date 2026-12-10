import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

export function getSupabaseSchema(): string {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA?.trim();
  return raw && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(raw) ? raw : "school";
}

const hasRealUrl =
  Boolean(supabaseUrl) &&
  !supabaseUrl.includes("your-project-ref") &&
  (supabaseUrl.startsWith("https://") || supabaseUrl.startsWith("http://"));

const hasRealAnonKey =
  Boolean(supabaseAnonKey) && !supabaseAnonKey.startsWith("your-supabase-");

export const isSupabaseConfigured = hasRealUrl && hasRealAnonKey;
export const supabaseSchema = getSupabaseSchema();

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      db: { schema: supabaseSchema },
    })
  : null;
