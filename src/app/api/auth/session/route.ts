import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isPinAuthEnabled,
  verifySessionToken,
} from "@/lib/app-auth";
import { getSupabaseSchema } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const pinRequired = isPinAuthEnabled();
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const authenticated = pinRequired ? await verifySessionToken(token) : true;

  return NextResponse.json({
    pinRequired,
    authenticated,
    schema: getSupabaseSchema(),
    environment:
      process.env.NEXT_PUBLIC_APP_ENV?.trim() ||
      process.env.VERCEL_ENV?.trim() ||
      process.env.NODE_ENV ||
      "development",
  });
}
