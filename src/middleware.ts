import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  isPinAuthEnabled,
  verifySessionToken,
} from "@/lib/app-auth";

const PUBLIC_API_PREFIXES = ["/api/auth/", "/api/health"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  if (!isPinAuthEnabled()) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const valid = await verifySessionToken(token);

  if (!valid) {
    return NextResponse.json(
      { error: "PIN unlock required.", code: "AUTH_REQUIRED" },
      { status: 401 }
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
