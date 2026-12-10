import { NextResponse } from "next/server";
import { isPinAuthEnabled } from "@/lib/app-auth";
import { getSupabaseSchema } from "@/lib/supabase";
import {
  getSupabaseConfigIssue,
  getSupabaseServerClient,
} from "@/lib/supabase-server";

export async function GET() {
  const environment =
    process.env.NEXT_PUBLIC_APP_ENV?.trim() ||
    process.env.VERCEL_ENV?.trim() ||
    process.env.NODE_ENV ||
    "development";
  const schema = getSupabaseSchema();
  const pinProtected = isPinAuthEnabled();

  const conn = getSupabaseServerClient();
  if (!conn) {
    return NextResponse.json(
      {
        ok: false,
        database: "not_configured",
        issue: getSupabaseConfigIssue(),
        schema,
        environment,
        pinProtected,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  const { error } = await conn.client
    .from("schools")
    .select("id")
    .limit(1);

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        database: "error",
        code: error.code ?? "DB_ERROR",
        message: error.message,
        schema: conn.schema,
        keyMode: conn.keyMode,
        environment,
        pinProtected,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ok: true,
    database: "connected",
    schema: conn.schema,
    keyMode: conn.keyMode,
    environment,
    pinProtected,
    timestamp: new Date().toISOString(),
  });
}
