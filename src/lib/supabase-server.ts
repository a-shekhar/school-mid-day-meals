import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseSchema } from "@/lib/supabase";

type DynamicTable = {
  Row: Record<string, unknown>;
  Insert: Record<string, unknown>;
  Update: Record<string, unknown>;
  Relationships: [];
};

type DynamicSchema = {
  Tables: Record<string, DynamicTable>;
  Views: Record<string, never>;
  Functions: Record<string, never>;
};

export type DynamicDatabase = Record<string, DynamicSchema>;

function isRealEnvValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.includes("your-project-ref")) return false;
  if (trimmed.startsWith("your-supabase-")) return false;
  return true;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export interface SupabaseServerConnection {
  client: SupabaseClient<DynamicDatabase, string, string>;
  keyMode: "service_role" | "anon";
  schema: string;
}

/**
 * Creates a server-side Supabase client configured for the `school` schema
 * (or NEXT_PUBLIC_SUPABASE_SCHEMA if overridden).
 * Prefers SUPABASE_SERVICE_ROLE_KEY so RLS-protected tables work via Next.js Route Handlers.
 */
export function getSupabaseServerClient(): SupabaseServerConnection | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const schema = getSupabaseSchema();

  if (!isRealEnvValue(url) || !isValidHttpUrl(url)) {
    return null;
  }

  if (isRealEnvValue(serviceRoleKey)) {
    return {
      client: createClient<DynamicDatabase, string>(
        url,
        serviceRoleKey.trim(),
        {
          db: { schema },
          auth: { persistSession: false, autoRefreshToken: false },
        }
      ),
      keyMode: "service_role",
      schema,
    };
  }

  if (isRealEnvValue(anonKey)) {
    return {
      client: createClient<DynamicDatabase, string>(url, anonKey.trim(), {
        db: { schema },
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      keyMode: "anon",
      schema,
    };
  }

  return null;
}

/**
 * Returns a human-readable setup error when Supabase env variables are missing.
 */
export function getSupabaseConfigIssue(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isRealEnvValue(url) || !isValidHttpUrl(url)) {
    return "NEXT_PUBLIC_SUPABASE_URL is missing or invalid in .env / .env.local.";
  }

  if (!isRealEnvValue(serviceRoleKey) && !isRealEnvValue(anonKey)) {
    return "SUPABASE_SERVICE_ROLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) is missing in .env / .env.local.";
  }

  return null;
}
