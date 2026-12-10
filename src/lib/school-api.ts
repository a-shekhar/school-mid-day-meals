import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseConfigIssue,
  getSupabaseServerClient,
  type SupabaseServerConnection,
} from "@/lib/supabase-server";
import { mapSupabaseSchoolError } from "@/lib/schools";
import { mapSupabaseVendorError } from "@/lib/vendors";
import {
  mapSupabaseItemError,
  mapSupabaseItemRateError,
} from "@/lib/items";
import { mapSupabaseMenuNormError } from "@/lib/menu-norms";
import { mapSupabaseAttendanceError } from "@/lib/attendance";
import { mapSupabaseInvoiceError } from "@/lib/invoices";

export function requireSchoolDb():
  | { ok: true; conn: SupabaseServerConnection }
  | { ok: false; response: NextResponse } {
  const conn = getSupabaseServerClient();
  if (conn) {
    return { ok: true, conn };
  }

  return {
    ok: false,
    response: NextResponse.json(
      {
        error:
          getSupabaseConfigIssue() ??
          "Supabase credentials are not configured in .env / .env.local.",
        code: "SUPABASE_NOT_CONFIGURED",
      },
      { status: 503 }
    ),
  };
}

export function schoolDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseSchoolError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function vendorDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseVendorError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function itemDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseItemError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function itemRateDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseItemRateError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function menuNormDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseMenuNormError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function attendanceDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseAttendanceError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export function invoiceDbErrorResponse(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): NextResponse {
  const mapped = mapSupabaseInvoiceError(error, keyMode, schema);
  return NextResponse.json(
    { error: mapped.message, code: mapped.code },
    { status: mapped.status }
  );
}

export async function parseJsonRequestBody(
  request: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }
}
