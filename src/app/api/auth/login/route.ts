import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_NAME,
  createSessionToken,
  isPinAuthEnabled,
  SESSION_TTL_SECONDS,
  verifyPinInput,
} from "@/lib/app-auth";

export async function POST(request: NextRequest) {
  if (!isPinAuthEnabled()) {
    return NextResponse.json({ authenticated: true, pinRequired: false });
  }

  let pin = "";
  try {
    const body = (await request.json()) as Record<string, unknown>;
    pin = typeof body?.pin === "string" ? body.pin : "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!pin.trim()) {
    return NextResponse.json({ error: "PIN is required." }, { status: 400 });
  }

  const ok = await verifyPinInput(pin);
  if (!ok) {
    return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
  }

  const token = await createSessionToken();
  const response = NextResponse.json({ authenticated: true, pinRequired: true });
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return response;
}
