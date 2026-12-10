export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function asPlainObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function readRequiredText(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  minLen: number,
  maxLen: number
): ValidationResult<string> {
  const raw = obj[key];
  if (typeof raw !== "string") {
    return { ok: false, error: `${label} is required.` };
  }
  const trimmed = raw.trim();
  if (trimmed.length < minLen) {
    return {
      ok: false,
      error: `${label} must be at least ${minLen} characters.`,
    };
  }
  if (trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${label} must be ${maxLen} characters or fewer.`,
    };
  }
  return { ok: true, data: trimmed };
}

export function readOptionalText(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  maxLen: number
): ValidationResult<string> {
  const raw = obj[key];
  if (raw === undefined || raw === null) {
    return { ok: true, data: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${label} must be ${maxLen} characters or fewer.`,
    };
  }
  return { ok: true, data: trimmed };
}

export function mapSupabaseTableError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema: string,
  options: {
    tableName: string;
    migrationFile: string;
    duplicateCode: string;
    duplicateMessage: string;
  }
): { status: number; message: string; code?: string } {
  if (error.code === "23505") {
    return {
      status: 409,
      code: options.duplicateCode,
      message: options.duplicateMessage,
    };
  }

  if (error.code === "42501") {
    return {
      status: 403,
      code: "RLS_DENIED",
      message:
        keyMode === "anon"
          ? "Supabase Row-Level Security blocked this request. Add SUPABASE_SERVICE_ROLE_KEY to .env / .env.local for server API access."
          : "Permission denied by Supabase security policy.",
    };
  }

  if (error.code === "PGRST106") {
    return {
      status: 503,
      code: "SCHEMA_NOT_EXPOSED",
      message: `Schema '${schema}' is not exposed in Supabase Data API yet. Run ${options.migrationFile} and add '${schema}' to Exposed Schemas in Supabase Project Settings -> Data API.`,
    };
  }

  if (error.code === "42P01" || error.code === "PGRST205") {
    return {
      status: 503,
      code: "TABLE_MISSING",
      message: `The '${schema}.${options.tableName}' table does not exist in Supabase yet. Run ${options.migrationFile} in your Supabase SQL Editor.`,
    };
  }

  return {
    status: 500,
    code: error.code,
    message: error.message || "Unexpected database error.",
  };
}
